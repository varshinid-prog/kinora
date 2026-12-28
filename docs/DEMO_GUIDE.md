# Kinora demo guide

Use the fictional accounts below and synthetic movement only. Run the local app on `http://localhost:3000`; use an HTTPS preview only after it has been reviewed. Camera access outside localhost requires HTTPS. Do not enter real patient information.

## Local startup

```sh
cd /Users/varshinid/Downloads/rehabtwin
npm ci
npm run dev
```

Open `http://localhost:3000`, then `http://localhost:3000/login`. The public site, FAQ, privacy draft and terms draft are available at `/`, `/faq`, `/privacy` and `/terms`. Use `/search` for public information and signed-in role-authorised results. Do not use the deployment URL for this branch; no production deployment was made.

## Fictional account emails and passwords

- Therapist: `therapist@kinora.example` (Dr. Meera)
- Patient: `patient@kinora.example` (Alex)
- Unrelated patient for isolation checks: `patient.other@kinora.invalid`
- Unrelated therapist for isolation checks: `therapist.other@kinora.invalid`

To choose or reset the primary demo passwords, run `node scripts/set-kinora-demo-credentials.mjs` from the repository in macOS Terminal. Enter a password of at least six characters for each account at the hidden prompts. The local command updates only the two fictional primary accounts, confirms their emails without sending mail, and checks password sign-in. It reads the trusted admin key directly from the approved local Keychain item `Kinora Milestone 3 Auth Admin`; it never displays or writes the key or either password. Do not run the command in a shared terminal or capture its input. For routine demos, use the browser’s password manager to save/autofill the accounts. Never put passwords in chat, source files, docs or shared terminal output.

At `/login`, use the exact email addresses above and sign in. The email field is labelled as a username and the password uses `current-password` autocomplete so browser password managers can recognize the form. The app has no public signup or role picker.

## Walkthrough

1. Sign in as `therapist@kinora.example` and open **Patients → Alex**.
2. Choose **Create assignment**. Configure the affected side, instructions, target range, prescribed maximum, repetitions/sets and optional quality rules.
3. Record one complete reference repetition, review its pose-only playback and accept it. Save the assignment. A success message appears on Alex’s therapist record. The accepted reference remains on the form after a save error or timeout; retry with the same reference to return the existing assignment without creating a duplicate. The saved reference is available from the patient exercise page.
4. Sign out, then sign in as `patient@kinora.example` (Alex). Open the assigned exercise. Choose **Calibrate your body** directly from the exercise page when the personalized model is unavailable. Place the camera at shoulder height, stand far enough away to keep shoulders, hips, elbows and wrists visible, use even front lighting, face the camera and hold a comfortable neutral position. Follow the visible reliable-sample count and tracking quality. During collection the start control reads **Collecting samples**. If the count stays at zero, use the displayed reason: reposition missing joints, improve clarity for joints below the 75% confidence threshold, or return to a comfortable neutral pose. When stable samples are ready, the live preview stays on while you review and save; it is not saved automatically. Retry permission/model failures or cancel safely. Save the accepted relative profile; the model should appear immediately and remain available after page refresh or a later sign-in. Recalibration remains available. The dashboard and assigned-exercise calibration use the same component and requirements. A 2D reference and assessment fallback remain usable without calibration.
5. In **Learn the movement**, compare the original therapist pose-only recording with the patient's calibrated proportional 3D twin. The reference and model animate from one shared clock; play, pause, replay, scrub and change speed from the shared controls. Switch the model between **Front** and **Side**; the selected angle does not reset playback. The personalized model uses the saved profile and prescription limits. Fullscreen expands both views and the shared controls together. If WebGL is unavailable, use 2D reference playback and the live assessment fallback.
6. In **Practice**, both the reference and camera remain visible in **Side by side** and **Combined overlay**. The live view shows actual tracked joints in a solid line and, when calibration and tracking are valid, a phase-matched target retargeted from the therapist reference in a dashed line. Without calibration, the camera and actual skeleton remain available and the target is withheld. Practice is not saved to session history or progress. Read the large instruction above the camera and use the angle, repetition, tracking and movement guidance; mirrored video does not relabel anatomical left/right.
7. In **Start assessed session**, follow the prescription and keep the prescribed arm, shoulders and hips visible. The live view shows observed angle, target range and maximum, set/repetition progress, movement phase, supported compensation warnings and tracking quality. Confidence loss abstains from comparison and pauses assessment. The therapist reference is visual guidance; rule-based observations are reported separately and no similarity score is calculated. Finish the session to save observations.
8. Return to the therapist account and review per-repetition observed angles, target and limit flags, tracking quality, compensation events and feedback. Open **Progress observations** for trends grouped by prescription.
7. Sign in as the patient, submit a concern with optional session association, then return to the therapist and review/respond on **Patient concerns**. The patient can see the response.

