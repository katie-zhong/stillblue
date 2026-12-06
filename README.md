# Stillblue

![Stillblue logo](public/art/stillblue-logo.png)

A small single-player 2D browser game about crash-landing, exploring a planet, building a base, and repairing a rocket.

## Playable prototype (2D)

`npm install && npm run dev`, then open the printed URL. The game is top-down 2D on a plain canvas; placeholder shapes stand in for art.

- **Flow:** the game opens aboard the submersible. The hatch in the central view (or ↗) goes outside to the current level; ⌂ returns aboard from anywhere and refills oxygen. Bringing a level's part home clears it: a debrief shows gems collected, creatures met and the oxygen reset, then the next level unlocks.
- **Levels:** 1 The Shallows (Buttonback, Shellskip), 2 Wreckage Field (Glasswalker, Choir Eel), 3 The Deep (Lantern Maw, The Listener). Each is its own seabed around the submersible, and each creature has its own attack and voice.
- **Ocean:** WASD/arrows swim, move the cursor to aim, hold Space, J, or the attack control to attack repeatedly, E picks up the glowing part. A carried part drops where you black out; the map and dashboard point to it for recovery. Carried and dropped parts are saved. M or the minimap opens the full map. Oxygen drains faster in deeper levels; at zero, health drains.
- **Submersible:** drag, A/D, the side arrows or the mouse wheel pan between views: hatch, window (this level's creatures outside), creature photo wall, collection cabinet, machine bay and dashboard. Rooms start bare and fill in as gems, creatures and parts are found.
- **Intro & guide:** `src/story.js` opens with the logo in `public/art/stillblue-logo.png`, then a short intro built from the level layers (› next, » skip). `src/tutorial.js` spotlights the dashboard and hatch on the first visit; erasing progress replays it.
- **Dive coach:** `src/coach.js` teaches the first dive by doing: swim, strike, watch air, find the part, grab it, bring it home. Each step clears when you do it (› next, » skip all) and resumes on the next trip out.
- **Art:** level backgrounds, creature stickers (normal and taking damage), the rocket and the room views are SVG/JPG exports from the Figma "FINAL GRAPHICS" page, in `public/art/`. Ship parts are in `public/sprites/artifacts/`.
- **Code:** `src/data.js` levels and tuning, `src/state.js` saved state, `src/artifacts.js` part pickup/drop/install, `src/ocean.js` simulation and drawing, `src/artwork.js` level backgrounds, `src/rocket.js` interior and debrief, `src/hud.js` compass and maps, `src/audio.js` sounds from `audio-review/`. `npm test` runs the tests in `tests/`.

## Existing project context

The original repository describes Stillblue as a local-first lore hub for an ocean exploration, monster combat, and rocket restoration game. Its initial README notes that interactive files are planned and no website deployment is configured.

The approved five-level direction brings ocean mystery, creature encounters, and a versatile salvage tether into the opening. Level 1 is the first playable deliverable; Levels 2–5 are campaign expansion plans. See [levels.md](levels.md) for the complete progression.

## Status

A self-contained local lore hub now exists in index.html; see [LOCAL-HUB.md](LOCAL-HUB.md) to open and edit it. The playable game described below is not implemented, and no game deployment has been verified. Source repository: https://github.com/aanxnd/stillblue. The new lore details are provisional.

## Concurrent plans

The fetched build spec in [AGENTS.md](AGENTS.md) describes a three-level first-person 3D game with oxygen expeditions, radio AI, and a survivor finale. The five-level brainstorm below preserves the design approved in this conversation. Its 2D stack, scope, tools, and story are a separate proposal, not an override of that build spec. Compare the reconciliation note in [levels.md](levels.md) before implementing either direction. Existing hub files remain unchanged.

## First playable version for the five-level proposal

1. Start in control beside the crashed rocket as a giant shadow passes beneath the ocean.
2. Immediately use a salvage tether to pull glowing wreckage and collect supplies.
3. Recover the navigation core from a small creature by moving obstacles into its path.
4. Place a power relay with the recovered supplies; restore navigation without a workshop prerequisite.
5. Unlock a stronger tether, reveal a second ship broadcasting your identification beneath the island, and open a short teaser passage.
6. Clearly mark the first mission complete and engine recovery as the next objective. Allow optional workshop construction and base expansion afterward.
7. Save resources, buildings, encounter progress, unique rewards, and discoveries automatically.

Target the first meaningful repair, upgrade, and mystery reveal within roughly two minutes. This is a playtest target, not a forced timer. Optional exploration can extend the session. Show one objective at a time and prioritize active gathering, visible rewards, short return routes, and quick retries.

The five levels are **Something Below**, **The Moving Reef**, **A Light That Follows**, **The Other Landing**, and **Wake or Escape**. Only the last level launches the rocket. Full details are in [levels.md](levels.md).

## Original stack for the five-level proposal

| Piece | Choice | Purpose |
| --- | --- | --- |
| Engine | Phaser | Rendering, movement, collisions, camera, input |
| Language | TypeScript | Gameplay and typed state |
| Build tool | Vite | Local development and static build |
| Saves | Browser localStorage | Progress in the same browser and site origin |
| Source control | GitHub | Repository and deployment integration |
| Hosting | Vercel | Playable public website |

No external APIs, backend, database, accounts, or paid engine are required. Saves do not sync between devices and can be lost when browser site data is cleared.

## Future setup for the original prototype proposal

These steps describe planned work; there is no runnable application yet.

1. Install a Node.js LTS release compatible with the selected Vite version, including npm.
2. Scaffold Phaser + TypeScript + Vite in this folder, preserving these documents.
3. Add npm scripts named `dev`, `typecheck`, `build`, and `preview`. Commit the package lockfile.
4. After scaffolding, install dependencies with `npm install` and start development with `npm run dev`.
5. Run `npm run typecheck`, `npm run build`, and `npm run preview`, then play through the full mission.
6. Use the existing GitHub repository for authorized commits and pushes.
7. When publishing is requested, connect that repository to Vercel and configure the project root, build command, and output directory to match the scaffold.

Update this section with verified commands, prerequisites, and the playable URL after implementation.

## Suggested structure

```text
src/
  main.ts       # Game startup
  scenes/       # Loading and planet scene
  systems/      # Gathering, placement, missions, saving
  data/         # Resource, building, and mission definitions
  types/        # Shared state types
  ui/           # HUD, build menu, objectives
public/
  assets/       # Art and audio with documented provenance
```

Start with original geometric placeholder art in a readable top-down view. Use a fixed map and desktop keyboard/mouse controls first. Proposed controls: WASD or arrows to move, E to interact, B to open building options, click to aim/fire the tether during exploration or place during build mode, and Escape to cancel. Display controls in the game.

## Milestones

| Milestone | Completion condition |
| --- | --- |
| Scaffold | Runs locally and produces a production build |
| Explore | Movement, collisions, gathering, and inventory work |
| Build | The opening relay and later workshop have costs and validated grid footprints |
| Mission | Challenge, core recovery, repair, and next objective work |
| Save | Reload restores the world without duplicate items or rewards |
| Polish | Clear instructions, action feedback, and full playthrough |
| Publish | Requested deployment is playable at a verified URL |

A few hours is a prototype target, not a guarantee. Prioritize the complete loop over extra art, buildings, or effects.

Out of scope: multiplayer, raids, accounts, online economy, procedural planets, full combat systems, Levels 2–5 implementation, cross-device saves, and full mobile controls.

## Acceptance checklist

- A new player can finish the mission using in-game instructions, with one clear objective at a time.
- The opening includes immediate tether use, a readable creature encounter, a visible repair, a useful upgrade, and the duplicate ship reveal.
- The first repair requires the core and relay; the workshop unlocks afterward.
- Retry preserves permanent progress, and the prototype clearly distinguishes its teaser from playable later levels.
- Resource counts never go negative; failed actions explain why.
- Buildings cannot overlap terrain, the rocket, other buildings, or essential access routes.
- Repeated input or reloads cannot duplicate resources, components, or rewards.
- Required resources stay obtainable so optional spending cannot permanently block progress.
- Refresh restores resources, buildings, deposits, and mission stage.
- Unavailable or invalid storage has a readable fallback.
- A confirmed reset starts a fresh game.
- The production preview loads assets and supports the complete gameplay loop.

## Documents

- [AGENTS.md](AGENTS.md): concurrent three-level build spec and coding-agent instructions.
- [LOCAL-HUB.md](LOCAL-HUB.md): existing local lore hub instructions.
- [lore.md](lore.md): world, campaign story, and narrative constraints.
- [levels.md](levels.md): five levels, two-minute opening, rewards, and playtest criteria.
