# Stillblue

A small single-player 2D browser game about crash-landing, exploring a planet, building a base, and repairing a rocket.

## Existing project context

The original repository describes Stillblue as a local-first lore hub for an ocean exploration, monster combat, and rocket restoration game. Its initial README notes that interactive files are planned and no website deployment is configured.

The plan below scopes the first playable prototype to exploration, base construction, and rocket repair. Ocean exploration and monster combat remain broader project direction; the provisional lore is a proposal to reconcile with that direction, not established canon.

## Status

Documentation only. No game code, dependencies, or deployment exists yet. Source repository: https://github.com/aanxnd/videogame. The new lore details are provisional.

## First playable version

1. Spawn beside the damaged rocket and inspect it.
2. Explore a small map and collect scrap, stone, and energy crystals.
3. Spend resources to place a workshop and power relay around the rocket.
4. Complete a short exploration challenge to recover the navigation core.
5. Return and repair the rocket's navigation system.
6. Unlock the next objective: restore the engine. This is the prototype endpoint, not a rocket launch.
7. Save resources, buildings, depleted deposits, and mission progress automatically.

Target a 10–15 minute first session. Capture the base-building feel through a placement grid, visible costs, and an optional workshop upgrade after the core loop works.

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
6. Create and push a GitHub repository when requested.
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

Start with original geometric placeholder art in a readable top-down view. Use a fixed map and desktop keyboard/mouse controls first. Proposed controls: WASD or arrows to move, E to interact, B to open building options, click to place, and Escape to cancel. Display controls in the game.

## Milestones

| Milestone | Completion condition |
| --- | --- |
| Scaffold | Runs locally and produces a production build |
| Explore | Movement, collisions, gathering, and inventory work |
| Build | Both buildings have costs and validated grid footprints |
| Mission | Challenge, core recovery, repair, and next objective work |
| Save | Reload restores the world without duplicate items or rewards |
| Polish | Clear instructions, action feedback, and full playthrough |
| Publish | Requested deployment is playable at a verified URL |

A few hours is a prototype target, not a guarantee. Prioritize the complete loop over extra art, buildings, or effects.

Out of scope: multiplayer, raids, accounts, online economy, procedural planets, combat systems, cross-device saves, and full mobile controls.

## Acceptance checklist

- A new player can finish the mission using in-game instructions.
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
- [lore.md](lore.md): provisional world and first mission.
