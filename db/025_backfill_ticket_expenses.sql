-- Repair costs recorded before the ticket → expense trigger existed (Stage 9) become expenses too.
insert into public.expenses (org_id, property_id, ticket_id, category, description, amount, spent_on, status)
select k.org_id, k.property_id, k.id, 'repairs', 'Repair #' || k.number || ': ' || k.title, k.cost, coalesce(k.closed_at, k.updated_at)::date,
       app.expense_status(k.org_id, k.property_id, k.cost)
from public.tickets k where k.cost > 0 and not exists (select 1 from public.expenses e where e.ticket_id = k.id);
