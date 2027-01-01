# Changelog

## Unreleased

- BzlBlender, an optional Fabric mod with a build view: grab a selection of up to 10,000,000 blocks, see the result as a ghost, and place it. It moves, turns, mirrors, copies and repeats builds, and previews brushes and the clipboard. [Install and controls](docs/install/BzlBlender.md).
- Large edits made through the mod are spread over ticks, keep chest and sign contents, and give them back on undo.
- A long undo or redo now finishes when its player leaves or the server stops. It used to stop halfway.

## 0.3.0-alpha.1

- Preview roads and material refits, apply a plan explicitly and undo it in one step.
- Turn a build into construction phases with item counts and a private outline projected onto another plot.
- Trace a potential water leak, compare ground routes for four body types, and preview sculk reception with wool.
- Use `/bayzyl help find <words>`, descriptive aliases and the correct wand directions. [Examples and install packages](docs/releases/0.3.0-alpha.1.md).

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
