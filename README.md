# JazzHQ Navigator — Phase 1 and 2

**Talk before you walk.** An immersive 3D trade-show world with a light product interface on top. First demo: the German Pavilion in Hall 35 at GITEX Global 2026.

This is a standalone local demo. It does not connect to the JazzHQ marketplace, PRM or any production service, holds no credentials, sends no visitor data anywhere and is not deployed.

## Run

```bash
npm install
npm run dev -- --port 3200   # http://localhost:3200
npm run lint
npm run build
```

`/` is the experience. `/lab` is an asset check page for characters and animation clips.

Controls: `W`/`S` or the up and down arrows walk along the aisle, hold `Shift` (or use the Run button) to run, `A`/`D` or left and right take a branch at a junction, click or tap the floor to walk there, drag sideways to look around while standing, `E` or `Enter` to ask your guide about the stand you are beside, `Esc` to cancel a walk. On touch devices a direction pad appears, and the scene runs in a lighter mode.

## What is in the milestone

| Screen | Status |
| --- | --- |
| 01 Landing | Full-screen cinematic orbit of the hall, one "Enter exhibition" action, anonymous guest entry |
| 02 Exhibition | Third-person character, modular stands, animated visitors and staff, mini-map, hall indicator, proximity prompts, 2D map toggle, search, category filters, zoom and reset |
| 03 Exhibitor details | Side panel over the 3D world: booth, categories, description, source link, "Walk me there" |
| 04 Membership | Demo join dialog, shown when a guest opens member-only research. Labelled as a demo; state lives in memory only |
| 05 AI guide | Disclaimer gate (accept or decline), suggested questions, cited answers, shortlist, return to hall. Simulated guide, labelled as such |
| 06 Shortlist and claim | Shortlist panel; claim request form that records a local "pending review" state and never grants verification |

Screenshots at 1440 px and 390 px are in `docs/screenshots/`.

## Phase 2 additions

> The people features described in this section (leadership profiles, People of GITEX, booth and roaming guides) were removed in Phase 3, Milestone B. They are described here as a record and remain in Git at the tag `phase-2-final`.

- **Visitor identity:** guests explore with a default avatar. The profile control (top right) opens "Customise my avatar": four animated characters, a display name, and a demo join step, since personalisation is a member feature. Position and any open profile are restored after joining (`requestJoin` / `completeJoin` in `src/lib/store.ts`).
- **People behind the products (pilot on booth C40):** a generic JazzHQ guide with a name label, a welcome bubble and an interaction ring appears as you approach. `E`, click or tap opens the founder profile panel. Labels hide when you move away or a wall is in the way. To extend, add booth ids to `GUIDE_BOOTHS` in `src/lib/layout.ts`.
- **Profiles (`src/data/people.ts`):** one public professional profile per exhibitor, shown above a generic guide character with name, designation and a "Virtual profile" tag. Founders get "Founder profile", executives "Leadership profile". LinkedIn, background, story and company insights are member-only, and a row is shown only when it has data. Records marked `basis: "supplied"` or carrying a `review` note (C43, B61, B66-5, B67) need re-checking before release. No exhibitor has yet permitted an individual avatar.
- **Hall:** coloured aisle runners with direction chevrons, hanging wayfinding signs, wall colour panels, more visitor outfits, standing groups, and one extra furniture piece per stand variant. All illustrative; booth footprints are unchanged.
- **Navigation:** click or tap the floor to walk there (straight line, stops at obstacles), a camera view cone and entrance labels on the mini-map, a visible search field with the `/` shortcut.

- **Business attire:** every character wears a blazer over a collared shirt, tailored trousers and dark shoes, drawn by the garment shader in `Character.tsx`. Booth staff and guides also wear a lanyard and badge. Standing poses open the hands and bring arms and feet in.
- **Locked founder pattern:** guests see "Unlock founder profile" with a lock; the panel lists four member-only rows with lock markers and a "Join JazzHQ to unlock" action. With no verified founder the panel names the JazzHQ guide instead of a placeholder person.

- **People of GITEX (`src/data/gitex-2026-people.json`, `src/data/directory.ts`):** an internal candidate directory of 34 public professional profiles (30 announced participants, 4 proposed JazzHQ virtual hosts), kept separate from the 19 Hall 35 exhibitor profiles in `people.ts`. The JSON is the source of truth; nothing is added to it in code.
  - Generic JazzHQ guides (3 on desktop, 2 on touch) walk two aisle loops, stop and turn when you come close, show a welcome bubble, an interaction ring and an `E` prompt with a lock, and open the People of GITEX list. Anonymous visitors are unchanged.
  - A directory profile opens in the same side panel as exhibitor profiles. Name, designation and company are public. LinkedIn, background and founder story are for members, and a row is drawn only when the JSON has a value, so an empty profile shows no locked section and no join prompt.
  - People are searchable by name, role or company from the existing search panel and from the People of GITEX list. Member-only fields are not indexed.
  - Every profile says it is not a live attendee. A company's stand in another hall is shown as the company's listing only; nobody from another hall is placed in a German Pavilion booth, and roaming positions are simulated and never drawn on the mini-map.
  - **Named roaming characters are off.** A person gets one only when their record has `publicAvatarEnabled: true` and `avatarConsent: "confirmed"`; today none do. For internal review only, `NEXT_PUBLIC_PREVIEW_NAMED_AVATARS=1` in `.env.local` shows the four proposed hosts and four participants with name labels on the generic guide model. Never set it in a public build.

