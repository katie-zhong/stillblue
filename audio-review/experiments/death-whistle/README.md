# Death-whistle-inspired creature audition

This is a separate experiment. The active pack, voices, creature clips, main listening page, and existing review notes are untouched. No revert is necessary unless one of these variants is later adopted.

Open LISTEN.html, or play START_HERE_comparison.wav. Order: current (comparison-level adjustment only), A (subtle airy whistle), B (stronger screaming whistle), C (hollow spectral shriek). All use the same underlying wounded cry and matched RMS levels with common peak-safe scaling. Perceived loudness can still differ with spectral balance.

Source body: ../../creatures/creature_wounded_cry.wav; recorded-source provenance is in ../../creature-sources/CREDITS.md. Added material is original seeded noise excitation, moving resonant bands, a small unstable tonal layer, envelope following, and short reflections. This is an inspired sound design, not a reconstruction or recording of an Aztec instrument. No external calls or downloads were used in this experiment.

Regenerate with `python audio-review/tools/death_whistle_experiment.py` (NumPy and SciPy). Only files within this experiment directory are replaced. SHA256 checks confirm active WAV assets were untouched. WAV decoding, non-silence, peak limits, and comparative RMS levels were checked; subjective approval is pending.
