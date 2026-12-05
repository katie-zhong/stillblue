# Agent instructions

## Scope and context

These instructions apply to this directory and its descendants. Read README.md, lore.md, and levels.md before making changes. The project starts as documentation only: do not assume application files, dependencies, Git remotes, or hosting already exist.

Implement the work requested by the user. Creating documentation alone does not request game implementation or publication. Preserve user work and inspect existing files before editing.

## Product goal

Deliver Level 1 from levels.md: immediate tether use, a readable creature encounter, core recovery, relay placement, navigation repair, a stronger tether, and the duplicate ship reveal. Target the first payoff within roughly two minutes and validate the timing through playtests. Keep one objective visible and retries short. Levels 2–5 are documented campaign direction, not part of the initial implementation. The rocket does not launch during this prototype.

## Technical direction

- Use Phaser, strict TypeScript, and Vite.
- Use localStorage for browser saves; no backend or external API is required.
- Prefer small modules and data-driven resource costs and mission definitions.
- Keep rendering/input in scenes and gameplay rules separable from rendering.
- Maintain one typed authoritative game state; derive HUD values from it.
- Use explicit grid-to-world coordinate conversions for building placement.
- Add dependencies only when they materially simplify an implemented requirement.

## Gameplay invariants

- Validate resources and placement before committing a transaction. Failed actions cost nothing.
- Never allow negative resources or overlapping building footprints.
- Preserve access to the rocket, mission objects, and essential deposits.
- Provide renewable resources or recovery mechanics so optional spending cannot soft-lock progression.
- Grant mission components and completion rewards once, including after reloads.
- Model mission stages explicitly rather than inferring them from visible objects.
- Navigation repair requires the core, power relay, and displayed materials. Starter salvage must cover the required opening costs. The workshop unlocks after this repair and cannot gate it. Consume the core and materials once.

## Saving

- Use a versioned, serializable save with inventory, buildings and upgrades, depleted deposits, player position, and mission flags.
- Save successful gathering, construction, upgrade, and mission transactions. Debounce movement saves; do not write storage every frame.
- Validate loaded data and handle malformed JSON, unsupported versions, blocked storage, and quota errors.
- Keep the session playable if storage fails and tell the player that saving is unavailable.
- Do not silently overwrite corrupt or incompatible saves. Offer recovery or a clear reset choice.
- Require confirmation before resetting progress. Scope storage keys to this game.

## Content and interface

- Begin with readable original placeholder art. Document third-party asset sources and licenses.
- Show objectives, resource costs, controls, and reasons an action is unavailable.
- Pair color cues with text or shapes; keep HUD text legible.
- Escape cancels placement. Interface clicks must not also trigger world actions.
- Follow the approved level progression in levels.md and the aligned lore.md. Label new proposals and keep unresolved mystery explanations provisional. Do not reintroduce the superseded three-beacon opening.
- General grid-based construction is inspiration; do not copy Clash of Clans artwork, characters, names, or interface assets.

## Validation

For documentation-only changes, check accuracy, relative links, and consistency; game tests are unnecessary before code exists.

After implementation:

1. Run the repository's actual type check and production build.
2. Add focused tests for meaningful state rules such as placement costs, single-grant rewards, and save validation. Avoid tests that merely mirror implementation.
3. Play through a fresh start, tether gathering, creature encounter, relay placement, repair, stronger tether unlock, signal reveal, optional workshop placement, and reload.
4. Check insufficient resources, invalid placement, repeated input, restored progression, and unavailable storage.
5. Verify assets and the complete mission in the production preview.

Report only checks actually performed and identify blockers honestly.

## Delivery

- Keep README commands, controls, implemented features, and deployment details current.
- Clearly distinguish plans from functioning features.
- Do not add accounts, multiplayer, raids, monetization, or a backend without a user-requested scope change.
- Keep secrets out of source control and browser code.
- Commit, push, and publish when authorized. Do not invent repository names, credentials, or deployment URLs.
