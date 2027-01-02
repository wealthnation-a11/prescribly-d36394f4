# Patient care deployment after Cloud resumes

This is prepared code, not a live deployment. Confirm Cloud is healthy before any migration or storage operation.

1. Read live source schemas, grants, guard triggers and policies. Check clinical statuses and doctor relationships against the prepared adapters. Do not silently rewrite source tables.
2. Apply `supabase/care_features.sql` byte-for-byte with the migration tool. Inspect new grants, owner-only preferences, private-file policies and service-only course/reward writes. Regenerate generated types with the platform tool.
3. Create the private `passport-documents` bucket through the Storage tool, limiting uploads to 10 MB and PDF, JPEG, PNG and WebP. Do not make files public.
4. Deploy `care-services`, `ai-chatbot`, `sosa-voice`, `gift-assistant`, `analyze-medical-scan`, `generate-daily-health-questions`, `blog-ai-writer`, `ai-diagnosis`, `ai-enhanced-diagnosis`, `ai-health-companion`, `diagnose-symptoms-secure`, and `diagnose-with-validation`. The existing push dispatcher sends care reminders; the push service worker now supplies Mark taken/Snooze actions opening signed-in confirmation.
5. Inspect saved OpenAI secret presence without printing values. Verify configured chat/vision, transcription, speech and image model availability with the owner's account before tests. All model configuration lives in the shared OpenAI helper; existing diagnosis model choices are preserved. No model call uses Lovable AI. Resend connector calls intentionally still use the platform gateway for mail, not AI.
6. Check API ownership, expired/revoked/category-limited sharing, short-lived files, prescriptions from all three source tables, duplicate course/dose actions, parallel awards, doctor pauses, correct local time and lock-screen actions on real devices. Do not mark any security finding fixed before its live fix and check.
7. Check all five languages with suitable speakers; keep unverified spoken languages on written fallback. Real audio and AI tests have not run while Cloud is paused.
8. Exercise the full patient-to-doctor-to-prescription-to-CareTrack/Passport journey. A previous-doctor suggestion creates a new booking; it must not reopen an unpaid/completed consultation.
9. Run current regression tests and compilation after live schema adjustments, then sync native projects before a native release.

Offline verification so far: 111 regression tests, six simulated-account browser checks, server TypeScript syntax parsing and successful app compilation. These do not establish live SQL execution, OpenAI model availability, real language quality, email delivery or physical-device notifications.

Added 2 Jan: the staged SQL now ends with `doctor_caretrack_summary` (dose counts for the prescribing doctor only); exercise it as the prescribing doctor, another doctor and the patient. `_shared/aiRules.ts` holds the shared patient-safety prompt and the one-time model fallback (`gpt-4o`) used when a configured model returns model_not_found; confirm each configured model with the owner's key and check the function logs for "AI model unavailable, using fallback". Play one long YouTube meditation on a real phone and confirm the saved minutes match the time played.

