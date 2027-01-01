# Bayzyl

> Just stuff I thought would be useful for the things I want to do. If you think they will be useful for you too feel free to use them as well, just PLEASE dont try and sell it, helpful code should be for everyone. If you use this as a part of another free program credit would be nice smile :).

**An in-game building toolkit for Minecraft Java Edition.**

Selections, brushes, shapes, shared kits, and builder profiles — with a command surface that aims to be approachable for newer builders while staying useful for those already comfortable in WorldEdit or FAWE.

![Bayzyl building a plaza, dome, pyramid, tower, formula ring, and forest one command at a time](docs/images/bayzyl-timelapse.gif)

*Every frame above is one real Bayzyl command on a clean Paper 1.21.4 server with no WorldEdit installed. Renders use vanilla textures.*

## Minecraft 26.3 downloads

| Paper | Spigot and CraftBukkit | Fabric and Essential-hosted Fabric worlds |
| --- | --- | --- |
| [Download Paper ZIP](https://github.com/sagedeutschle/Bayzyl/releases/download/v0.3.0-alpha.1/Bayzyl-0.3.0-alpha.1-MC26.3-Paper.zip) | [Download Bukkit ZIP](https://github.com/sagedeutschle/Bayzyl/releases/download/v0.3.0-alpha.1/Bayzyl-0.3.0-alpha.1-MC26.3-Bukkit.zip) | [Download Fabric ZIP](https://github.com/sagedeutschle/Bayzyl/releases/download/v0.3.0-alpha.1/Bayzyl-0.3.0-alpha.1-MC26.3-Fabric.zip) |

All three ZIPs include Road Planner, Refit, Build Phases, Leak Test, Walk Test, Vibration Map and Redstone Audit. Paper and Bukkit include the full plugin command set. For an Essential-hosted Fabric world, install the Fabric edition on the host. [Release notes and checksums](https://github.com/sagedeutschle/Bayzyl/releases/tag/v0.3.0-alpha.1).

---

## Overview

Bayzyl is a full editing workflow for Paper servers — selections, shapes, brushes, clipboards, history, shared kits, and builder profiles — packaged as a consistent, builder-friendly command set.

Bayzyl is designed to play nicely with [WorldEdit](https://enginehub.org/worldedit/) and [FastAsyncWorldEdit](https://www.spigotmc.org/resources/fastasyncworldedit.13932/) — both are great tools and Bayzyl is happy sitting alongside them. Bayzyl auto-detects WorldEdit-compatible plugins for supported shape operations while keeping its native edit, history, selection, brush, and clipboard behavior available without external dependencies.

**What Bayzyl focuses on**

- **Consistent command syntax** — every option uses `option:value` form, and tab-completion is aware of selections, masks, distributions, and player context. `/bzlhelp` indexes everything.
- **Forgiving by default** — confirmations on large operations, per-player undo history that persists across restarts, and `/oops` to undo with a broadcast so your teammates know.
- **Built for teams** — shared builder kits with themes, icons, aliases, and notes; named profiles for full loadout switching; server-side selection bookmarks.
- **Quality of life** — auto-unstick, ghost-hand mode, ruler, surface/ascend/descend teleports, snap-to-cardinal alignment, RAM alerts, and a tab info panel.

---

## Paper and Bukkit commands

### Selection & navigation
`/wand` `/selcorners` `/selswap` `/selsave` `/selload` `/selcenter` `/expand` `/contract` `/whereami` `/ruler` `/measure` `/surface` `/ascend` `/descend` `/align` `/ceil` `/centerme` `/thru` `/unstick`

### Edit operations
`/set` `/replace` `/copy` `/cut` `/paste` `/move` `/stack` `/rotate` `/flip` `/walls` `/overlay` `/smooth` `/naturalize` `/cleanup`

### Shapes
`/sphere` `/hsphere` `/dome` `/hdome` `/bowl` `/hbowl` `/cyl` `/hcyl` `/pyramid` `/hpyramid` `/generate` (formula-driven)

### Brushes
Bind reusable brushes to any held item with `/brush sphere|hsphere|cyl|hcyl|pyramid|hpyramid|clipboard|paint|naturalize|smooth|raise|lower|flatten|erase|surface|noise|spatter|blend|vegetation|decay` and more. Live-tweak them with `/mask` `/material` `/size` `/density` without rebinding.

### Detail brushes
Preset paint brushes for fire, clouds, lightning, vines, roots, and bark — each with its own purpose-built parameters (heat, flicker, height, branches, etc.) and a curated palette. `/detailbrush tool flame` to bind, `/detailbrush set heat 0.9` to tweak, `/detailbrush save mybrush` to persist a variant. Quick-load with overrides: `/db thunderbolt red`, `/db jungle-vine jungle`. See [`docs/DETAIL_BRUSHES.md`](docs/DETAIL_BRUSHES.md) for the system design.

### Generation
`/forestgen` `/pumpkins` `/generatebiome` `/biomeinfo`

### BzlBlender, an optional mod for your own game
Take hold of a whole build, see it move as a ghost, and drop it where it belongs. Drag arrows or use Blender-style keys to move, turn, mirror and repeat a selection of up to 10,000,000 blocks. It also previews brushes and the clipboard in the world. The server makes the edit, so permissions and `/undo` still apply, and players without the mod notice nothing. It is new and not in the downloads above yet. [Install and controls](docs/install/BzlBlender.md).

### Builder profiles & shared kits
Save a complete loadout (toolbar, runtime toggles, preferences) as a profile. Share themed kits across the server with `/kit menu`, `/kitmake`, `/kitupdate`. Kits support themes, icons, aliases, and inline notes.

### History
`/undo` `/redo` `/oops` (broadcast undo) — persistent across server restarts, per-player.

### Recovery and audit
`/resume` retries an interrupted copy using its saved selection. Saved clipboards have a 250,000-block recovery cap. `/redstoneaudit` inspects a loaded selection without changing blocks; `show`, `page`, and `clear` manage its findings and temporary private markers.

### Server-side QoL
RAM alerts with configurable thresholds, a tab info panel, decoy player count for events, runtime admin/builder toggles.

## Screenshots

| | |
|---|---|
| ![Glass dome and quartz pillars on a stone plaza](docs/images/showcase-plaza-dome.webp) | ![Copper torus generated from a formula, surrounded by a generated forest](docs/images/showcase-formula-ring.webp) |
| `/hsphere glass 9`, `/cyl quartz_pillar 1 9`, `/walls 70%stone_bricks,30%mossy_stone_bricks` | `/generate copper_block (sqrt(x*x+y*y)-0.62)*(sqrt(x*x+y*y)-0.62)+z*z<0.05`, `/forestgen 16 oak 5` |
| ![Stone brick tower with a dark oak roof](docs/images/showcase-tower.webp) | ![Inside the glass dome looking out](docs/images/showcase-inside-dome.webp) |
| `/hcyl 75%stone_bricks,25%cracked_stone_bricks 6 18`, `/hpyramid dark_oak_planks 7` | Weighted block mixes (`60%polished_andesite,25%andesite,15%stone_bricks`) on the floor |

In game, `/bzlhelp` pages every command, and the tab panel shows live server memory, a clipboard preview, selection stats, and recent commands:

| | |
|---|---|
| ![Bayzyl help page 1 in Minecraft chat](docs/images/ingame-help-page-01.webp) | ![Bayzyl tab panel with RAM usage, clipboard preview, selection, and command history](docs/images/ingame-tab-panel.webp) |

---

## Install

Choose the package for your Minecraft Java 26.3 server or host instance. Use Java 25. Stop the host, back up your world and Bayzyl data, extract the ZIP and follow its `INSTALL.md`.

- [Paper installation](docs/install/Paper.md)
- [Spigot and CraftBukkit installation](docs/install/Bukkit.md)
- [Fabric and Essential installation](docs/install/Fabric.md)
- [BzlBlender, the optional mod for builders on a Paper or Bukkit server](docs/install/BzlBlender.md)

For Paper 1.21.11 running Java 21, download the [previous release](https://github.com/sagedeutschle/Bayzyl/releases/tag/v0.2.0-alpha.2).

---

## Quick start

In the 0.3.0-alpha.1 build, mark opposite corners with `/bayzyl corner1` and `/bayzyl corner2`. Type `/bayzyl measure` to check the area, `/bayzyl set poplar_planks` to fill it and `/bayzyl undo` to reverse the edit. Type `/bayzyl help find water` to search for a command.

Road Planner and Refit preview changes before you apply them. Build Phases lists the supports and items needed to reproduce a build. Leak Test, Walk Test and Vibration Map trace potential water flow, ground routes and sculk signals. [Builder guide](docs/builder-guide.md) · [Full plugin command index](docs/plugin-commands.md).

Paper and Bukkit accept weighted distributions for edits and masks for brushes.

```
/set 60%stone,30%cobblestone,10%mossy_cobblestone
/brush paint 5 oak_leaves density:0.3 mask:grass_block
```

---

## Build from source

```bash
git clone https://github.com/sagedeutschle/Bayzyl.git
cd Bayzyl
./gradlew build
```

Use Java 25. The Paper JAR lands in `build/libs/` and the Bukkit JAR in `platforms/bukkit/build/libs/`. Build the Fabric edition with `(cd platforms/fabric && ./gradlew build)`. Build the BzlBlender mod with `(cd platforms/blender && ./gradlew build)`. To package the three builds with their install guides, run `python3 scripts/package-release.py build/release`.

Design notes for individual systems live in [`docs/`](docs/): [detail brushes](docs/DETAIL_BRUSHES.md), [parametric noise brushes](docs/PARAMETRIC_NOISE_BRUSHES.md), and [WorldEdit parity](docs/TOOL_WORLDEDIT_PARITY.md). A Python [terrain schematic generator](terrain_schematic_generator/) is included as an experimental tool.

---

## Roadmap

Planned v2 work, highlights:

- **BzlBlender** — free angles, scaling, and support for worlds hosted with the Fabric edition
- **Vanilla generator tools** — Bayzyl-style wrappers around `/place feature`, bounded chunk regen, parametric noise brushes
- **Server maintenance pillar** — tick profiling, build impact reports, optimization suggestions
- Further platform work: Folia, Forge and broader Fabric command coverage

---

## Contributing

Bayzyl is in active solo development. Issues and pull requests are welcome — please open an issue first for anything non-trivial so we can sync on direction before code is written.

## License

Bayzyl is released under the [MIT License](LICENSE). Use it on personal or commercial servers, fork it, redistribute it — just keep the copyright notice.

---

*Built by [@sagedeutschle](https://github.com/sagedeutschle).*
