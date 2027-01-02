# Current tasks

## Single doctor sign-in portal
- [x] Doctor selection opens the dedicated doctor portal directly instead of a duplicate patient-page form.
- [x] Remove the doctor emblem from that portal, leaving the approved PrescriblyCare logo.
- [x] Verified one-click doctor navigation, doctor page reload, patient return, and logo-only portal header in the running app; compilation passed. Existing preview offline-support warnings remain outside this change.

## Patient sign-in access flash
- [x] Remove the redundant dashboard access-denied notice while preserving the shared patient access guard.
- [x] Verified a real signed-in patient's dashboard entry and reload without an access-denied flash; four regression tests cover role loading, both patient roles, and doctor/admin redirects. Existing preview service-worker and daily-tip warnings are outside this fix.

## Track 1: Patient dashboard and notification fixes
- [x] Correct total consultation and next appointment metrics across appointments and consultation sessions.
- [x] Correct patient recent activity feeds for prescriptions, diagnostics, and appointments.
- [x] Improve blocked browser notification guidance and add an in-app visual/audio alert fallback.
- [ ] Verify Track 1 with authenticated patient data. Blocked: temporary test-account creation was declined; no authenticated patient session is available.

## 10 fixes requested 15 Dec
- [x] 1. Logo shows on phone, web and installed app, in light and dark mode.
- [x] 2. Water schedule: a glass cannot be ticked before its scheduled time.
- [x] 3. Gift welcome screen: uploaded image without background, speech bubble by her hand, "Let's proceed" after 3 seconds.
- [x] 4. Modern laboratory section at /lab (tracking, test guide, result checker). No test booking with prices yet: needs the user's lab partners and price list.
- [x] 5. Modern pharmacy ordering, delivery tracking, and pharmacy/logistics partner dashboards.
- [x] 6. Lab checker / questions AI: user chose to keep the current AI (linsante-3.1-air-VL is not available).
- [ ] 7. Patient registration in steps with emailed verification code (Resend). Built and deployed. Blocked: prescriblycare.com is not verified in the user's Resend account, so codes cannot be delivered yet.
- [x] 8. Consultation section (Track 2) built: calls, chat uploads, in-call prescription, doctor appointments/patients/availability, doctor selection, doctor call alerts, prescription sync.
- [ ] 8b. Verify a real patient–doctor call and the signed-in screens. Blocked: test-account creation was declined; needs a signed-in patient and doctor.
- [x] 9. Ambassador program (Track 3): join + rules, /ambassador dashboard, referral capture, payouts, landing teaser, /admin route, admin payouts tab.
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

## Current four-part update
- [x] Remove dash separators from visible platform copy, preserving calculations, identifiers, and minus controls.
- [x] Hide the patient dashboard Ambassador banner after enrollment; retain side menu access. Verified with enrollment fixtures and regression tests.
- [x] Check doctor screens and fix confirmed regressions: patient-record route/date queries, prescription encounter links, remote speaker output, duplicate notification listeners. Doctor record navigation exercised with sample responses; real two-device call remains under 8b.
- [x] Check admin screens and latest-fix navigation: repaired and deployed appointment handler, added appointment/application paging, serialized payout reservations. Admin navigation exercised with sample responses; real admin list and concurrent payout behavior not exercised.

## Landing partners and AI blog (15 Dec)
- [x] Laboratory moved from its own landing section into the partner cards and the For Partners footer list.
- [x] Admin AI blog writer: 3 researched topics, generated long post with pictures, review and publish.
- [x] Blog post page: likes, share buttons, comments, Join PrescriblyCare block with six buttons, search details.
- [x] Laboratory partners have their own sign-up page, dashboard and admin approval; landing, footer and blog Join buttons open it. Sending a doctor's test request to a chosen laboratory is not built.

## Admin logout and sign-in cleanup (15 Dec)
- [x] Admin sidebar footer has a Log Out button that ends the session and returns to the sign-in page; verified signed-out admin cannot reopen /admin.
- [x] Removed the non-functioning "Continue with Google" buttons from patient sign-in and registration.
- [x] Recorded that user email must be sent from no-reply@prescriblycare.com.

## Deep scan loopholes (15 Dec)
- [x] Removed the leftover Paystack payment services and the app code that called them.
- [x] Flutterwave checkout now demands the exact listed price and returns only to the app's own addresses.
- [x] Currency rate updates need an admin; drug guidance needs a signed-in account; audit actions use a fixed vocabulary.
- [x] Database guards added and exercised: approved doctors only for prescriptions, patients cannot approve their own appointments, a consultation only completes after it really started and ended, herbal consultations start pending, meditation points capped by recorded minutes.
- [x] Consultation access without payment now requires an approved doctor account.
- [x] One finding left as not applicable: a wrong-code sign-up lock clears when a new code is requested.

## Dashboard "Error Loading Dashboard" screen
- [x] Figures are retried quietly; if they still fail only the two summary cards say so and the rest of the dashboard stays usable. Checked in the running app with a working, a briefly failing and a fully failing connection.

