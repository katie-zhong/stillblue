# STILLBLUE: build spec and agent instructions

Merged from the original repo `AGENTS.md` (Phaser base-builder prototype rules) and the hackathon build spec (3D first-person expedition game). Roughly 3 hours of build time. Read this whole file, `README.md` and `lore.md` before writing code. Anything marked **[DECISION NEEDED]** is unresolved: pick the simplest option, note it in your PR or summary, and keep going.

## 0. Scope and context

These instructions apply to this directory and its descendants. The repo started as documentation only: do not assume application files, dependencies, Git remotes, or hosting already exist. Inspect existing files before editing and preserve user work.

Implement the work requested by the user. Creating documentation alone does not request game implementation or publication.

**Reconciliation note (proposal, needs owner confirmation):** `README.md` and `lore.md` currently describe a 2D Phaser prototype (Emberfall, Wayfarer, Shatter Ridge, scrap/stone/crystal). This file is the newer direction. Section 5 (lore bible) overrides `lore.md` where they conflict. Until those two files are updated, treat their planet names, resources and 2D framing as superseded. The old base-building loop survives as the rocket base and repair mechanics in sections 2 and 3, not as a separate top-down game.

## 1. One-paragraph pitch
A researcher crash-lands on an ocean planet. The rocket (the base) is the only safe place, and its parts are scattered across the sea floor. Go out on timed oxygen expeditions, fight what lives there in painterly 3D first-person, retrieve artifacts, return, repair, and piece together what happened to the previous crew. The monsters are sentient. They attack because of what earlier explorers did, and because a survivor stayed behind. The rocket's onboard AI, heard as a radio voice, knows more than it says.

**Design principle:** a playtester gets 5 minutes. Impressive visuals and an immediate hook come first, lore second. They should finish with questions, not answers.

## 2. Core loop
1. **Rocket base:** see repair status and strengthen defenses. Short repair mini-game between expeditions.
2. **Pick the objective:** the HUD points toward the artifact (rocket part).
3. **Timed expedition:** first-person, move, fight monsters, reach the artifact, and get back to the rocket yourself.
4. **Oxygen:** a visible oxygen tank timer. If oxygen runs out while you're out, **the level restarts**.
5. **Base under attack while away:** evidence shows in the HUD (hull integrity, alerts). It adds time pressure and doesn't need to be a full second game.
6. **Return home** with the part and resources, repair, then go on to the next level.

The rocket does not launch during this prototype. The endpoint is the level 3 survivor conversation and its epilogue.

## 3. Scope: 3 levels
| Level | Theme | Notes |
|---|---|---|
| 1 Shallows | Tutorial | Basic monsters, first rocket part, radio introduces itself |
| 2 Wreckage Field | Previous crew's debris | Journals found here, tougher monsters, mini-boss |
| 3 The Deep | Colony edge | Boss, then the survivor conversation (final act) |

Names are placeholders. Keep level content simple (a handful of props, 1–2 monster types per level) and spend the polish on look and feel.

## 4. Game rules
- **View:** 3D first-person, painterly look. Use a stylized post-process (Kuwahara or watercolor-like), soft palette, and hand-painted-looking textures. **Do not chase realism.**
- **Controls:** WASD and arrow keys to move, mouse to look, space to attack.
- **Voice:** push-to-talk key (e.g. hold `V`) for voice commands. Never always-listening.
- **HUD:** health, oxygen tank and timer, objective direction/compass, power-ups, base alerts. No monster trackers (they preserve tension).
- **Navigation home is manual.** No fast-travel or "return to base" command. The player finds their own way back.
- **Death or oxygen out:** restart the level.

**[DECISION NEEDED]** Tech stack. Shared baseline: strict TypeScript and Vite, browser game, static build hostable on Vercel. Engine: **Three.js** (the original Phaser choice is 2D and cannot deliver first-person 3D). Keep the module boundaries in section 8 unchanged if you pick something else.

### Gameplay invariants (carried over from the original repo rules)
- Validate resources and placement before committing a transaction. Failed actions cost nothing.
- Never allow negative resources or overlapping base-defense footprints (if defenses are placed on a grid, use explicit grid-to-world conversions).
- Preserve access to the rocket, the artifact, and essential resource deposits.
- Provide renewable resources or recovery mechanics so optional spending cannot soft-lock progression. Level restart must always be possible.
- Grant rocket parts, journal entries and completion rewards once, including after reloads and level restarts.
- Model mission/level stages explicitly (including `revealStage`) rather than inferring them from visible objects.
- Repair of a rocket part consumes the artifact and displayed materials exactly once.

## 5. Lore bible (the single source of truth for all AI prompts)
- **Setting:** an ocean planet with a hidden mermaid-alien colony.
- **Truth:** the monsters are the colony's sentient inhabitants. They attack because of past interactions with earlier explorers, and because one explorer, the **survivor**, stayed behind.
- **The radio AI** was installed on the rocket and knows the previous crew's fate. It withholds that and never lies outright. It deflects, understates, and changes the subject.
- **Reveal schedule:**
  - Level 1: radio is helpful and warm. No hints about the previous crew.
  - Level 2: journals reveal there was a previous crew. The radio acts evasive when asked about them.
  - Level 3: the radio's omission is revealed, the monsters' sentience becomes clear, and the player meets the survivor.