Screenshots 16–29 in `docs/screenshots/` cover these (30–39 are the latest named profiles, 40–48 People of GITEX; 48 is the local named-avatar preview).

## Phase 3, Milestone A: guided movement (branch `phase-3`)

The hall is now walked like a guided tour rather than a free-roam game. `phase-2-final` tags the state before this work.

- **One navigation graph (`src/lib/nav.ts`):** 31 way-points and 34 straight aisle segments, built from the runner centre lines and each booth's approach point. Every segment is checked against booth footprints, the lounge, neighbouring stands, the directory wall and the hall walls with 0.85 m clearance; a segment that fails is left out and listed in `navReport()`. Manual movement and automatic routes use the same graph, and the companion will too.
- **Movement (`Player.tsx`):** forward and back follow the aisle; left and right take a branch at a junction (or step to one within about 2 m). Jumping and running are gone. Ecctrl still does the physics; a visitor pushed off the network is put back on it. Holding back for a moment turns the visitor round.
- **Routes (`src/lib/walk.ts`):** "Walk me there" and a click or tap on the floor walk the visitor along the shortest path (Dijkstra) instead of teleporting. A violet line and ring mark the route in the hall and on the mini-map, and the top-centre bar names the destination with a Cancel button. `Esc`, Cancel or any direction key stops the walk; a destination with no path, or a walk that stops making progress, reports that in a short notice. Teleporting remains only for restoring position after the demo sign-in.
- **Camera (`CameraRig.tsx`):** fixed tilt and distance, no zoom. The view turns with the aisle being walked; a sideways drag looks up to about 110° either way while standing and recentres when walking.
- **HUD:** destination bar top centre, mini-map with aisles and route bottom left, a four-way direction pad bottom right (key caps on desktop, large arrows on touch) that shows which ways are open, and a collapsible mini-map on phones. The analogue joystick, run button, zoom buttons and control hints were removed.

Screenshots 49–58 cover this milestone.

## Phase 3, Milestone B: one JazzHQ companion

- **Removed from the product:** leadership and founder profiles, LinkedIn unlocking, the People of GITEX directory, named roaming characters, the guide at each booth, and people results in search. Their data files (`src/data/people.ts`, `src/data/directory.ts`, `src/data/gitex-2026-people.json`) and components were deleted from this branch, so none of it is in the client bundle. The earlier implementation is kept in Git at the tag `phase-2-final`.
- **The companion (`src/components/world/Companion.tsx`, `src/lib/follow.ts`):** one guide in a generic business outfit waits at the doors, says "Hi! I'm your JazzHQ guide. Let's explore the exhibition together." and then follows the visitor. It has no physics body. It moves only along the aisle graph from Milestone A, about 1.5 m behind and a step to one side, walks or jogs to keep up, stops when the visitor stops, and is put back beside the visitor after the demo sign-in. It is an independent guide, not a representative of any exhibitor and not a likeness of anyone.
- **At a stand:** when the visitor stops beside an exhibitor, the guide gives one short introduction built only from the directory entry (name, booth number, first listed category). It is not repeated while the visitor stays there. "Ask your guide" (`E`, a tap on the prompt, or a tap on the guide) opens the company profile, then the existing membership, disclaimer and simulated conversation flow.
- **Company profile:** now carries the line "Internal preview data. Not from JazzHQ Marketplace."
- **Unit tests:** `npm test` runs seven deterministic checks with Node's built-in runner (no new packages): graph connectivity, clearance of every segment, a route to all 19 booths, an unreachable destination, and the companion following to every booth without leaving the aisles.

Screenshots 59–68 cover this milestone.

## Phase 3, Milestone C: company conversation

