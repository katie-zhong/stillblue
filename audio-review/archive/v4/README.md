# Stillblue audio review v4: recorded cries and howls

Open LISTEN.html. Start with the creature section or demo/creature_cries_showcase.wav. All eight creature voices now use edited recorded wolf vocalizations instead of low-frequency oscillator synthesis. The aim is eerie, wavering cries, howls and shrieks, with breath and irregular vocal movement. No added periodic engine-like modulation is used.

The natural assistant radio from v3 and all ambience, effects, interface cues and music are unchanged (byte comparison verified). The montage uses the new creature sounds. There are 56 active clips. The previous complete pack is in archive/v3; earlier archives remain intact. New review notes have their own v4 browser key.

Sources, public-domain status, original downloads and processing are documented in creature-sources/CREDITS.md. Legacy creature filenames remain stable, but the listening page displays names reflecting the new sounds. Do not infer the type of sound from an old filename containing growl or roar.

Regenerate with `python audio-review/tools/revise_creatures_v4.py` (NumPy, SciPy, ffmpeg required; downloaded source must be present). Existing archives are not overwritten. Regeneration replaces current creature WAVs, two demo mixes, manifest, validation report, listening page and this README.

All files pass decoding, non-silence and clipping checks; loops pass seam checks. These are technical checks, not subjective listening approval. Original source recording quality and room/background texture remain audible in the processed effects. Review them in context before integration. No game integration, commit, or push was performed.

Voice provenance and regeneration instructions remain in archive/v3/README.md.
