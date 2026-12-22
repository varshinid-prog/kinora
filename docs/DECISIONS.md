# Architecture decisions

| Decision | Rationale | Trade-off / alternative |
|---|---|---|
| Browser-side CV | Low-latency and no video upload; fits single app | Device/model/browser variability; Python/GPU server rejected as unnecessary |
| Procedural skeletal twin | Functional proportions without complex assets | Less lifelike; photorealistic model out of scope |
| Phase state machine before DTW | Explainable and feasible for variable speed in 48h | Less nuanced trajectory comparison; DTW remains stretch |
| Abduction first | Mandatory demonstrable path | Flexion/elbow wait until stable |
| Guided camera views | Reduces projection ambiguity | No arbitrary-angle support in MVP |
| Supabase | Auth, PostgreSQL and RLS in one hosted service | External setup and policy complexity; Kinora project is in Mumbai, initial migration applied |
| Single Next app | Simple deploy/coordination | Must isolate client-only CV and 3D modules |
| No raw video persistence | Privacy and storage restraint | Debugging relies on consented live testing and synthetic landmarks |
| Shared versioned TypeScript contracts | Independent development and vendor isolation | Shared contract edits require coordination |
| Defer runtime-heavy libraries until workstream needs them | Empty foundation can build without unnecessary bundle/dependency weight | Add pinned compatible packages in coordinated workstream branch |
| Provisional warm neutral/teal design | Meets supplied clinical direction, central tokens | Brand not final; confirm centrally before extensive UI |
| Neutral configurable product description | No tagline is selected; `NEXT_PUBLIC_PRODUCT_DESCRIPTION` centralizes metadata and display copy | Social preview artwork is a static asset and must be updated when description changes |
