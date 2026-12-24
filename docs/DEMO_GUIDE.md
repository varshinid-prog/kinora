# Kinora demo guide

Use the `*.invalid` fictional accounts in `docs/DEMO_ACCOUNT_SETUP.md` and synthetic movement only. Run the local app on `http://localhost:3000`; use an HTTPS preview only after it has been reviewed. Camera access outside localhost requires HTTPS. Do not enter real patient information.

## Walkthrough

1. Sign in as `therapist.demo@kinora.invalid` and open **Patients → Demo Patient**.
2. Choose **Create assignment**. Configure the affected side, instructions, target range, prescribed maximum, repetitions/sets and optional quality rules.
3. Record one complete reference repetition, review its pose-only playback and accept it. Save the assignment. The saved reference can be reviewed from the patient profile and patient exercise page.
4. Sign out, then sign in as `patient.demo@kinora.invalid`. Review the instructions and prescribed targets. The reference is a viewing aid; the live session does not compare against it.
5. Start the exercise. Keep the prescribed arm, shoulders and hips visible in the front camera. Follow tracking guidance and stop if uncomfortable. On completion, the app submits the session and repetition observations.
6. Return to the therapist account and review the saved session, per-repetition observed angles, target and limit flags, tracking quality, compensation events and feedback. Open **Progress observations** for trends grouped by prescription.
7. Sign in as the patient, submit a concern with optional session association, then return to the therapist and review/respond on **Patient concerns**. The patient can see the response.

## Troubleshooting

- **Login fails:** check the email spelling and retrieve the current password from macOS Keychain as described in `docs/DEMO_ACCOUNT_SETUP.md`. Confirm the account role/profile is provisioned; never send the password in chat.
- **Camera permission denied:** allow the browser camera for localhost/HTTPS, then retry. If the browser does not offer permission or no camera exists, the live assessment cannot run.
- **Tracking is limited/lost:** move back, face the camera, ensure the whole relevant arm and torso are visible, and improve lighting. Assessment pauses when required landmarks are not reliable.
- **Network fails during save:** the result remains in memory and tab-scoped `sessionStorage` for retry. Keep the tab open, restore connectivity and select **Retry saving this session**. A page refresh in that tab may recover the draft. Closing the tab/browser or clearing site storage can lose an unsaved draft. Server persistence uses the stable session ID and exact-payload retry check to prevent duplicates.
- **Reference capture is interrupted:** stop, correct camera placement and record again. An incomplete attempt is not assigned.

## Prototype boundaries

The movement engine currently supports clinician-approved front-view shoulder abduction. Camera-derived angles and compensation flags are estimates, not clinical measurements or validated treatment decisions. Kinora does not provide a diagnosis, emergency monitoring, personalized digital twin, target overlay or reference-comparison assessment. A therapist demonstration is a projected 2D pose-only recording. Do not infer recovery from an upward trend.