## Security follow-ups (awaiting owner decision)
- Other symptom/medicine lookups still answer signed-out callers: `diagnose-symptoms`, `drug-recommendations`, `prescribe`.
- `charge-recurring` still charges saved cards through Paystack.
- Wellness streak rewards (incl. the ₦15,000 appointment credit) are written by the browser.

## Steps, meditation sound and phone alerts (15 Dec)
- [x] Step counter now counts walking with the phone in the hand or a pocket and keeps the screen awake while tracking; tested with a simulated in-hand walk.
- [x] Meditation sessions open a player with calming sound, countdown, pause, stop, volume and sound choice; minutes are saved only for time really sat.
- [x] Phone alerts: device registration prompt, backend queue checked every minute, water, medication, bedtime, daily summary, appointments (30 min before), admin broadcasts and in-app notifications. The queue and timer were exercised; delivery to a real phone is not yet confirmed.

## Security pass: paid chat, real encounters, delivery codes (15 Dec)
- [x] Chat and call signals need a paid open consultation; doctor can close only after the patient joined; delivery companies need the customer's code; partner invites link only to code-confirmed emails; admins cannot review their own payout. All exercised against the database as real accounts and undone.
- [ ] Not viewed signed in: the code box on the delivery dashboard and the code card on the customer's order page.
- Open question for owner: accounts created before the emailed code step cannot be linked as partners until they confirm their email (no confirm step exists for them yet); with a single admin, that admin's own payout cannot be approved.


## CEO welcome email (16 Dec)
- [x] Queue every new account automatically and require a verified email before the five-minute delay.
- [x] Send through Resend from Bonaventure Joshua Augustine at no-reply@prescriblycare.com, without a Dr. title. Reuse the existing every-minute sender.
- [x] Checked the five-minute delay and duplicate claims in the database (temporary changes undone), seven welcome-email tests and all 56 regression tests. The live scheduled sender logged a successful welcome check; compilation passed. No real email has been sent yet.
- [ ] Send a real test copy. Waiting for the owner's chosen recipient address.

## Phase 1 (17 Dec)
- [x] Removed three Bonaventure doctor directory rows; preserved accounts and consultation history. Confirmed zero matching doctors remain.
- [x] Sleep: first setup form opens, midnight calculation and five quality positions work, saved nights can be updated; schedules persist privately. Daily sleep challenge now reflects saved nights.
- [x] Steps: removed nonexistent insert fields, requested motion permission from start taps, added atomic additions and buffered saves with retries/final flush across both screens.
- [x] Separate patient CEO welcome from six role-specific welcomes; Resend templates include partner support contact and ambassador referral/community links. New registrations trigger sends, with the existing scheduled sender as fallback.
- [x] Checked all six database welcome triggers, patient/partner separation, duplicate claims, privacy and step/sleep progress using rolled-back tests. Deployed sender rejects signed-out calls; scheduled logs show successful checks.
- [x] Browser checked both sleep/steps screens and ambassador community link using simulated account data. Live sign-in test was declined; actual inbox delivery and real-phone motion remain unverified. Existing offline-support preview errors remain outside Phase 1.

## Later phases (not part of Phase 1)
- Canceled by owner: internal wallet and partner navigation redesign.
- [ ] Ambassador reward/milestone email and push; unfinished consultation and laboratory result emails.
- [ ] Local-time morning challenges, hydration, bedtime and women's-health phone alerts.

## Part 1: Installed patient app
- [x] Shared installed-only patient shell, four tabs and complete categorized services.
- [x] Patient dashboard and graphic clickable carousel after quick services.
- [x] Admin banner upload, edit, visibility and order with private storage and admin-only writes.
- [x] Four animated 3D introductory screens and branded installation support.
- [x] Verified four introductions, all tabs, service search, banner create/upload/edit/order/hide/delete, installation help and web/partner separation with simulated browser accounts. 81 tests passed; compilation passed. Rolled-back database checks confirmed admin writes, patient read-only access, hidden banners and unsafe-link rejection.
- [ ] Real-account banner upload and installed-phone check. Waiting for an available signed-in session; temporary test-account access was declined.

## Approved 24 updates (24 Dec)
- [ ] Patient home: remove points card and Doorstep shortcut, smaller type/icons, six uploaded promos with autoplay, light/dark switch and five live wellness summaries.
- [ ] Assistant: repair appointment context and streaming/errors.
- [ ] Providers: cancelled/delivered controls, logistics layout, linked hospital staff, unique listeners and 20-minute duration.
- [ ] Four dead links and appointment email/reminder dates.
- [ ] Phase 3: ambassador earnings/milestone, abandoned booking and lab ready emails; local wellness and women alerts.
- [ ] Tests, database safeguards, deployment and browser checks.

