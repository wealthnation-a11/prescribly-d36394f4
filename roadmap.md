# Current tasks

## Track 1: Patient dashboard and notification fixes
- [x] Correct total consultation and next appointment metrics across appointments and consultation sessions.
- [x] Correct patient recent activity feeds for prescriptions, diagnostics, and appointments.
- [x] Improve blocked browser notification guidance and add an in-app visual/audio alert fallback.
- [ ] Verify Track 1 with authenticated patient data. Blocked: temporary test-account creation was declined; no authenticated patient session is available.

## 10 fixes requested 15 Dec
- [x] 1. Logo shows on phone, web and installed app, in light and dark mode.
- [x] 2. Water schedule: a glass cannot be ticked before its scheduled time.
- [x] 3. Gift welcome screen: uploaded image without background, speech bubble by her hand, "Let's proceed" after 3 seconds.
- [ ] 4. Modern laboratory section.
- [ ] 5. Modern pharmacy and logistics sections.
- [x] 6. Lab checker / questions AI: user chose to keep the current AI (linsante-3.1-air-VL is not available).
- [ ] 7. Patient registration in steps with emailed verification code (Resend). Sending to patients needs prescriblycare.com verified in Resend.
- [ ] 8. Consultation section (Track 2): calls, chat uploads, in-call prescription, doctor appointments/patients/availability, doctor selection, doctor call alerts, prescription sync.
- [ ] 9. Ambassador program (Track 3): join + rules, /ambassador dashboard, referral capture, payouts, landing teaser, /admin route, admin payouts tab.
- [ ] 10. Partner test accounts and end-to-end check. Blocked: awaiting three accessible email addresses from the user.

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