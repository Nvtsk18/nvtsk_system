# NVTSK SYSTEM 0.5 — Work preflight / 2026-12-05

Status: product decisions approved in chat; static source audit completed; runtime/browser and deployment not tested. Source baseline: main @ 64f5799d61742cb937cfbe039ad1a84113c4f9ab, index version 120-rc.1. This document is on a separate branch; no production files were changed. Start implementation from latest main after checking drift against this SHA. Use this file as task brief, not as proof features work.

## 1. Reuse existing code — do not rebuild
Paths relative to silver-command-05/. Line references are at the baseline SHA.
| Priority | Source | Existing evidence | Required delta |
|---|---|---|---|
| P0 | model.js:60,220–455 | migrate(), validate(), apply() pure cloned-state reducer | extend existing reducer with commands, event identity, immutable business audit and correction, not a second store |
| P0 | app.js:81–114 | IndexedDB snapshot transactions, optimistic expected record, BroadcastChannel, navigator.locks, validate before write, limited history/undo | atomically commit domain state + event receipt; no business rollback via ordinary undo; ensure retry same command returns prior result; snapshot migration and backup |
| P0 | model.js:84–151,153–165,331–342,459–495; app.js:910–1001 | existing finance, read-only Merit projections, settlement, ALPHA LAB | replace new-case policy with approved Case mint / Shard reserve / Shard release; keep money ledger independent and historical policy records intact; remove public word Passport |
| P1 | model.js:228–229,263–314; app.js:20,57,703,802,834 | user/member profiles, teams, personal onboarding | independent identity, invitation/acceptance/leave, member history snapshot, rates/availability/confirmed skills, three perspectives and privacy |
| P1 | model.js:231–233,282–290,331–342,402–420; app.js:117,536–619 | Case/Shards/Tasks, draft/submitted/accepted, assigned workers, simple progress | negotiated lifecycle, dependencies, progress volumes, whole hours, approvals, schedules, revision/partial/cancel/dispute |
| P1 | model.js:197–204,234–247,421–446; app.js:564,612,660 | movements, stock by Case/Shards and recipients | reserve vs available, ownership/location/custody, acknowledgement, consumption/return, linked asset registry, costs, completeness |
| P1 | model.js:170–193,447–451; app.js:1040–1052 | rental records and overlap validation by listing | bind listing to physical asset id, prevent booking across listings, preserve negotiated rate, internal-only price references, review legacy rental fees/Merit |
| P1 | model.js:205–218,329–330; app.js:1012,1066+; training-maps.js | Grid posts/deals linked to Case, training map views | two-sided market, shared map projection and actual availability, region/radius, negotiation->deal with confirmation |
| P1 | model.js:120–150; app.js:802,915 | Merit directions and member projection | Vector Map by actual skills, earned Merit attribution, lower Skill Grid; no extra issuance |
| P2 | index.html; workspace-layout.css; silver-dna.css; grid.css | existing mobile/desktop shell and approved logo asset | preserve style and reconcile home/navigation only where inconsistent |
| Boundary | cloud.html:48–102 | separate cloud workspace/sync path exists | do not accidentally enable/mix cloud with local data; check separately before promising multi-device behavior |

## 2. Confirmed product contract
- Mobile-first, independent local browser MVP; pilot installation crews. Registration email/password + nickname, Google if actually supported; no account-type choice. Local prototype is not a production authentication/authorization boundary; no real client PII in test data. Preserve current working code.
- Four horizontal Home blocks with swipe/arrows: profile (Personal/Team/Company), map, Grid, task timeline. Three round bottom buttons: quick actions / plus / settings. Messenger top drawer. Dark silver DNA, blue PV accents, original N mark, no rebrand. Osnabrück and Bodensee training regions; clearly label demo records.
- Personal digital business card and work environment: role, rate, location, availability (free/busy/partial/by date/by agreement), declared and verified skills, confirmed whole hours, Merit. Public view minimal; private details protected; Company sees authorized aggregates and work-related information, not personal drafts. All prices self-set; no algorithmic price enforcement. All work is agreed as piecework; an hourly rate may be a freely negotiated estimate/basis.
- Team/Company views reuse underlying IDs and facts. Team join by consent; one person may belong to multiple teams; leaving preserves personal assets, agreed history and team historical participation. Resolve open obligations separately. Don't block mere membership overlap; block conflicting accepted work intervals/duplicate confirmed hours.
- Financial transparency of agreed work and rates; individual bonus/commission/private finances may be restricted. Track planned vs actual costs, not fake payment. No new commission policy invented.
- Skill Grid: upper rectangular Vector Map with new anchor/line per skill, direction identifies skill, length grows from released Merit attributable to that skill; branching can be supported later, lower Grid shows confirmed hours, Merit, rate, availability, skill status. DC Montage = installation of PV modules incl. related DC work, not synonym for cable laying. Distinguish declared, verified, qualification/official authorization; do not infer regulated electrical permissions from work experience. Team/Company combine projections; Case describes required skills. Vector History/Fusion/Target, demand and growth advice can be extended after core MVP. Never count the same Merit twice merely because it appears in multiple views.
- Case project / Shard separately agreed deal / Task step. Shard states: draft, published, agreed, in progress, submitted, accepted/closed; revision/dispute/cancel branches. Names may adapt to existing state codes; don't conflate partial acceptance with final closure. Changes require both parties; dependencies warn and propose schedule, not auto-accept. Whole confirmed hours only, entered by worker, confirmed by Shard creator. Photos/criteria, partial volume/payment separate. Case aggregates actual progress, budget and status.
- Lager: Material / Tools / Garage. Owner, custodian, location, availability and history. Reserve, issue/acknowledge, consume or return; ownership separate from custody. Reserve doesn't physically move stock. Resource DNA derives feasible complete installation size from BOM; don't infer kWp only from modules. Rental listings refer to physical inventory, availability consistent across views, no double bookings. Return/remaining resources checked on Shard closure; no phantom automatic physical return. Show cost once in Case aggregation.
- Grid/Map: one market, same underlying offers with geo list/map projections, offer and seek, work/people/resources/services, radius and availability. Smart Messenger negotiation then both approve structured terms, one linked deal/Shard, no re-entry. No forced assignment. Recommend price and potential income only from sufficient comparable completed internal NVTSK transactions in region; no outside rental-shop benchmark; no invented probability/range when data absent.
- Event Engine: one fact/one event ID/many projections. Atomic, idempotent, replayable/auditable, corrective events not silent rewrites. All confirmed business changes use same write path. Retain historical data after membership change; no duplication.