## Security fixes waiting for the database (30 Dec)
- [ ] Apply `supabase/payments_and_approvals_server_only.sql` unchanged (migration tool, source_path), check it as an ordinary signed-in account, then mark the two findings fixed: self-recorded completed consultation payments and self-approved medication requests. Waiting for the paused database to be woken up.
- [ ] 29 more selected findings (30 Dec, second request; includes the two above). Waiting for the paused database:
  - Deploy `qa-testing-runner` (code already checks `user_roles`), then mark its finding fixed.
  - Read the live policies and function bodies first, then fix: ai_confidence_logs insert/doctor read, blog_comments (user_id pin, approved flag, published-only read), consultation_sessions completed→cancelled, consultation_messages forged read_at/created_at on insert, call_sessions insert parties, pending_drug_approvals repeat decisions, facilities email column, doctor_availability unavailable slots, call_logs patient financial columns, clarifying_questions read, audit_logs doctor insert, analytics_events admin row read, approved_medications after doctor rejection (remove stale doctor role), steps points, and caller checks or revoked execute on has_role, is_admin(text), enforce_rate_limit, check_rate_limit, doctor_has_active_appointment_with_patient, get_staff_facility_id, get_challenge_leaderboard, check_system_health, check_and_award_step_achievements.

## SOSA, Health Passport and CareTrack (30 Dec)
- [x] Prepared shared own-key OpenAI helper and switched model calls off Lovable AI; key saved securely. Existing diagnosis algorithms and Resend mail preserved.
- [x] Prepared Health Passport intro, record assembly, private uploads, scoped sharing, revocation and view logs. Dedicated passport-documents bucket avoids inherited clinical-file access.
- [x] Prepared CareTrack intro, explicit prescription-backed timing, atomic course creation, dose actions, missed-dose guidance and existing phone reminder actions.
- [x] Prepared SOSA replacement/redirect, five language choices, medical-detail confirmation, optional Passport permission and previous-doctor suggestion linked to paid booking.
- [x] Prepared voice-note recording/transcription and spoken reply service. Raw recordings are not stored; unverified non-English speech falls back to written replies.
- [x] Prepared server-awarded shared points, daily/streak badges, administrator settings, doctor course pauses and privacy-safe celebration sharing.
- [x] Offline checks: 111 regression tests passed; all server files parsed; six simulated-account browser checks covered intros, sharing, timing, SOSA confirmation/replies, nine tiles, prior-doctor links, old-route redirect and dark mode. Compilation passed.
- [ ] Once Cloud wakes: inspect live source schema/policies, apply supabase/care_features.sql verbatim through migration tool, create private passport-documents bucket (10 MB; PDF/JPEG/PNG/WebP), regenerate types, deploy changed functions (see .lovable/care-deployment.md). Staged SQL has not been applied or validated against live data.
- [ ] Verify real accounts/ownership/revocation/payment continuity, every AI feature with the saved key, every launch language, actual inbox/device notifications and full patient journey. Waits for Cloud and physical device access. Native sync remains a release step.
- [ ] Previously selected 25 security issues remain open; inspect live rules and apply only their requested fixes after Cloud resumes.
- Exclude doctor-to-lab ordering, wallet and partner navigation redesign. No live data, auth settings, email templates or finding statuses changed in this request.

## Upgrades and consultation fixes (2 Jan)
- [x] Book for later: date and time taps now register and Continue unlocks. Checked in the running app with a simulated patient.
- [x] Waiting room: calm music starts by itself from the app's own sound (the old outside music link was refused), with a tap-to-play fallback. Checked in the running app.
- [x] Session ended: "Continue with your last doctor" books the same doctor, or lists every past doctor when there are several. Checked with one and two past doctors.
- [x] Meditation: eight embedded YouTube sessions of 20 to 30 minutes; minutes count only while the video plays. List and player checked; YouTube refused to play for the test machine, so real playback and the timer are not yet confirmed on a phone.
- [x] Upgrade 1, AI quality: shared plain-language and emergency rules for SOSA, GIFT and the lab scanner; one automatic retry with a working model when the configured model is missing. Not live until deployed.
- [x] Upgrade 2, SOSA: remembered-language notice, saved confirmation, unclear-recording prompt with record again, read-aloud switch with written fallback.
- [x] Upgrade 3, Health Passport: live sharing countdown, revoke confirmation, record search and Documents tab. Checked with simulated data.
- [x] Upgrade 4, CareTrack: on time, late, snoozed, missed and skipped shown separately for patient and doctor; overlap and same-medicine warning before a course starts. Patient side checked with simulated data; the doctor's counts need the database (`doctor_caretrack_summary` is in the staged SQL).
- [ ] Once Cloud wakes: deploy the changed functions (`gift-assistant`, `analyze-medical-scan`, `ai-chatbot`, `sosa-voice` and the others in .lovable/care-deployment.md), apply the staged SQL, then confirm every OpenAI model with the owner's key, a real voice note, the doctor's dose counts and a long YouTube session on a phone.
- [ ] Remove duplicate older diagnosis flows only after the live diagnosis check passes.

