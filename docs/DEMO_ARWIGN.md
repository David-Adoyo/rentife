# Arwign Homes demo

The Arwign Homes account (owner adoyodavid6@gmail.com) is a full demo for people who have never seen Rentife.
It is marked as a demo organisation: SMS, WhatsApp and email are rendered and logged as "Simulated (demo)" but never sent.
All tenants, phones, payments and repairs are made up.

## Start here
Sign in, choose Arwign Homes, and open **Guided tour** in the sidebar. Pick a role (landlord, property owner, manager or
caretaker). Every step opens the real screen; a bar at the bottom gives Back / Next.

## What's in it
- 2 properties: Arwign Homes (Westlands, 12 units, yours) and Arwign Gardens (Kilimani, 8 units, owned by Grace Achieng, non-resident, 8% commission).
- 18 tenancies, 2 vacant units (both listed), 1 tenant on notice (ARG-6, out 31 Jan, move-out inspection booked).
- Sept to Dec 2026 history: bills, M-Pesa payments matched automatically, a bank payer, a cash payment, an overpayment, a late partial payer, a non-payer.
- Utilities: water KSh 150/unit (Homes), KSh 180/unit + KSh 100 fixed (Gardens); electricity KSh 25/unit (Homes). Three meter rounds.
  Left for you to try: ARW-B2's water reading is flagged (spike), ARG-3's is waiting to confirm, ARW-A4's December electricity isn't read.
- Payments: "B3 RENT DEC" (KSh 21,675 from JOHN WAMBUI) needs assigning.
- Payment plan for ARW-B2; a water-interruption notice to Arwign Homes.
- Repairs: urgent socket (ARW-A2), window in progress (ARG-2), gate motor KSh 18,000 that needed Grace's approval (since approved), a finished tap repair.
- Grace's November statement paid out; tax estimates for October and November marked filed.
- Plan: switched to the current pricing (KSh 120 per occupied unit), in trial until 26 Jan 2027.

## The itemised monthly bill
3 days before the due date, and on it, each tenant gets one SMS with rent, each metered utility as units × rate,
fixed charges and anything still owed, then the total. Example:

> Hi Mercy, your January bill for ARW-A3: Rent 12,000, Electricity 45 units × KSh 25 = 1,125, Water 5 units × KSh 150 = 750,
> Garbage collection 300, Earlier balance 6,300. Total KSh 20,475, due 5 Jan. Paybill 600123, Acc ARW-A3 or tap rentife.co.ke/p/…

Kiswahili tenants get it in Kiswahili. Built by `src/core/bill.ts` (tests in `tests/bill.test.ts`), sent by `src/lib/messaging/sender.ts`.

## Team logins
adoyodavid6+manager@gmail.com (Peter Mwangi, manager, two-step sign-in), adoyodavid6+caretaker@gmail.com (Joseph Kamau),
adoyodavid6+owner@gmail.com (Grace Achieng, property owner). They have no password: use "Forgot password?" on the sign-in page;
the reset email arrives in your Gmail.

## Rebuilding
`scripts/demo/arwign-seed.mts` (needs the Supabase access token and the service key). Steps are resumable with FROM/TO.
The activity log can't be edited, so it shows the time the demo was seeded.
