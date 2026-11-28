-- Stage 10: owners and agents, expenses and approvals, owner statements, reports and the tax centre
-- (masterplan §7.11, §7.12, §10.3). Statement and tax maths live in src/core (tested); this stores inputs and results.

alter table public.owners
  add column if not exists commission_rate_bp int not null default 0 check (commission_rate_bp between 0 and 5000),
  add column if not exists commission_fixed_per_unit bigint not null default 0 check (commission_fixed_per_unit >= 0);
alter table public.organisations
  add column if not exists owner_approval_threshold bigint not null default 1000000,   -- {{OWNER_APPROVAL_THRESHOLD}}: KSh 10,000 until set
  add column if not exists statement_day smallint not null default 5 check (statement_day between 1 and 28);  -- {{STATEMENT_DAY}}

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  property_id uuid not null,
  ticket_id uuid unique references public.tickets(id) on delete set null,
  category text not null default 'repairs' check (category in ('repairs', 'utilities', 'cleaning', 'security', 'management', 'insurance', 'other')),
  description text not null check (char_length(description) between 2 and 200),
  amount bigint not null check (amount > 0),
  spent_on date not null default (now() at time zone 'Africa/Nairobi')::date,
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected')),
  decided_by uuid, decided_at timestamptz, decision_note text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  foreign key (property_id, org_id) references public.properties(id, org_id) on delete cascade
);

create table if not exists public.owner_statements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  owner_id uuid references public.owners(id),          -- null: the organisation's own properties
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  gross bigint not null, commission bigint not null, expenses bigint not null, carried_in bigint not null,
  due bigint not null, remit bigint not null, carry_out bigint not null,
  rule jsonb not null, lines jsonb not null default '{}',
  generated_at timestamptz not null default now(),
  emailed_at timestamptz,
  remitted_at timestamptz, remit_ref text,
  unique nulls not distinct (org_id, owner_id, period)
);

-- Tax configuration: versioned by date, editable by Rentife staff only (Stage 11 admin). Figures are information,
-- not advice. Seed values are the ones the masterplan specifies; confirm with KRA before launch.
create table if not exists public.tax_config (
  effective_from date primary key,
  rate_bp int not null,                     -- resident monthly rental income rate (basis points)
  due_day smallint not null,                -- day of the following month
  band_min bigint not null, band_max bigint not null,   -- annual eligibility band, cents
  non_resident_rate_bp int not null,
  note text not null default ''
);
insert into public.tax_config (effective_from, rate_bp, due_day, band_min, band_max, non_resident_rate_bp, note)
values ('2024-01-01', 750, 20, 28800000, 1500000000, 3000, 'Monthly rental income: 7.5% (masterplan §7.12); band KSh 288,000–15,000,000 a year; non-resident 30%. To be confirmed by a tax adviser.')
on conflict (effective_from) do nothing;

create table if not exists public.tax_filings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations(id) on delete cascade,
  owner_id uuid references public.owners(id),
  period text not null,
  gross bigint not null, tax bigint not null,
  reference text not null check (char_length(reference) between 3 and 60),
  filed_at timestamptz not null default now(),
  filed_by uuid default auth.uid(),
  unique nulls not distinct (org_id, owner_id, period)
);