9. Use the fullscreen control on camera, reference, calibration, twin and live exercise surfaces. Escape exits native fullscreen; the viewport fallback uses its minimise button. Fullscreen should preserve camera/session/playback state.
10. From either workspace, use Search to find only content available to that role. Search sends the text in a server action request body, not in the URL; the authenticated Supabase session and RLS decide private results.
11. Toggle System/Light/Dark from the header. Open Cookie choices in the footer, reject optional analytics, reload and confirm the choice persists; accepting optional analytics does not enable the provider unless `NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS=true` is configured.
12. Print a therapist report using the browser print command. Legal section links can be copied with the section’s **Copy section link** button.

## Troubleshooting

- **Login fails:** check the email spelling, confirm that the browser password manager has the current password, and verify the account role/profile is provisioned. An administrator can rerun the local credential command above; never send a password in chat.
- **Camera permission denied:** allow the browser camera for localhost/HTTPS, then retry. If the browser does not offer permission or no camera exists, the live assessment cannot run.
- **Tracking is limited/lost:** move back, face the camera, ensure the whole relevant arm and torso are visible, and improve lighting. Assessment pauses when required landmarks are not reliable.
- **Network fails during save:** the result remains in memory and tab-scoped `sessionStorage` for retry. Keep the tab open, restore connectivity and select **Retry saving this session**. A page refresh in that tab may recover the draft. Closing the tab/browser or clearing site storage can lose an unsaved draft. Server persistence uses the stable session ID and exact-payload retry check to prevent duplicates.
- **Exercise assignment takes too long:** after eight seconds the form returns to a retryable error and keeps the accepted reference. Check the therapist patient record for a success confirmation before retrying; the same accepted reference is idempotent and cannot create a second assignment for that patient.
- **Reference capture is interrupted:** stop, correct camera placement and record again. An incomplete attempt is not assigned.
- **Calibration is rejected:** face the camera squarely, keep both arms relaxed and fully visible, improve lighting, and hold still. The profile requires repeated high-confidence samples; a failed save can be retried without recapturing while the tab remains open.
- **3D preview is unavailable:** use the projected 2D reference and existing live movement assessment. WebGL failure does not block a live session. If calibration is shown as Recorded but the twin is unavailable after refresh, reload once; if the issue remains, report it with the browser console because the patient profile must validate before the model can render.
- **The assigned exercise appears missing:** confirm Alex is signed in, reload the patient dashboard and open the assignment. If the assignment exists but the 3D twin does not, confirm the patient's saved calibration on the dashboard before recalibrating; calibration is patient-specific and an existing saved profile should survive refresh.
- **The updated exercise UI is not visible locally:** stop the stale Next.js development server and restart `npm run dev` from this checkout, then reload the patient exercise route.
- **The model angle changed but the animation restarted:** changing Front/Side should only move the existing Three.js camera. If playback restarts, reload the exercise page and report the browser console; this is not intended behavior.
- **Search result unavailable:** retry with 2–80 characters. Private results come from the current signed-in role; an unavailable account service does not expose other users’ data.
- **Theme or cookie choice did not persist:** check browser storage settings. Essential sign-in remains separate from optional analytics consent.

## Prototype boundaries

The movement engine supports clinician-approved front-view shoulder abduction. Camera-derived angles, compensation flags and calibration proportions are estimates, not clinical measurements or validated treatment decisions. The procedural model is a relative-proportion visual aid, not anatomical reconstruction. The therapist demonstration remains an original projected 2D pose-only recording. When calibration and tracking are valid, a separate retargeted phase guide appears with the live skeleton and stays within prescription limits; it does not produce a numeric similarity score. Do not infer recovery from an upward trend. The software is not an emergency service.
