# Stillblue

Local, editable lore hub for an ocean exploration and rocket restoration game. Open **index.html** in a browser. Everything is included in that file and works offline. No published website, external services, fonts, analytics, CDN, or deployment workflow.

## Edit and rework

Turn on **Edit lore**, then click any article title, subtitle, or section text and type. Edits save in this browser’s local storage when available. **All lore data** edits every lore field, including categories, sections, and spoiler flags. Search and navigation use your edited content.

**Export lore** downloads the current draft as JSON. Use **Import lore** to restore or share it. Browser edits do not rewrite the HTML file or commit to GitHub; export them to preserve a version. The original default is in lore-defaults.json, which can also be imported to reset the draft. Keep the eight page IDs when editing the JSON.

## Open locally

Double-click index.html. For a consistent local-storage origin, run `python -m http.server 8765 --bind 127.0.0.1` in this folder and visit http://127.0.0.1:8765. This binds only to your own computer. Stop with Ctrl+C.

## Included

Eight short editable lore entries, full-text search, hidden spoilers, a local restoration checklist, and a lens-alignment puzzle. The rocket is the only safe hub. Ocean expeditions supply artifacts that become repair puzzles; monsters and ruins reveal the world. All fiction is provisional.

## Styling

Self-contained custom ocean CSS and a small local Tailwind-style utility subset. No Tailwind CDN runtime or compiler is required to open the hub. This iteration favors an immediate offline file over adding a build toolchain. Colors span seafoam, teal, cerulean, and deep azure. Layout reference: [Dashboard Sidebar by arunjdass](https://21st.dev/@arunjdass/components/dashboard-sidebar), adapted to plain HTML from the existing field guide layout.