- **Rule for all AI text:** never reveal a later-level fact earlier than scheduled. The radio is tied to the reveal schedule above and is not free to improvise lore.
- **Tone:** quiet, lonely, a little uncanny. Not jokey, not grimdark.
- Treat `lore.md` as provisional creative direction and label any new lore proposals as proposals.

**[DECISION NEEDED]** radio AI name (placeholder: "Halcyon").

## 6. AI features (in scope)
All AI features go through one backend module and use the OpenAI API. **Never put the API key in client code or source control.** Read model names from env config, not hardcoded. Every feature below **must have a scripted fallback** so the game is fully playable if the API is slow, down, or out of credits. Cache aggressively: credits are limited.

This backend is the only server-side code in scope. The original "no backend or external API" rule is relaxed for this module alone. Gameplay itself must run with the backend disabled.

### 6.1 Rocket radio AI (priority 1)
- Radio-style voice (text-to-speech plus a static/crackle filter on the audio). Pre-generate scripted lines (intro, level start, low oxygen, return) and generate reactive lines live.
- **Input:** the game-state JSON from section 8, passed on defined events (level start, oxygen thresholds at 50%/25%/10%, base takes damage, artifact picked up, return to base, first death).
- **Output:** one or two short sentences, in character, within the reveal schedule. Maximum about 25 words per line.
- **Don't** talk over combat. Queue lines and drop low-priority lines if the player is fighting.
- **Fallback:** a table of canned lines per event.

### 6.2 Voice commands (priority 1)
Scoped to a small closed set. Player holds the push-to-talk key and speaks. Transcribe, classify into one of the intents below using structured output or function calling with a closed enum. Anything unrecognized gets a radio line like "Say again?" and **never** triggers an action.

| Intent | Effect |
|---|---|
| `status_report` | Radio reads out oxygen, health, and base hull integrity |
| `objective_hint` | Radio gives a vague directional hint toward the artifact (no exact route) |
| `repeat` | Radio repeats its last line |
| `base_status` | Radio reports repair progress |
| `radio_mute` / `radio_unmute` | Mutes or unmutes reactive radio lines |

**Explicitly excluded:** movement, combat, return to base, or anything that skips gameplay. Voice is for information and atmosphere only.

**[DECISION NEEDED]** whether to add free-form chat with the radio. Default: **no**. The closed intent set is the in-scope version.

### 6.3 Journals (priority 1)
- The previous crew's journal entries found in levels 1–2, plus fragments from the survivor.
- Generate from the lore bible with structured output: `{ id, author, day, text }`, with 2–4 sentences each, roughly 6–8 entries total.
- **Pre-generate and cache** at build or load time, not mid-level. Each fresh run may use slightly varied wording, but facts must stay consistent with the lore bible.
- **Fallback:** a hand-written set of entries stored in the repo.

### 6.4 Survivor conversation (final act, priority 2)
- Free-form dialogue with the survivor in level 3, after the boss. A text input is fine.
- The survivor's persona prompt comes from the lore bible. They are guarded, tired, and not hostile.
- After a few exchanges (cap it at 4–6 turns), classify the player's stance into one of three outcomes with a structured-output call. **Proposed endings:** `peace` (help the colony and leave), `leave` (take the last part and go), `force` (take it by force). **[DECISION NEEDED]** final endings.
- Each ending is a short authored epilogue, not generated.
- **Fallback:** choice buttons that map to the same three outcomes.

### 6.5 Painterly field journal (priority 2)
- At the end of each level, capture a screenshot and turn it into a painted postcard with image generation, then add it to an in-game journal gallery.
- Generate asynchronously. The player never waits on it, and the postcard appears in the journal when ready.
- **Fallback:** show the screenshot with the painterly post-process shader and a caption.

### 6.6 Generated ambience (priority 2)
- Generate ambient sound beds (deep water, hull creaks, distant low calls) and monster vocalizations ahead of time as audio assets, rather than live at runtime.
- Keep a small library per level and loop it. This is a dev-time pipeline unless time allows otherwise.

## 7. Nice to have (only after everything above works)
- **Monster translation minigame:** the player decodes monster sounds as they progress. It's only valuable if it's a real minigame they have to complete, and they only get the benefit (readable monster speech) if they do it. Don't start this until sections 2–6 work end to end.
- **Radio remembers your choices:** referencing earlier fights or flee decisions. Out of scope for the hackathon.

## 8. Architecture and interfaces
Work in parallel against these contracts so modules don't block each other. Keep rendering/input in scenes and gameplay rules separable from rendering. Maintain one typed authoritative game state and derive HUD values from it. Prefer small modules and data-driven level, monster and cost definitions. Add dependencies only when they materially simplify an implemented requirement.

