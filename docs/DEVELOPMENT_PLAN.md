# 48-hour implementation plan

Estimates are elapsed windows with breaks and explicit integration time, not continuous labor. Shoulder abduction is the critical path.

| Phase | Window / effort | Workstream and dependencies | Outputs and acceptance | Fallback |
|---|---|---|---|---|
| 0 Shared foundation | 0–3h; both, 3h | This repository, shared contracts | Runnable shell, docs, contract tests, schema plan, ownership; both can branch | Keep external integrations unconfigured |
| 1 Independent core | 3–12h; parallel | D1: camera, pose adapter, confidence, abduction angle/compensation. D2: shell, Supabase schema/RLS, login and patient/therapist skeleton | Each module works in isolation; typed mock path and synthetic landmark fixtures | Prioritise front-view abduction only; keep auth minimal |
| 2 First integration | 12–24h; both checkpoint ~18h | D1: phase state machine, repetition, capture/replay. D2: prescription, assignment, session service. Contracts frozen before merge | By hour 24 therapist-created/approved abduction prescription starts patient live session and yields summary | Local/demo typed persistence only if hosted credentials unavailable, clearly labelled; do not fake CV |
| 3 Twin and overlay | 24–34h; parallel then integrate | D1 calibration, procedural twin, target overlay/retargeting. D2 session review and responsive flows | Proportion-based twin; distinct 2D target overlay aligned to guided view; reviewable report | 2D overlay + simple procedural twin; defer arbitrary camera alignment |
| 4 Product completion | 30–38h overlap | D2 assigned workflows, concerns, trend view; D1 refine confidence and compensation | Stop/pause/discomfort and explicit states; synthetic chart data labelled | Defer AI concern summary, speech, secondary exercises |
| 5 Stabilise/deploy | 34–42h; both | Integrated app, service credentials, HTTPS | Tests, RLS review, production build and camera workflow on deployment | Freeze feature scope, fix only release blockers |
| 6 Demonstrate | 42–48h | Verified deployed route and fictional accounts | Rehearsed flow including compensation and lost-tracking pause; backup recording | Clearly disclose limitations; no invented successful scenarios |

Critical dependencies: contract stability → real pose/confidence → abduction metrics → prescription integration → repetition/session summary → twin/overlay and review → deployment. Highest risks: camera permission/model download/runtime compatibility, view-dependent shoulder measurement, confidence false positives, mobile camera geometry, auth/RLS and time lost to integrations. DTW/AI/secondary movements are explicitly deferred before reducing confidence handling or session reliability.
