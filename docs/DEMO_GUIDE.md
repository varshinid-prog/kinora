# Kinora demonstration and physical acceptance guide

Use only the four fictional accounts below. Do not enter real patient information. Camera access is allowed on `localhost` or HTTPS; Vercel production must use HTTPS.

## URLs

- Local app: `http://localhost:3000`
- Local sign-in: `http://localhost:3000/login`
- Intended production app: `https://kinora-rehab.vercel.app`
- Intended production sign-in: `https://kinora-rehab.vercel.app/login`

**Production status:** as checked on 2026-12-28, the new Vercel URL responds but still serves the older “PROJECT FOUNDATION” page, not the integrated app on `feature/final-integration`. Do not use it for the final demo until the owner has manually deployed the reviewed application and verified its source commit and smoke tests. The existing previous Vercel host remains in the Supabase redirect allowlist during transition.

## Local startup

```sh
cd /Users/varshinid/Downloads/rehabtwin
npm ci
npm run dev
```

Open `http://localhost:3000`. Public routes are `/`, `/faq`, `/privacy`, `/terms`, and `/search`. The local app is connected to the existing Kinora Supabase project when the local public Supabase URL and publishable key are configured. Do not use a production deployment for this branch until its owner has reviewed and deployed it.

## Fictional accounts and secure credential access

- Therapist: `therapist@kinora.example` — Dr. Meera
- Primary patient: `patient@kinora.example` — Alex
- Isolation-test patient: `patient.other@kinora.invalid`
- Isolation-test therapist: `therapist.other@kinora.invalid`

For routine demonstrations, use the browser password manager. At the local sign-in form, use the exact email address, save the password in the browser's private password manager when prompted, and use autofill for later demonstrations. The form labels the email as a username and the password field uses `current-password` autocomplete. Do not copy passwords into this guide, source, chat, shared terminal output, or public endpoints.

If a primary demo password has to be reset because it is missing from the browser password manager, run `node scripts/set-kinora-demo-credentials.mjs` in macOS Terminal from this repository and enter the new passwords at its hidden prompts. That one-time local administrator operation uses the approved Keychain item; ordinary sign-ins do not require retrieving the admin credential again. The command changes only the two primary fictional accounts and checks their sign-in without printing passwords or the admin key. Save the new values to the browser password manager before ending the reset session. Do not reset the two isolation-test accounts.

At `/login`, sign in with an email and password. There is no public signup or role picker; account role comes from its trusted protected profile.

## Therapist demonstration

1. Sign in as `therapist@kinora.example` at `http://localhost:3000/login` (or the production `/login` only after final deployment checks).
2. Open **Patients → Alex** and choose **Create assignment**.
3. Set supported shoulder abduction, anatomical side, patient instructions, target range, prescribed maximum, repetitions/sets, and supported quality rules.
4. Start the reference recorder, capture one complete neutral → raise → return repetition, review it, and accept it. In this prototype only the validated pose sequence is saved; no video is recorded or uploaded.
5. Select **Save reference and assign exercise**. Confirm the success message and that the assignment appears on Alex's record. If saving times out or fails, the accepted reference stays available for retry. Check for the success state before retrying; the same reference retry is idempotent.
6. Later, open the patient's session review and progress observations. Confirm the review is for Alex and the selected prescription. A progress trend is descriptive prototype data, not evidence of clinical recovery.
7. Under **Patient concerns**, open a fictional concern, review the original message, and enter a therapist response. Confirm that Alex can see the response. Do not use real symptoms or names.

## Patient demonstration

