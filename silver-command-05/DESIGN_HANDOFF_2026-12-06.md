# SILVER DNA · Design handoff · 2026-12-06

Baseline: Work branch work/rc13-event-merit-2026-12-05 at d7327f9. Separate design branch; production and Work branch untouched. All changes are presentation-only. Do not treat this as a release.

## Changes prepared
- app.js: new renderVectorMap(cells) consumes existing NVModel.work.skillGrid output. Distinct anchors, stable known skill directions, readable labels, independent length determined by earned Merit, explicit declared versus verified anchors. No new Merit or fake data. Home now embeds Skill Grid and exposes personal region, rate and availability without a separate route.
- grid.css: dark silver/graphite map, fine grid, subtle blue accents and consistent touch targets.
- Static JS syntax passed; isolated renderer checks passed for stable known skill position, increasing length with increased Merit, declared point without earned line, empty state and arbitrary custom identifiers. Full browser regression and visual approval are pending.
- Geometry and scale are proposed design choices, not a new business rule. Branching/Vector History/Target can be added later. Unknown skills are laid out in additional rows; persistent positions for arbitrary newly added skills are not implemented. Skill panel uses existing scope permissions; full Team/Company business cards remain to be verified.

## Mobile-first design gate
1. At widths 320/375/390/430, start at registration: approved N logo, email/password/nickname; Google only when configured, no mandatory account type; no clipping or horizontal page overflow.
2. Home four swipable sections Profile / Map / Grid / Tasks, stable bottom dock; changing scope or slide must not unexpectedly reset unrelated navigation. Personal/Team/Company must use actual scope and access rules. In first section show real name, role, region, individual rate and availability, Merit coin, Vector Map and skill details. Show unknown/empty data honestly.
3. Coin uses approved M visual, not generic N logo. No Merit Passport label or gamified XP substituted for earned Merit. Separate historical, locked and released balances. Ensure privacy and correct scope for team/company totals.
4. Vector Map is a rectangular mini-map above detailed Skill Grid. New direction = new anchor, length grows only from released Merit attributed to that skill. DC Montage = installation of PV modules, not cable laying. Exact hours/Merit shown in detail list. Branching optional for later versions; do not make multiple copies of the same earned Merit.
5. Map and Grid use the same actual data; label demo map points. Preserve two regions, four demo cases each, and current interactions. Grid slide must become useful market surface rather than just two links. Task slide should show an actual schedule with dependencies rather than an unrelated count.
6. Dock: three consistent circular buttons quick actions / create / settings. Messenger top drawer. Use existing approved silver assets, restrained blue PV accent, accessible focus and tap area, no arbitrary redesign. The original visual reference PNG files have not been recovered in this chat; do not claim pixel-accurate matching without comparing them.
7. Lager/Case/Shard screens: prioritize actionable work state and clear reserve/physical/free stock, custody, confirmation, quality and costs; never add a decorative indicator that disagrees with Event Engine.
8. Verify real UI on Chromium and WebKit, capture same fixture at 390px plus desktop, compare with approved references and update WORK_PROGRESS. Run local + isolated server acceptance. Do not publish production just to make a demo link. ALPHA_LAB_PREVIEW.md in preflight branch defines isolated staging.
9. Integrate the design branch with selective cherry-pick or reapply the two-file diff to Work's latest head; resolve conflicts deliberately. Do not merge an old app.js wholesale. Update asset and service worker cache versions through existing mechanism when releasing. No business rules, database policies or production changes in design branch.

## Existing QA failure diagnosis (from source + actual logs)
On Work commit d7327f9, tests/preflight_browser.py:99–101 navigates to #start then logs out and expects #nv90-auth-form to be visible. app.js loginScreen() deliberately hides that form at #start until a company invitation is selected. Logout reloads current hash. Both browser logs show the form exists with hidden attribute and data-register=true. Thus this is a route/onboarding mismatch, not yet proof that ordinary registration is broken. Preserve test purpose (account isolation): explicitly navigate ordinary #register/#login after logout or define logout redirect to ordinary login, then assert account B cannot see A records. Retain separate invitation/onboarding test. No test removed or relaxed. Verify both engines.

## Next
Integrate isolated design patch after fixing current browser gate, then review the remaining Home sections and visual references. Maintain separation of preview vs public release. 