## 3. P0 conflict register — actual source vs approved rules
1. model.js:92 uses 80/10/5/5 execution/organization/case/platform allocation, not approved latest model. :94–102 computes minted from allocated Shards and release from whole Case settlement. Approved: mint on Case creation at 1 Merit per € budget, reserve from that pool when Shard created, release ONLY at final Shard acceptance independently of Case payment; Task never mints/releases. Fixed illustrative value 0.01 €/Merit, hypothetical advertising fund 1% of accepted Shard price; no real withdrawal or creation fee or floating rate. In cents / hundredths of Merit, budget 100000 cents = 100000 hundredths of Merit. Keep historical policies versioned; do not retroactively alter agreed cash/Merit without explicit migration decision.
2. Prior approved team split: 2 people lead 50% / other 50%; 3 lead 50% / two others 25% each; 4+ lead 30% / remaining 70% equal among others. This was described both as team bonus within the 1% fund and as split of Merit. Do not silently add an extra issuance or double-distribute. Proposed interpretation for new policy: distribute one reserved Merit pool, with 1% its illustrative equivalent, not a separate mint. Mark this interpretation for confirmation if not supported by authoritative earlier spec; preserve existing payouts until clarified. SOLO and fractional remainder handling must be explicit, deterministic, tested.
3. model.js:171–180,140–145 and ALPHA LAB :485 currently create rental Merit and 10% fee. Today's rule says only Case mints. For MVP rental deals can be tracked without new Merit/fee until owner explicitly approves whether rental is a Case-backed deal and what fee policy applies; preserve historical entries. Do not silently erase legacy.
4. model.js:263–280 allows lead to edit roster directly. Add consent and historical attribution snapshot; current team lookup :200 must not rewrite history. app.js:7–20 separate workspaces + local registry; cross-workspace consistency requires canonical IDs and atomicity strategy, not just changing labels.
5. model.js:241–245 validates movement balance by Shard/item rather than recipient, while projection :202 groups by recipient. Validate custody at matching granularity. app.js:117 measures Case progress as count of accepted Shards, not accepted work volume; define weighted progress using declared unit/quantity and a documented cross-unit weight (proposed budget weighting for MVP, not approved yet).
6. app.js:101–114 has bounded 10-state undo history, not durable append-only event log. Reuse IndexedDB atomic persistence, add event identity and correction policy. Local browser can guarantee atomicity within its own database only. Do not claim cross-device sync or secure multi-user access without backend.
7. app.js:585–605 existing hours in estimates are not proof of actual confirmed time. Introduce actual work records, interval, memberId, shardId, status. Do not mix planned and confirmed hours.
8. index.html and app.js:922,974 use Merit Passport; approved interface should display Merit without this label. Verify actual Home/mobile navigation visually before redesigning.