1. Sign out and sign in as `patient@kinora.example` (Alex). Open the therapist-assigned shoulder exercise.
2. Choose **Calibrate your body** if there is no saved profile. Give the browser camera permission and follow the specific rejection guidance. Calibration needs a clear front-facing neutral pose and 20 accepted reliable samples; it does not invent proportions. Review the generated relative profile before saving. Refresh and confirm the same patient calibration persists.
3. In **Learn the movement**, compare the saved therapist pose-only reference with the calibrated proportional model. Use the shared play/pause, replay, timeline and speed controls. Switch the model **Front**/**Side**. The two views share playback timing; angle changes should not restart playback. The model is a relative visual aid, not anatomical reconstruction.
4. In **Practice**, verify the therapist reference and live camera remain visible in **Side by side** and **Combined overlay**. The solid line is tracked pose; the dashed phase target is only available when patient calibration and live tracking are valid. Side by side still works without calibration. Practice is not written to session history or progress.
5. In **Start assessed session**, check current instruction, prescribed target and maximum, repetitions/sets, angle, tracking status and supported compensation feedback. Follow the prescribed comfortable movement and stop if there is discomfort. Low confidence pauses assessment; it must not guess. Finish the session to save the structured observations.
6. Sign out and return as the therapist. Open Alex's session to verify the saved counts, target/limit flags, tracking quality, observed angles, supported compensation events and feedback. Check **Progress observations**. Then return as Alex and submit a fictional patient concern if testing that flow.
7. To change Alex's existing active plan, open **Patients → Alex → Edit prescription**. Adjust dosage, target and quality limits, enabled rules, or instructions; the updated total is shown before saving. Choose **Save changes** without recording another reference. The separate **Replace reference** action is only for a new accepted recording. A successful edit returns to Alex's profile with confirmation. Completed sessions retain their captured prescription snapshot; sessions already in progress continue with the constraints they started with.

## Physical acceptance checklist

Automated tests and synthetic inputs do not replace a real webcam check. The project owner should complete this checklist with the fictional accounts, a consenting healthy volunteer, comfortable clinician-prescribed movement only, and no real patient details.

1. Confirm permission-denied and retry behavior, then grant camera access on localhost/HTTPS. Verify camera preview and tracking start, and camera tracks release after cancel, stop, route exit and unmount.
2. Record, review and assign a therapist reference. Confirm the right patient receives that reference and prescription. Test one offline/failed save, recovery and retry without duplicate assignment.
3. Calibrate the patient from a front-facing neutral pose with shoulders, hips, elbows and wrists visible. Confirm the sample counter advances, inspect the profile, save, refresh and sign out/in. Verify the personalized twin unlocks for Alex and not for unrelated accounts.
4. Verify Learn playback synchronizes the original reference and twin through play, pause, replay, seek and speed changes. Switch Front/Side while playing; verify same playback time and anatomical side.
5. In Practice, check actual skeleton and phase-matched target together in Combined overlay. Check both in Side by side without requiring calibration. Obscure a required landmark and confirm target comparison abstains and tracking guidance is clear. Confirm practice creates no saved session/progress.
6. In Assessed, perform comfortable repetitions. Check angle, target and prescribed maximum, set/repetition count, supported compensation warnings, pause on tracking loss, and discomfort stop. Verify a completed assessment saves once and is visible to the assigned therapist.
7. Test network interruption during assessed save and retry the same payload. Confirm an understandable unsaved state and no duplicate session/repetition records.
8. Check Learn, Practice and Assessed fullscreen at desktop and mobile landscape. Confirm views, guidance, controls and essential metrics fit; Escape/minimise restores the page without restarting playback or camera.
9. Review light/dark themes, focus order, no horizontal overflow, readable button labels and panel resizing at 375, 768, 1024 and 1440 CSS pixels.
10. Submit and respond to a fictional concern; confirm the unrelated patient and therapist cannot access another relationship's records.

These checks establish engineering behavior only. Camera-derived angles, compensation flags and proportions are not clinical ground truth, and this prototype has no clinical validation.

## Troubleshooting

- **Login fails:** check exact email spelling and browser password-manager entry. Confirm the user remains a fictional account with its trusted profile. Reset only the primary therapist/patient using the local hidden-prompt command above; do not use a public signup or role selector.
- **New production URL shows “PROJECT FOUNDATION” or `/login` is unavailable:** Vercel is still serving an older deployment. Use localhost for this acceptance pass. The project owner must verify the Vercel project/domain and manually deploy the reviewed integration before using the production URL.
- **Camera does not start:** allow camera access on localhost/HTTPS. The browser may not offer camera access on ordinary HTTP hosts. Retry after permission is granted; camera/model errors are separate.
- **Calibration sample count stays low:** follow the displayed reason, center the full upper body, improve lighting, face the camera and hold a comfortable neutral posture. Do not loosen the confidence or stability requirement.
- **Tracking is limited/lost:** bring the shoulders, hips and prescribed arm back into view. Assessment pauses when required landmarks are unreliable.
- **Save fails:** keep the tab open. Assignment retry retains the accepted reference; assessed session retry retains the same summary in memory/session storage. Confirm whether the success message appeared before retrying. Closing the tab or clearing storage can lose an unsaved session draft.
- **Assignment button is disabled:** the new-assignment form requires both a selected patient and an accepted reference. The hint below the button identifies the missing prerequisite. To change an existing prescription, open **Edit prescription** from that patient's active plan; do not use **Create assignment**.
- **3D twin is unavailable:** confirm Alex has a valid saved calibration. Use the original 2D reference and live assessment fallback while investigating WebGL/model errors.
- **Updated local route is missing:** restart `npm run dev` from this checkout and reload `http://localhost:3000`.

## Known limitations

The new public Vercel alias still serves the older foundation page; the previous alias returned Vercel `404: NOT_FOUND`. The Vercel dashboard was signed out during this preparation pass. Vercel environment values, exact domain attachment, production branch and manual-promotion settings still require owner dashboard verification. Supabase Auth's Site URL and allowlist are updated. There is no public contact email or telephone link; the privacy and terms drafts say that a public support contact has not been established. No physical camera test, live camera overlay, assessed session, therapist review after a new session, production deployment, or clinical validation is claimed here.
