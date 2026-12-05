# Stillblue: five-level plan

## Status and scope

Approved creative direction, not implemented gameplay. This document defines the campaign and supersedes the original three-beacon opening. Level 1 is the first playable deliverable; Levels 2–5 are expansion plans, not a promise to build the full campaign within the hackathon.

## Relationship to the concurrent build spec

Newer remote work added a three-level, first-person 3D build spec in [AGENTS.md](AGENTS.md), plus a local lore hub documented in [LOCAL-HUB.md](LOCAL-HUB.md). This five-level plan records the requested brainstorm; it is not a silent replacement of those concurrent implementation contracts or the hub's existing lore.

The alternatives differ on level count, perspective/engine, oxygen and retry rules, opening tools, reveal timing, and the ending. In particular, the build spec withholds previous-crew information until Level 2 and ends with a survivor conversation in Level 3; this brainstorm reveals a duplicate signal early and includes a Level 5 launch. Reconcile these choices before implementation. The immediate-control, readable-objective, early-spectacle, and useful-reward principles can inform either version without revealing later lore early.

## Player promise

A fun salvage tool, something enormous beneath the water, and discoveries that visibly change the world. Give players control immediately. Introduce a creature and a mystery before asking them to gather construction materials.

Design for brief sessions and low tolerance for friction: one clear objective, one obvious point of interest, and concise action feedback. Teach by doing. Keep lore optional and readable after the action. Do not bury important events under constant pop-ups or effects.

## Campaign overview

| Level | Opening hook | Main activity | Reward and next question |
| --- | --- | --- | --- |
| 1. Something Below | A giant shadow passes beneath the motionless ocean beside your crashed rocket | Use the salvage tether, recover a stolen core, and place a power relay | Navigation and stronger tether unlocked; a second ship broadcasts your identification beneath the island |
| 2. The Moving Reef | The reef opens an eye: it is growing on a huge living creature | Recover an engine part lodged in its shell by calming it or taking a risky route | Engine restored; the creature reveals a landing platform matching your rocket |
| 3. A Light That Follows | A luminous creature follows you; larger creatures retreat from its glow | Guide the companion through kelp and gather fuel organisms | Fuel production unlocked; discover a recording of your crash dated before you arrived |
| 4. The Other Landing | A submerged wreck site resembles your own base | Explore its machinery and recover a thermal regulator while evading its defenses | Launch systems ready; learn that an earlier launch awakened something below |
| 5. Wake or Escape | Starting the engine disturbs the unnaturally still ocean | Prepare the base and choose an immediate dangerous launch or an extra shutdown objective | Escape and a clear consequence for your final decision |

The rocket stays the persistent home base until the final launch. Each expedition adds a capability, a visible repair, and a discovery. Avoid repeating the same resource quota in different scenery.

## Level 1: Something Below

### First two minutes

Timing is a playtest target, never a mandatory countdown or a claim about measured behavior. Let players pause and explore without punishment.

| Target time | Player action and feedback |
| --- | --- |
| 0–5 seconds | Start in control beside a sparking rocket on a low island. An enormous shadow passes under the water. No opening cutscene or mandatory diagnostic screen. |
| 5–20 seconds | Show one prompt: “Pull the glowing wreckage.” The salvage tether snaps debris toward the player with a clear impact and resource pickup. |
| 20–45 seconds | A small creature grabs the navigation core. Chase it and pull obstacles into its path to make it drop the core. |
| 45–90 seconds | Return by a short route and place a power relay with the recovered supplies. The base visibly lights up. |
| 90–120 seconds | Install the core, restore navigation, and unlock a stronger tether. The scanner reports a second ship with the same identification beneath the island. A nearby passage opens. |

Three knocks from beneath the hull, echoed by the radio, provide a brief optional audio/visual mystery cue. It must not interrupt control or be necessary to hear for progression.

### Encounter and construction

- Give the salvage tether immediately. It collects debris, moves obstacles, and influences the creature encounter.
- Keep the creature's route and reactions readable. Failure resets the nearby encounter, not the player's inventory or base.
- Teach one interaction at a time. Do not require a weapon tree or a full combat system.
- Place starter supplies on the critical path and cover the first relay cost. Prevent spending from making the opening impossible.
- The opening repair requires the core and relay. The workshop is unlocked afterward; it no longer gates the first navigation repair.
- The stronger tether can pull a heavier barrier aside. Show that obstacle before granting the upgrade so its purpose is obvious.
- After the opening, allow optional workshop construction, resource gathering, and base expansion. A longer exploration session is welcome but does not delay the first payoff.

