# Stage 8 test notes

- `e2e-live.txt` is the main run (26/27). The one ✘ ("Switch to Kiswahili") was a timing fault in the test: the
  screenshot and check ran before the page had rendered after the save. The data was saved correctly
  (`preferred_language = sw`, `consent_whatsapp = true`, confirmed in the database).
- `e2e-language.txt` is a separate, focused run that waits for the page: the saved Kiswahili preference is used on a new
  phone, the WhatsApp choice shows as saved, and the EN toggle switches back (3/3).
- STK Push success and "cancelled by user" were exercised through the real callback URL with Safaricom's payload
  format. A live sandbox prompt still needs the landlord's Daraja keys and passkey (see the Stage 6 proof-one).