**Game state JSON (read-only snapshot passed to AI services):**
```json
{
  "level": 1,
  "oxygenPct": 72,
  "health": 90,
  "baseHullPct": 85,
  "monstersNearby": 2,
  "objectiveDistance": "far | mid | near",
  "inCombat": false,
  "revealStage": 1,
  "repairProgress": { "partsFound": 1, "partsTotal": 3 }
}
```

**Event bus events:** `level_start`, `oxygen_threshold`, `base_damaged`, `artifact_collected`, `returned_to_base`, `player_died`, `level_restart`, `boss_defeated`, `survivor_met`, `voice_intent`.

**Backend module (server-side):**
- `radio.reactToEvent(event, state) -> { text, audioUrl? }`
- `voice.classify(audio) -> { intent, confidence }`
- `journal.getEntries(level) -> Entry[]`
- `survivor.reply(history, playerText) -> { text, done }` and `survivor.classifyEnding(history) -> "peace" | "leave" | "force"`
- `postcard.generate(screenshotPng) -> imageUrl`

## 9. Suggested split across agents
| Agent | Owns |
|---|---|
| **A: Core game** | First-person controller, combat, oxygen and restart, 3 levels, HUD, base screen, repair minigame |
| **B: AI services** | Backend module in section 8, radio, voice-intent classification, journals, survivor, postcards, fallbacks |
| **C: Art, audio, repo** | Painterly shader and textures, ambience assets, README, hosting and deployment |

Merge points: the event bus and game state JSON from section 8. Agent A must emit these. Agent B must consume them.

## 10. Milestones
1. **Hour 1:** repo and hosting live. A character moves, looks, and attacks in a grey-box level. Event bus and game state stubs exist.
2. **Hour 2:** base screen, HUD, oxygen/restart, one monster type, one artifact loop, radio AI with scripted fallback working.
3. **Hour 3:** levels 2–3, voice commands, journals, survivor, painterly pass, postcards, ambience. **Cut anything that makes the demo unplayable.**

## 11. Saving
- Use localStorage with a versioned, serializable save: inventory/collected parts, base upgrades, level progress and `revealStage`, collected journals, unlocked postcards, and mission flags. Mid-expedition position need not persist; a reload may restart the current level.
- Save on successful transactions (artifact collected, repair, level complete). Debounce any frequent writes; never write storage every frame.
- Validate loaded data and handle malformed JSON, unsupported versions, blocked storage, and quota errors.
- Keep the session playable if storage fails and tell the player that saving is unavailable.
- Do not silently overwrite corrupt or incompatible saves. Offer recovery or a clear reset choice.
- Require confirmation before resetting progress. Scope storage keys to this game.

## 12. Content and interface
- Begin with readable original placeholder art. Document third-party asset sources and licenses.
- Show objectives, costs, controls, and reasons an action is unavailable.
- Pair color cues with text or shapes (e.g. oxygen and hull warnings); keep HUD text legible.
- Escape pauses or cancels placement. Interface clicks must not also trigger world actions.
- General base-building games are inspiration only; do not copy artwork, characters, names, or interface assets from other games.

## 13. Validation
For documentation-only changes, check accuracy, relative links, and consistency; game tests are unnecessary before code exists.

After implementation:
1. Run the repository's actual type check and production build.
2. Add focused tests for meaningful state rules such as oxygen/restart, single-grant rewards, reveal-stage gating, voice-intent classification fallback, and save validation. Avoid tests that merely mirror implementation.
3. Play through a fresh start, one expedition with a return, repair, a death/oxygen restart, and a reload.
4. Test with the AI backend disabled and confirm every feature falls back. Check unrecognized voice input, repeated input, restored progress, and unavailable storage.
5. Verify assets and the full level 1–3 flow in the production preview.

Report only checks actually performed and identify blockers honestly.

## 14. Rules for agents and delivery
- Do not add features that are not in this file. Ask or flag instead.
- Do not add accounts, multiplayer, monetization, or any backend beyond the section 8 AI module without a user-requested scope change.
- Keep every AI feature behind its fallback. Test with the API disabled.
- Keep AI-generated lines short.
- Never reveal lore ahead of `revealStage`.
- Keep secrets out of source control and browser code.
- Keep README commands, controls, implemented features, and deployment details current. Clearly distinguish plans from functioning features.
- Commit, push, and publish when authorized. Do not invent repository names, credentials, or deployment URLs.
- Keep this file updated if a decision changes.

## Five-level design brainstorm

The user requested the five-level brainstorm in [levels.md](levels.md), including immediate hooks and a two-minute opening payoff target. Preserve it as a separate campaign design plan. Its five-level structure, tether, duplicate-ship mystery, and launch finale differ from this three-level build spec and reveal schedule; documenting the brainstorm does not silently replace those implementation contracts. README.md and lore.md describe that brainstorm where labeled. Resolve the campaign choice explicitly before implementing conflicting features. Keep the existing local lore hub and its data intact.