## 4. Proposed implementation contract (engineering choices, not new business rules)
Use existing model version migration with non-destructive backup. Define command envelope {commandId, actorId, type, payload, expectedRevision}; event {id, commandId, type, actorId, occurredAt, entityId, data, schemaVersion}. Validate permission/status/invariants before committing. One IndexedDB transaction persists snapshot and event receipt (or both in one record) with compare-and-swap revision; identical retries return same result, mismatched reuse fails; failed commit leaves UI unchanged. Derive all aggregate selectors from canonical facts. Corrections link original event ID and compensating deltas. Persist stable member/team/company/asset/skill identifiers. Store membership participation at time of work, not current roster. For monetary/quantity fields use integer smallest units where possible; use exact deterministic remainder distribution. Do not make each page a source of truth.
Proposed minimal entities (adapt existing names): Skill, SkillAttribution, WorkLog, Membership, Asset, Reservation, CustodyMove, Deal, EventReceipt. Prefer incremental additions to existing domain over a wholesale rewrite. Single skill attribution per earned Merit entry for MVP or explicit allocation shares totaling the entry; never attach full entry to multiple skills.

## 5. Acceptance fixtures (run against real model + UI; not yet executed)
| ID | Scenario | Expected |
|---|---|---|
| M01 | Case €1000, no Shards | minted 1000 M, free 1000 M, released 0 |
| M02 | Create Shards €250 and €750 | minted 1000 M, reserved 1000 M, free 0; extra €1 rejected |
| M03 | Final accept €250 Shard while other open/unpaid | released 250 M, locked 750 M; advertising fund equivalent €2.50; euro payment status unchanged |
| M04 | Same accept command twice, reload/retry | one acceptance/credit, 250 M released only |
| M05 | Task completion or partial acceptance | no Merit release |
| M06 | €10000 team split fixture under proposed single-pool interpretation | 2: 5000/5000 M; 3: 5000/2500/2500; 4: 3000/2333.34/2333.33/2333.33 M; total 10000 M; illustrative fund €100, no extra mint |
| M07 | Legacy workspace upgrade | original finalized balances/cash/records unchanged, migration idempotent, no mixed policy payout |
| E01 | force persistence failure on accept | no success state, no balance/skill/profile change |
| E02 | two tabs competing for same state revision | one commit; other refreshes/retries without duplicates |
| E03 | correction to confirmed stock entry | audit retains original and correction; correct total everywhere |
| P01 | member logs 8 h; creator confirms | personal 8h, team/company each display same 8h; global unique 8h |
| P02 | 4 workers each 8h | team 32 person-hours, not 8 or 96; distinguish duration from person-hours |
| P03 | member leaves or joins two teams | personal record stays; historical team attribution stays; current roster correct |
| P04 | overlapping accepted shifts | reject overlap, non-overlap allowed; self-declared 8.5h fails actual whole-hour rule |
| P05 | new personal account | private by default; no access to others' drafts; current actor stable on refresh |
| V01 | accepted DC Montage earns 250 M | corresponding vector grows exactly once; cable-only skill not conflated; no other skill gets duplicate |
| L01 | receive 40, reserve 20, issue 20 to A | physical warehouse 20 after issue; available 20; A custody 20; global stock 40; project projection same |
| L02 | A has 20, B has 0; B tries return 1 | rejected; A returns 5 => warehouse 25, A 15 |
| L03 | consume remaining 15 at object | warehouse 25, A 0, consumed 15; no artificial return on closure |
| L04 | two bookings via different listings of same tool | overlapping confirmed bookings rejected; ownership unchanged |
| L05 | 40×500 W modules, rails/fasteners suffice for only 30 modules | feasible 15 kWp, not 20 kWp; missing BOM shown |
| C01 | 60/100 modules accepted partially | 60% progress; no Merit unlock until final acceptance |
| C02 | change accepted terms | proposed changes don't alter agreement; both confirm, budget/cap checked atomically |
| C03 | dispute/cancel | no silent payment or Merit release; agreement/return recorded, unearned reserve handled once |
| G01 | same offer map + Grid; accept once | same offer ID, one deal, both availability views update |
| G02 | no comparable internal market data | no fabricated pricing/probability; show insufficient data |
| G03 | negotiate and accept via Messenger | exactly one linked Shard/deal; repeated accept safe |
| UI01 | mobile viewport 390×844, desktop, reload | registration -> home -> four swipe sections -> operations; no clipping or dead buttons; project persists |

## 6. Work execution order and definition of done
A: diff latest main vs baseline; run current tests/ALPHA LAB, inspect repo scripts; inventory only new changes rather than repeat full architecture research.
B: implement P0 event persistence + new versioned Merit policy and migration; unit tests M/E first. Block only ambiguous business policies, not unrelated work.
C: implement P1 vertical path Personal→Team→Case→Shard→Lager→accept→Merit→Vector Map→Grid using one fixture; add rental/messenger and marketplace projection.
D: mobile visual acceptance and regression; use existing ALPHA LAB with fictional participants, update tests that encode old policy explicitly, never just delete assertions to make them pass. Check registration link and GitHub Pages actual deploy; report command outputs, screenshots, failing tests, and known limitations.
Deliver changed files/commit, working registration URL, short test matrix pass/fail/not run. Do not claim production readiness, secure auth, real money, cloud sync, actual availability or live pricing without verification. Do not spend first session redoing this analysis. No arbitrary repeated design iterations or release before tests.