- **One guide, 19 companies:** the conversation is always with the JazzHQ Guide. A card at the top states which company it is about (name, hall, booth, listed products and solutions), built from the directory entry.
- **Guests:** one "Ask your guide" now opens membership directly, titled with the company, and joining continues to that company's disclaimer and conversation.
- **Answers (`src/lib/adapters/guide.ts`):** still the simulated adapter, answering only from the public directory entry. Every answer cites its source. Anything outside the entry gets "I don't know, and I won't guess" under a "No sourced answer" label. An unrelated "what is…" question used to return the company description; it is now declined.
- **Suggested questions:** generated per company (what they do, what they list, where the booth is, one listed category, contact), and each disappears once asked. A test checks that every suggestion for all 19 exhibitors has a sourced answer.
- **Connection action:** a website link appears only for exhibitors whose directory entry has one. There is no other contact route in the data, so none is offered.
- **History:** one conversation per exhibitor, kept for the session. If the visitor walks to a different stand with a conversation open, a one-tap line offers to switch to that company.
- **Unchanged:** membership gate, disclaimer acceptance per exhibitor, shortlist, simulated-demo labelling. No live AI or Marketplace connection.

Screenshots 69–74 cover this milestone.

## My Event Journey (feature flag, internal review)

An optional activity panel in the style of fitness rings. It is **off by default**. Turn it on for a build with `NEXT_PUBLIC_EVENT_JOURNEY=1` (for example in `.env.local`), or for one browser tab by opening the page with `?journey=1`. When it is off there is no journey UI, no tracking and nothing written to storage.

