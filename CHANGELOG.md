# Changelog

## 0.2.0-alpha.3

- Target Minecraft Java 26.3 and Java 25. Paper, Spigot/CraftBukkit and Fabric now have individual install ZIPs.
- Use the current block catalog in editing, masks, palettes and brush inputs. Complete namespaced and weighted materials, grow all three poplar varieties, and clean up red shrubs and shelf mushrooms.
- Inspect wiring with `/redstoneaudit`, repair an eligible backwards repeater with `fix <n>`, and get indicator or latency suggestions with `suggest`. Repeater repairs support undo and redo.

## 0.2.0-alpha.2 — 2026-10-04

Builder reliability pre-release. [Full update notes](docs/releases/0.2.0-alpha.2.md).

- Added atomic recovery snapshots, durable clipboards, interrupted-copy resume, and read-only Redstone Audit.
- Added checked work limits, permission/command descriptor parity, release metadata, and reproducible-build CI.
- Fixed invalid-mask widening, native edit bounds, formula validation, unsafe navigation, and selection overflow.
- Preserved partial cut/paste undo on cancellation, quit, and shutdown; prevented overlapping commands/tools for a busy player.
- Corrected clipboard rotations/mirrors, painting anchors, old detail brush codes, saved-name validation, shared kit overwrite, and autocomplete.
- Documented alpha limitations and separated runtime verification from older screenshots.

## 0.2.0-alpha.1

Previous published 0.2 alpha. See its [GitHub release](https://github.com/sagedeutschle/Bayzyl/releases/tag/v0.2.0-alpha.1) for the original notes.