### Completion and prototype boundary

Complete the level when navigation is restored and the duplicate signal is revealed. In the full campaign, the opened route leads toward Level 2 and the next objective is engine recovery. In the prototype, it opens a small overlook/teaser area with a clear “First mission complete — reef expedition coming next” message. Never present an unimplemented level as playable.

Use a scripted shadow, one creature, a few movable obstacles, one buildable relay, and a scanner message for the essential opening. Diving simulation, giant-creature AI, and the later mysteries are not prerequisites for this prototype.

## Level 2: The Moving Reef

Reveal the eye near arrival, before a gathering task. Explore the creature's coral-covered back to recover an engine assembly caught in its shell.

Offer two readable approaches: remove painful wreckage to calm the creature and expose a safe route, or traverse a shorter route guarded by defensive creatures. Both lead to the same required component and neither permanently blocks progression.

Expand tether use through moving obstacles and reaching salvage. Return to build a salvage station and restore the engine. The creature moves aside, revealing a submerged landing platform shaped for your rocket. The engine now works, but needs fuel.

## Level 3: A Light That Follows

Introduce the luminous companion immediately. Show a larger predator retreating from its light before explaining anything.

Guide the companion through the kelp forest while collecting a fuel-culture sample. Send it ahead to reveal paths or call it close for protection. Make the choice readable; avoid adding oxygen, hunger, and other meters merely to increase difficulty.

Build a bio-refinery at home to unlock fuel production. The companion reveals a sealed chamber containing a recording of your crash with an impossible earlier timestamp. Provide an actual clue in the recording, not only another unexplained question.

## Level 4: The Other Landing

Show the recognizable layout of your base as soon as the submerged site comes into view. Familiar silhouettes communicate the discovery without a long dialogue scene.

Recover a thermal regulator by exploring the ruined workshop and power systems. A defensive system creates encounters solved with tether positioning, moving cover, and light cues learned earlier. Open shortcuts as sections are completed.

Install cooling equipment at home to make launch possible. Recover an automated warning that an earlier launch awakened something below. Explain the physical origin of the duplicate signal here; the earlier recording and matching site must receive a coherent explanation by the finale. The exact underlying cause remains a writing decision, not established canon.

## Level 5: Wake or Escape

Engine startup sends waves across the still ocean and reveals movement below. Let the player see this while retaining control.

Bring the repaired systems online, route power, and complete short trips to exposed relays. Then present a clear choice with visible consequences: launch immediately through a more dangerous escape sequence, or perform an additional shutdown objective to quiet the disturbance before leaving.

Both routes can finish the game. Do not lock the ending behind unannounced resource grinding. Failure restarts a nearby sequence without destroying the persistent base or completed repairs. Preserve a pre-launch save for continued exploration.

Resolve the central mystery and show the consequence of the chosen route. End with an earned answer rather than only another cliffhanger.

## Engagement rules

- Start each level with its signature event, not a resource checklist.
- Keep one primary objective visible: “Catch the creature,” “Power the ship,” or “Follow the signal.”
- Make collecting active: pull wreckage apart, reveal caches, and gather while navigating encounters. Avoid long hold-to-collect actions.
- Preview the next useful reward before asking for effort.
- Prefer upgrades that change actions: heavier pulls, new routes, or revealing hidden creatures. Percentage bonuses are secondary.
- Make repairs visible through lights, machinery, engine parts, and cooling vents.
- Keep travel back to base short and unlock shortcuts after encounters.
- Give creatures understandable behaviors so avoidance and clever tool use remain viable.
- Preserve discoveries, repairs, and permanent unlocks on retries and reloads.
- Use checkpoints and natural stopping points. No login streaks, artificial waiting timers, or penalties for leaving.

## Playtest questions

Observe a first-time player without coaching:

- Do they act within the first few seconds and understand the tether prompt?
- Can they explain their current objective without opening a menu?
- Does the creature encounter teach a reusable action?
- Can they reach the first repair and signal reveal in roughly two minutes without rushing?
- Do they notice what the stronger tether now allows?
- Do they understand what is complete and what is only teased?
- Do they want to investigate the duplicate ship, and can they say why?

Use confusion, idle time, repeated failures, and player feedback to adjust pacing. Timing targets are hypotheses to validate, not guarantees.