- **What it counts:** virtual steps (distance walked in the hall ÷ a nominal 0.75 m stride), unique booths visited (a stop beside a stand), unique companies researched (the guide gave a sourced answer; an "I don't know" does not count), and the current shortlist count.
- **What it does not count:** the spawn, the entrance fly-in, teleports such as the position restore after sign-in, camera movement, and the companion's movement.
- **Storage:** only `{ metres, visited, researched, unlocked }` in `sessionStorage`, keyed to this event. No names, positions, health or location data. It survives a refresh and the membership flow and ends with the tab.
- **Performance:** distance is accumulated outside React; the store and storage are updated only when the whole-step count changes, at most about twice a second.
- **Interface (`src/components/hud/EventJourney.tsx`):** a small three-ring indicator above the mini-map (a ring button at the top right on phones) opens a card (a bottom sheet on phones) with the rings, totals against targets of 100, 19 and 5, the shortlist count and six achievements. Totals keep counting past the targets. An achievement shows one small note for 4.5 s; there is no sound or full-screen effect, and ring animation is off under reduced-motion.
- **Logic and tests:** `src/lib/journey.ts` is pure and covered by `tests/journey.test.ts`; `src/lib/journeyStore.ts` holds the flag, the session store and the three tracking calls made from `Player.tsx` and the conversation panel.
- **Attribution:** the SVG ring drawing follows the approach of [react-activity-rings](https://github.com/JonasDoesThings/react-activity-rings) by JonasDoesThings (MIT). No package was installed; persistence uses the `persist` middleware already in Zustand.

Screenshots 75–82 cover this feature.

## Run mode

- **Control:** a Run button sits beside the direction pad (desktop and phone). A tap toggles running; it turns JazzHQ violet and reads "Running". On a keyboard, holding `Shift` runs for as long as it is held. Running mode changes the pace only: nothing moves until a direction is pressed or a route starts. Every visit starts in walking mode.
- **Pace (`Player.tsx`):** walking 2.3 m/s, running 4.5 m/s, for manual movement and for routes alike. (Routes used to run at 4.6 m/s regardless; they now follow the chosen mode.) The visitor eases off before the end of an aisle and for the last 3 m of a route, so a run does not carry past a junction or a stand. Walk and jog animations cross-fade with hysteresis.
- **Unchanged:** aisle restrictions, fixed camera tilt and distance, no jumping.
- **Companion (`lib/follow.ts`):** takes the visitor's pace, walking behind a walker and jogging behind a runner, and adjusts its speed to hold a steady gap rather than stopping and starting.
- **My Event Journey:** steps still come from distance, so running covers the same steps for the same path.

Screenshots 83–88 cover this.

## Data provenance

Three tiers are kept apart in code and in the interface.

1. **Verified event data** (`src/data/event.ts`): event name, dates (8–11 December 2026), venue (Expo City Dubai) and Hall 35 in the Industry 5.0 zone, read from the official GITEX venue map PDF.
2. **Verified booth data** (`src/data/gitex-2026-german-pavilion.json`): 19 exhibitors with booth numbers, categories, descriptions, websites and floor-plan rectangles, taken from the public German Pavilion directory and floor plan at `gitex.german-pavilion.com` on 6 December 2026. Every exhibitor is `unclaimed`; nothing in the app can mark one verified.
3. **Illustrative geometry** (`src/lib/layout.ts`, `src/components/world/*`): the metric scale, hall shell, stand heights, open sides, fit-out, furniture, neighbouring "ghost" stands and visitors. Booth positions and proportions follow the pavilion plan; everything else is a demonstration and is labelled so in the hall selector and the 2D map.

Rights to reuse the pavilion plan and directory content are **unconfirmed** (`event.rights`). Confirm them before any release outside internal review.

## Architecture

```
src/app/                 routes (/, /lab), layout, brand tokens
src/components/world/    R3F scene: Experience, Hall, Booths, Character, Player, Visitors, CameraRig
src/components/hud/      interface layer: Landing, Hud, MiniMap, ExhibitorPanel, Dialogs, SidePanels, Map2D
src/data/                verified event and booth data
src/lib/layout.ts        plan pixels to world metres; illustrative layout decisions
src/lib/store.ts         zustand UI state plus a mutable `live` object for per-frame values
src/lib/adapters/        auth, guide, search: the only integration seams
scripts/prepare-assets.mjs   builds public/models from the Quaternius source packs
```

Adapters to replace for production:

- `adapters/auth.ts`: `DemoAuth`, in memory. Replace with the existing JazzHQ identity (SSO/OIDC). Do not build a second account system.
- `adapters/guide.ts`: `SimulatedGuide`. Answers only from the exhibitor's public record with citations, and abstains on pricing, customers and anything else not in the source. Replace with a call to the external agent service; keep the disclaimer version and the abstain behaviour.
- `adapters/search.ts`: Fuse.js keyword ranking. Guests search by name and booth; members search across descriptions and categories. Replace with the marketplace's semantic search.

## Open-source components integrated

| Component | Use | Licence |
| --- | --- | --- |
| three 0.187 | Renderer | MIT |
| @react-three/fiber 9 | React renderer for three | MIT |
| @react-three/drei 10 | Text, Environment, Instances, KeyboardControls, Edges | MIT |
| @react-three/rapier 2 | Physics, colliders, camera raycast | MIT |
| ecctrl 2 | Character controller, touch joystick and button | MIT |
| Leaflet 1.9 | 2D map (CRS.Simple) | BSD-2-Clause |
| Fuse.js 7 | Keyword search | Apache-2.0 |
| zustand 5 | State | MIT |
| shadcn/ui + Base UI | Dialog and form primitives | MIT |
| lucide-react | Icons | ISC |
| Tailwind CSS 4 | Styling | MIT |
| Inter (fontsource) | Interface and in-world type | OFL-1.1 |
| Quaternius Universal Base Characters | Player, staff and visitor meshes, hair | CC0 |
| Quaternius Universal Animation Library | 12 clips: idle, walk, jog, sprint, talk, sit, jump, interact | CC0 |
| glTF-Transform (dev) | Asset pipeline | MIT |

Licence texts for the Quaternius packs are in `public/models/`.

Evaluated and not used:

- **pmndrs/react-three-next**: pinned to Next 14, React 18 and R3F 8, last updated in 2024. Its canvas-in-layout pattern was followed on a fresh Next 16 scaffold instead.
- **swift502/Sketchbook**: archived; read as a reference for camera and character state handling only.
- **react-leaflet**: Hippocratic licence, so Leaflet is used directly.

Notes on the assets: the Quaternius base characters ship unclothed, so clothing is drawn by a small shader that colours tops, trousers and shoes from skin weights. Ecctrl 2 no longer follows the camera or reads keyboard input itself; `Player.tsx` and `CameraRig.tsx` do both.

## Known limitations

- One hall section only (the German Pavilion block of Hall 35). The hall selector lists nothing else.
- Visitors walk fixed loops and do not avoid the player. Roaming guides stop for the visitor and keep apart from each other, but anonymous visitors can still pass close to them.
- No automated tests yet. Lint, type check and production build pass; the flows were checked by hand and by scripted browser captures at 1440 px and 390 px.
- Exhibitor logos are not used (no permission); stands show names in type.
- Leva is installed but unused and can be removed.
- The aisle centre lines are illustrative, like the hall shell. Booth interiors and the lounge cannot be entered; each booth is viewed from its aisle.
- Anonymous background visitors do not use the navigation graph and can cross the visitor's path. The companion has no collision body, so the visitor can walk past it.
- The Kenney Furniture Kit was not integrated; furniture is still built from primitives.
- The Quaternius base meshes are muscular "superhero" bodies with painted-on clothing. Clothed character models would need a different pack.

## Remaining integration dependencies

1. Written permission to use the GITEX and German Pavilion plan, exhibitor names and descriptions.
2. An official, measured hall plan to replace the illustrative scale and shell, and to add further halls.
3. JazzHQ identity contract (SSO/OIDC) for `adapters/auth.ts`.
4. Marketplace exhibitor IDs and a search endpoint for `adapters/search.ts`.
5. The external AI agent service (endpoint, service-to-service auth, citation format, server-side disclaimer record) for `adapters/guide.ts`.
6. Persistence for shortlists and a reviewed claim workflow with an audit trail.
7. Approval and a target for any hosted preview.