-- ── RLS ───────────────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['expenses', 'owner_statements', 'tax_config', 'tax_filings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, public, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
-- An owner (passive_owner) sees only their own properties' expenses and their own statements.
create or replace function app.is_owner_of(p_org uuid, p_owner uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.org_id = p_org and m.user_id = auth.uid() and m.role = 'passive_owner' and m.owner_id = p_owner) $$;
drop policy if exists ex_select on public.expenses;
create policy ex_select on public.expenses for select to authenticated
  using (app.can_see_property(org_id, property_id) and app.has_role(org_id, array['owner', 'manager', 'accountant', 'passive_owner']::public.member_role[]));
drop policy if exists os_select on public.owner_statements;
create policy os_select on public.owner_statements for select to authenticated
  using (app.has_role(org_id, array['owner', 'manager', 'accountant']::public.member_role[]) or (owner_id is not null and app.is_owner_of(org_id, owner_id)));
drop policy if exists tc_select on public.tax_config;
create policy tc_select on public.tax_config for select to authenticated using (true);
drop policy if exists tf_select on public.tax_filings;
create policy tf_select on public.tax_filings for select to authenticated
  using (app.has_role(org_id, array['owner', 'accountant']::public.member_role[]) or (owner_id is not null and app.is_owner_of(org_id, owner_id)));
grant update (commission_rate_bp, commission_fixed_per_unit) on public.owners to authenticated;

-- ── Expenses and approvals ────────────────────────────────────────────────────────────────
-- Expenses above the organisation's threshold on an owner's property wait for that owner's approval (§7.9, §7.11).
create or replace function app.expense_status(p_org uuid, p_property uuid, p_amount bigint) returns text language sql stable security definer set search_path = '' as $$
  select case when (select owner_id from public.properties where id = p_property) is not null
               and p_amount > (select owner_approval_threshold from public.organisations where id = p_org) then 'pending' else 'approved' end $$;

create or replace function public.create_expense(p_property uuid, p_category text, p_description text, p_amount bigint, p_spent date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p record; v uuid;
begin
  select id, org_id into p from public.properties where id = p_property;
  if p.id is null or not app.can_edit_property(p.org_id, p_property) then raise exception 'Not allowed'; end if;
  insert into public.expenses (org_id, property_id, category, description, amount, spent_on, status)
  values (p.org_id, p_property, p_category, trim(p_description), p_amount, coalesce(p_spent, (now() at time zone 'Africa/Nairobi')::date), app.expense_status(p.org_id, p_property, p_amount))
  returning id into v;
  return v;
end $$;

-- Repair costs become expenses automatically (one per ticket; updated if the cost changes before a decision).
create or replace function app.ticket_cost_expense() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.cost is not null and new.cost > 0 and new.cost is distinct from old.cost then
    insert into public.expenses (org_id, property_id, ticket_id, category, description, amount, status, created_by)
    values (new.org_id, new.property_id, new.id, 'repairs', 'Repair #' || new.number || ': ' || new.title, new.cost, app.expense_status(new.org_id, new.property_id, new.cost), auth.uid())
    on conflict (ticket_id) do update set amount = excluded.amount, status = case when public.expenses.status = 'pending' then excluded.status else public.expenses.status end
    where public.expenses.status <> 'approved' or public.expenses.amount = excluded.amount;
  end if;
  return new;
end $$;
drop trigger if exists ticket_cost_expense on public.tickets;
create trigger ticket_cost_expense after update of cost on public.tickets for each row execute function app.ticket_cost_expense();

create or replace function public.decide_expense(p_expense uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select x.*, pr.owner_id into e from public.expenses x join public.properties pr on pr.id = x.property_id where x.id = p_expense for update of x;
  if e.id is null then raise exception 'Not found'; end if;
  if not (app.has_role(e.org_id, array['owner']::public.member_role[]) or (e.owner_id is not null and app.is_owner_of(e.org_id, e.owner_id))) then raise exception 'Not allowed'; end if;
  if e.status <> 'pending' then raise exception 'Already decided'; end if;
  if not p_approve and char_length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Say why you''re declining'; end if;
  update public.expenses set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now(), decision_note = trim(coalesce(p_note, '')) where id = p_expense;
end $$;

-- ── Statements ────────────────────────────────────────────────────────────────────────────
-- Saved by the server after computing with src/core/statements.ts; a remitted statement is final.
create or replace function public.save_owner_statement(p_org uuid, p_owner uuid, p_period text, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not (app.is_jobs_service() or app.has_role(p_org, array['owner', 'manager', 'accountant']::public.member_role[])) then raise exception 'Not allowed'; end if;
  if exists (select 1 from public.owner_statements where org_id = p_org and owner_id is not distinct from p_owner and period = p_period and remitted_at is not null) then
    raise exception 'This statement has been remitted and is final';
  end if;
  insert into public.owner_statements (org_id, owner_id, period, gross, commission, expenses, carried_in, due, remit, carry_out, rule, lines)
  values (p_org, p_owner, p_period, (p ->> 'gross')::bigint, (p ->> 'commission')::bigint, (p ->> 'expenses')::bigint, (p ->> 'carriedIn')::bigint,
          (p ->> 'due')::bigint, (p ->> 'remit')::bigint, (p ->> 'carryOut')::bigint, coalesce(p -> 'rule', '{}'), coalesce(p -> 'lines', '{}'))
  on conflict (org_id, owner_id, period) do update set gross = excluded.gross, commission = excluded.commission, expenses = excluded.expenses, carried_in = excluded.carried_in,
    due = excluded.due, remit = excluded.remit, carry_out = excluded.carry_out, rule = excluded.rule, lines = excluded.lines, generated_at = now()
  returning id into v;
  return v;
end $$;

create or replace function public.mark_remitted(p_statement uuid, p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select * into s from public.owner_statements where id = p_statement for update;
  if s.id is null or not app.has_role(s.org_id, array['owner', 'manager']::public.member_role[]) then raise exception 'Not allowed'; end if;
  if s.remitted_at is not null then raise exception 'Already marked as remitted'; end if;
  if char_length(trim(coalesce(p_ref, ''))) < 3 then raise exception 'Add the M-Pesa or bank reference'; end if;
  update public.owner_statements set remitted_at = now(), remit_ref = trim(p_ref) where id = p_statement;
  insert into public.audit_log (org_id, actor, action, entity, entity_id, after) values (s.org_id, auth.uid(), 'owner_remitted', 'owner_statements', s.id, jsonb_build_object('remit', s.remit, 'ref', trim(p_ref)));
end $$;

create or replace function public.mark_tax_filed(p_org uuid, p_owner uuid, p_period text, p_gross bigint, p_tax bigint, p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (app.has_role(p_org, array['owner', 'accountant']::public.member_role[]) or (p_owner is not null and app.is_owner_of(p_org, p_owner))) then raise exception 'Not allowed'; end if;
  insert into public.tax_filings (org_id, owner_id, period, gross, tax, reference) values (p_org, p_owner, p_period, p_gross, p_tax, trim(p_ref))
  on conflict (org_id, owner_id, period) do update set reference = excluded.reference, filed_at = now(), filed_by = auth.uid(), gross = excluded.gross, tax = excluded.tax;
end $$;

-- ── Cash received, by month: the input for statements, reports and tax ────────────────────────
-- Payments credited (and reversals debited) per tenancy per day, with the unit's property, owner and type.
create or replace view public.cash_received with (security_invoker = true) as
  select l.org_id, l.tenancy_id, u.property_id, pr.owner_id, u.type unit_type, l.effective_date, to_char(l.effective_date, 'YYYY-MM') period,
         case when l.kind = 'payment' then l.credit else 0 end received,
         case when l.kind = 'reversal' then l.debit else 0 end reversed
  from public.ledger_entries l join public.tenancies t on t.id = l.tenancy_id join public.units u on u.id = t.unit_id join public.properties pr on pr.id = u.property_id
  where l.kind in ('payment', 'reversal') and app.can_see_tenancy_money(l.tenancy_id);
-- Residential rent received (cash basis): allocations of payments to rent charges, by payment date; reversals net off.
create or replace view public.rent_received with (security_invoker = true) as
  select l.org_id, pr.owner_id, u.type unit_type, to_char(l.effective_date, 'YYYY-MM') period, sum(a.amount)::bigint amount
  from public.allocations a join public.ledger_entries l on l.id = a.ledger_entry_id join public.charges c on c.id = a.charge_id
  join public.tenancies t on t.id = c.tenancy_id join public.units u on u.id = t.unit_id join public.properties pr on pr.id = u.property_id
  where c.charge_type = 'rent' and l.kind in ('payment', 'reversal') and app.can_see_tenancy_money(c.tenancy_id)
  group by 1, 2, 3, 4;
grant select on public.cash_received, public.rent_received to authenticated;

revoke all on function public.create_expense, public.decide_expense, public.save_owner_statement, public.mark_remitted, public.mark_tax_filed from public, anon;
grant execute on function public.create_expense, public.decide_expense, public.save_owner_statement, public.mark_remitted, public.mark_tax_filed to authenticated;
grant execute on function public.save_owner_statement to rentife_jobs;
do $$
declare t text;
begin
  foreach t in array array['expenses', 'owner_statements', 'tax_config', 'tax_filings', 'owners'] loop
    execute format('grant select on public.%I to rentife_jobs', t);
    execute format('drop policy if exists jobs_read on public.%I', t);
    execute format('create policy jobs_read on public.%I for select to rentife_jobs using (true)', t);
  end loop;
end $$;

create or replace function public.mark_statement_emailed(p_statement uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select id, org_id into s from public.owner_statements where id = p_statement;
  if s.id is null or not (app.is_jobs_service() or app.has_role(s.org_id, array['owner', 'manager', 'accountant']::public.member_role[])) then raise exception 'Not allowed'; end if;
  update public.owner_statements set emailed_at = now() where id = p_statement;
end $$;
revoke all on function public.mark_statement_emailed(uuid) from public, anon;
grant execute on function public.mark_statement_emailed(uuid) to authenticated;

grant execute on function public.mark_statement_emailed(uuid) to rentife_jobs;
