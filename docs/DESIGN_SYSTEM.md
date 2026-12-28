# Kinora design system — provisional v0.3

This central system is a coherent initial proposal, not permanently approved brand identity. Change tokens centrally after review, not ad hoc per page. Current foundation uses warm paper, deep botanical ink and restrained teal. Clinical precision should feel analytical; patient-facing use should feel calm. The wordmark is `kinora.` with a simple lowercase `k` mark. No tagline has been selected. `lib/brand.ts` exposes the product name, wordmark and centrally configurable neutral description from `NEXT_PUBLIC_PRODUCT_DESCRIPTION`; social artwork should be regenerated when the product description changes.

## Tokens
CSS source: `app/globals.css`. Core palette: paper `#f6f5f0`, surface `#fffefa`, ink `#173734`, secondary ink `#49615d`, teal `#176c61`, pale teal `#dcebe5`, line `#d8ded7`, focus/attention rust `#b45b31`. Shades must stay in their hue family; prefer OKLCH when extending scale. Semantic states need text/icon labels, never color alone: success teal, attention ochre, error rust, paused neutral/ochre. No decorative gradients or glow.

## Type and spacing
Use locally bundled IBM Plex Sans Variable for interface text and Newsreader Variable for purposeful editorial headings. Do not load Inter or third-party font services. Body 16px minimum; small labels are medium/bold, never thin. Hierarchy: display clamp 2.8–6.1rem, section 1.5–2.4rem, body 1rem, metadata ≥.68rem. Use tabular numerals for live measures and slashed-zero numerals for technical identifiers where ambiguity matters (`font-variant-numeric: tabular-nums slashed-zero`). Spacing follows 8px multiples (.5, 1, 1.5, 2, 3, 5rem); content width about 1160px. Prefer proximity and whitespace to nested cards, borders and dashboard tiles.

## Layout and composition
Use a small number of intentional alignment axes with optical correction. Let decorative highlight extend slightly beyond emphasized text. Hang opening quote marks outside the text axis for long editorial quotations where appropriate. Avoid repetitive centered sections. Set `min-width:0` in flexible children; fix overflow at its source. Use `100svh` for stable page frames, safe-area insets in full-screen session layouts. Keep camera and 3D aspect boxes reserved to prevent shifts.

## Components
- Buttons: semantic `<button>`, concise single-line label, minimum 44px touch target, visible hover/active/disabled/loading states, never clip or wrap label.
- Fields: persistent visible label, help/error text connected accessibly, clear invalid state, keyboard focus.
- Status: explicit wording (“Assessment paused”, “Tracking lost”, “Movement limit exceeded”, “Physiotherapist review required”), icon plus text; avoid alarming tone for ordinary deviations.
- Data views: labelled units, tabular figures, clear empty/loading/error state and synthetic-data disclosure.
- Session controls: pause and stop remain immediately reachable, independent of secondary navigation.

## Camera and twin
Camera is the dominant live-session surface; place actual and target overlays in distinct line styles and labels. Keep status and instructions adjacent, not over key joints. Show mirrored preview consistently. Controls should remain touch-friendly. Twin uses clear procedural geometry and restrained colors; distinguish patient and reference with shape/line treatment as well as hue. No claims of exact 3D or clinical precision.

The patient movement studio uses a shared two-view comparison stage. Learn keeps the original skeletal reference and calibrated proportional model side by side, with one shared playback control row below them. Front/Side view changes are a segmented control and preserve the active playback clock and WebGL renderer. Practice and Assessed retain both the therapist reference and patient camera; the dashed target uses the therapist reference retargeted to patient proportions when valid. Put one current engine instruction above the live camera at 28–36px desktop and 18–22px secondary text, with critical tracking and discomfort states taking priority. Repetition and angle values use large tabular figures; secondary diagnostics may move into an accessible disclosure.

## Motion, depth and access
Use restrained tinted teal shadow (`0 14px 34px rgb(25 72 63 / 8%)`) only to establish useful depth. Motion is purposeful; prefer transform/opacity, natural easing, shared-parent opacity for groups, and keep inference independent. Target 60 FPS on supported devices; if measured performance falls below 24 FPS persistently, remove/simplify effects. Honor `prefers-reduced-motion`. Focus ring remains visible. Semantic HTML, keyboard use, adequate contrast, accessible icon labels, status text and non-color cues are required.

## Responsive and metadata
Verify at 320, 375, 390, 768, 1024 and 1440px: no horizontal scroll, wrapped/clipped button labels, unstable camera alignment or inaccessible controls. Design desktop/tablet/mobile deliberately and allow long text to wrap. Root metadata uses Next Metadata; private app routes must be noindex and expose no patient-specific metadata. Kinora uses `public/favicon.svg`, `public/apple-icon.png`, `app/manifest.ts`, and the 1200×630 `public/branding/kinora-social.png` preview (SVG source also retained). Canonical URLs only when deployment origin is known. Document language is English pending product decision.

## Approved foundation pattern
Use a quiet warm canvas, one clear headline, readable supporting copy, a single status note, and generous whitespace. Build later clinical workflows from shared primitives and data hierarchy, not a grid of identical cards. No stock illustrations, fake testimonials, gratuitous icons, sparkle labels, or decorative animation.

## Public site direction
The public landing page uses an editorial two-column hero with a custom pose/reference SVG and a short three-part workflow explanation. Keep the warm paper, botanical ink and restrained teal palette; avoid gradients, decorative shadows, generic feature-card grids and invented testimonials. System/light/dark themes use semantic palette variables; the stored/system theme is applied before paint. Public navigation is sticky, and the mobile menu supports Escape, outside click and navigation-close behavior. Public cookie choices use equal visual weight, remain keyboard reachable, and do not block essential sign-in. Long legal pages show reading progress and a back-to-top control.
