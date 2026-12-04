# Current tasks

## Track 1: Patient dashboard and notification fixes
- [x] Correct total consultation and next appointment metrics across appointments and consultation sessions.
- [x] Correct patient recent activity feeds for prescriptions, diagnostics, and appointments.
- [x] Improve blocked browser notification guidance and add an in-app visual/audio alert fallback.
- [ ] Verify Track 1 with authenticated patient data. Blocked: temporary test-account creation was declined; no authenticated patient session is available.

## Later tracks
- [ ] Track 2: Doctor portal and clinical consultation fixes from the consolidated task list.
- [ ] Track 3: PrescriblyCare Ambassador Program and routing from the consolidated task list.

- [x] Rename visible app, metadata, legal, notification, report, and partner portal branding to PrescriblyCare.
- [x] Install uploaded logo across branded navigation and update favicon/PWA icons.
- [x] Change native application ID to com.prescriblycare.app and visible name to PrescriblyCare.
- [ ] Create and approve one test doctor, pharmacy, and logistics partner. Blocked: awaiting three accessible email addresses from the user.
- [ ] Verify consultation-to-prescription-to-pharmacy-to-delivery using those accounts. Blocked: test partner accounts are not yet supplied.
- [ ] Replace the existing contact email. Blocked: no replacement email supplied; keep the working inbox.

## Selected security findings (17)
- [x] Restrict cross-account notifications, diagnosis actions, audit writes, and call telemetry.
- [x] Bind Paystack and Flutterwave payments to the authenticated payer and owned appointment.
- [x] Validate generated-question dates, keep symptoms out of system prompts, and remove medical details from logs.
- [x] Restrict blog publishing, facility visit-code lookup/confirmation, and unpaid consultation queue entry.
- [x] Deploy affected functions, apply database safeguards, and update only the selected finding statuses.