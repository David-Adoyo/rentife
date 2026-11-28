/**
 * Shapes returned by /api/mobile/* — shared by the web API and the Expo app (mobile/), so both sides type-check
 * against the same contract. Money is integer cents; dates are ISO strings.
 */
export type Role = "owner" | "manager" | "accountant" | "caretaker" | "passive_owner";

export type Me = { user: { id: string; email: string | null }; org: { id: string; name: string }; orgs: { id: string; name: string; role: Role }[]; role: Role;
  can: { edit: boolean; seeMoney: boolean; owner: boolean } };

export type PaymentRow = { id: string; amount: number; payer_name: string; msisdn_last3: string | null; bill_ref: string; paid_at: string; channel: string;
  match_status: string; unit: string | null; tenant: string | null };

export type Home = {
  money: null | { collected: number; expected: number; arrears: number; toReview: number; autoRate: number | null; recent: PaymentRow[] };
  units: { total: number; occupied: number; vacant: number; notice: number };
  today: { repairs: number; metersToRead: number; metersTotal: number; inspections: number };
};

export type Suggestion = { tenancy_id: string; unit_code: string; tenant: string; score: number; reasons: string[] };
export type ReviewItem = { id: string; amount: number; payer_name: string; msisdn_last3: string | null; bill_ref: string; paid_at: string; provider_ref: string; suggestions: Suggestion[] };

export type TenancyOption = { id: string; unit: string; tenant: string; balance: number; phone_last3: string | null };

export type RoundUnit = { unit_id: string; unit_code: string; label: string; property: string; water: number | null; electricity: number | null;
  last_water: number | null; last_electricity: number | null };
export type Round = { period: string; units: RoundUnit[] };

export type Ticket = { id: string; number: number; title: string; description: string; status: string; priority: string; unit: string | null; property: string;
  created_at: string; mine: boolean; has_after_photo: boolean; photos: string[] };

export type InspectionItem = { key: string; room: string; item: string; condition: "good" | "fair" | "poor" | "missing"; note: string; photos: string[] };
export type InspectionSummary = { id: string; kind: string; status: string; scheduled_for: string | null; unit: string; tenant: string };
export type Inspection = InspectionSummary & { tenancy_id: string; items: InspectionItem[]; photo_urls: Record<string, string> };

export type ApiError = { error: string; code?: "signin" | "mfa" | "no_org" | "forbidden" | "read_only" };
