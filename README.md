# Stillblue

A small single-player 2D browser game about crash-landing, exploring a planet, building a base, and repairing a rocket.

## Existing project context

The original repository describes Stillblue as a local-first lore hub for an ocean exploration, monster combat, and rocket restoration game. Its initial README notes that interactive files are planned and no website deployment is configured.

The approved five-level direction brings ocean mystery, creature encounters, and a versatile salvage tether into the opening. Level 1 is the first playable deliverable; Levels 2–5 are campaign expansion plans. See [levels.md](levels.md) for the complete progression.

## Status

Documentation only. No game code, dependencies, or deployment exists yet. Source repository: https://github.com/aanxnd/stillblue. The new lore details are provisional.

## First playable version

1. Start in control beside the crashed rocket as a giant shadow passes beneath the ocean.
2. Immediately use a salvage tether to pull glowing wreckage and collect supplies.
3. Recover the navigation core from a small creature by moving obstacles into its path.
4. Place a power relay with the recovered supplies; restore navigation without a workshop prerequisite.
5. Unlock a stronger tether, reveal a second ship broadcasting your identification beneath the island, and open a short teaser passage.
6. Clearly mark the first mission complete and engine recovery as the next objective. Allow optional workshop construction and base expansion afterward.
7. Save resources, buildings, encounter progress, unique rewards, and discoveries automatically.

Target the first meaningful repair, upgrade, and mystery reveal within roughly two minutes. This is a playtest target, not a forced timer. Optional exploration can extend the session. Show one objective at a time and prioritize active gathering, visible rewards, short return routes, and quick retries.

The five levels are **Something Below**, **The Moving Reef**, **A Light That Follows**, **The Other Landing**, and **Wake or Escape**. Only the last level launches the rocket. Full details are in [levels.md](levels.md).

## Planned stack

| Piece | Choice | Purpose |
| --- | --- | --- |
| Engine | Phaser | Rendering, movement, collisions, camera, input |
| Language | TypeScript | Gameplay and typed state |
| Build tool | Vite | Local development and static build |
| Saves | Browser localStorage | Progress in the same browser and site origin |
| Source control | GitHub | Repository and deployment integration |
| Hosting | Vercel | Playable public website |

No external APIs, backend, database, accounts, or paid engine are required. Saves do not sync between devices and can be lost when browser site data is cleared.

## Future setup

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

- [AGENTS.md](AGENTS.md): coding-agent instructions.
- [lore.md](lore.md): world, campaign story, and narrative constraints.
- [levels.md](levels.md): five levels, two-minute opening, rewards, and playtest criteria.
