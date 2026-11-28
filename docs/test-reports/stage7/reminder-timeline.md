# Simulated month: reminders for 5 tenants (rent due Tue 15 Dec 2026)
Quiet hours 21:00–07:00, no tenant messages on Sunday before 12:00, holidays 12, 25, 26 Dec. Schedule T−3, T0, T+3, T+7 (+T+14 to the landlord).

## Wanjiru (pays early)
Pays in full on 14 Dec, the day before rent is due.
- 12-13 12:00 reminder_t_minus_3

## Otieno (doesn't pay)
Hasn't paid by the end of the month.
- 12-13 12:00 reminder_t_minus_3
- 12-15 09:00 reminder_t0
- 12-18 09:00 reminder_t_plus_3
- 12-22 09:00 reminder_t_plus_7

## Achieng (payment plan)
On an agreed payment plan, so standard reminders stay off.
- (no reminders)

## Mutua (pays in two parts)
Pays half on 17 Dec, the rest on 20 Dec.
- 12-13 12:00 reminder_t_minus_3
- 12-15 09:00 reminder_t0
- 12-18 09:00 reminder_t_plus_3

## Chebet (due on Jamhuri Day)
Rent due 15 Dec; T−3 falls on Jamhuri Day (Sat 12 Dec), then Sunday morning.
- 12-13 12:00 reminder_t_minus_3
- 12-15 09:00 reminder_t0

## Landlord
- 12-22 09:00 7+ days overdue: 2 tenant(s), KSh 22,500
- 12-29 09:00 14+ days overdue: 2 tenant(s), KSh 22,500
