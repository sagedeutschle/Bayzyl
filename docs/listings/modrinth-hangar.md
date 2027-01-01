<!--
Listing text for Modrinth and Hangar (both take Markdown). Paste everything below the line "PASTE FROM HERE".
Describes 0.3.0-alpha.1 exactly as released on 2026-11-29. Update the version facts when a new build ships.
Rules below were read on 2026-12-30 from each site's own pages unless marked otherwise.

MODRINTH
  Title:     Bayzyl                      (rule 5.2: the name only)
  Summary:   Builder tools that plan a survival rebuild in phases, preview roads and material swaps before you apply them, trace water leaks and sculk signals, and audit redstone. Alpha for Minecraft 26.3.
             (rule 5.3: no formatting, does not repeat the title)
  Files:     upload the bare jars, not the release ZIPs. Two versions of 0.3.0-alpha.1:
               bayzyl-0.3.0-alpha.1.jar          loader: Paper
               bayzyl-bukkit-0.3.0-alpha.1.jar   loaders: Spigot, Bukkit
  Channel:   Alpha        Game version: 26.3 only        License: MIT
  Links:     source https://github.com/sagedeutschle/Bayzyl   issues https://github.com/sagedeutschle/Bayzyl/issues
  Fabric:    leave out of this project for now. Rule 5.8 wants files with different functionality in separate
             projects, and the Fabric edition has a smaller command set. (My reading of the rule.)
  Review:    projects wait in a review queue. Modrinth's goal is two days; its help page warns of four weeks or more.

  AI RULES (section 6, last modified 2026-08-13). The owner decides these, not the drafter:
    6.1  The "Contains AI-generated content" disclosure is required when a substantial portion of the code is AI
         output, or when the page text relies on generative AI. This description was drafted by Claude, and 36 of
         the 42 commits to the plugin source in this clone carry a Claude co-author line.
    6.2.1 No AI-made images in the gallery, icon or description. Use in-game captures only.
    6.2.2 A project may not be published publicly if its contents are primarily or entirely AI output.

HANGAR (Paper only: its platforms are Paper, Velocity and Waterfall)
  Name:      Bayzyl                      (no platform, version or tagline in the name)
  Summary:   Plan survival builds, preview roads and refits, trace leaks and sculk signals, audit redstone. Alpha for 26.3.
             (110 characters. Hangar's source code sets a 120 limit; the live limit was not confirmed.)
  File:      upload bayzyl-0.3.0-alpha.1.jar directly. The file must load from the plugins folder, so not the ZIP.
  Channel:   an Alpha channel, not Release        Platform version: Paper 26.3
  Category:  the most fitting one the form offers; Miscellaneous if none fits.
  Review:    no queue found. The project appears to go public with its first version.
  AI rules:  none found on the guidelines page (updated 2025-12-30).

BOTH
  Icon:      none in the repo yet. Needs a square image that is not AI-made.
  Gallery images (docs/images/ at the release tag): showcase-plaza-dome.webp, showcase-formula-ring.webp,
             showcase-tower.webp, showcase-inside-dome.webp, ingame-help-page-01.webp, ingame-tab-panel.webp,
             bayzyl-timelapse.gif
-->

PASTE FROM HERE
---

**Builder tools for Minecraft Java servers.** Select a build and ask Bayzyl about it: what order to rebuild it in survival, where the water goes if you pull that plug, why the villager can't reach the workstation. It also has a full set of selection, shape, brush and clipboard commands, so you can do the editing in the same place.

> **Alpha.** 0.3.0-alpha.1 runs on Minecraft Java **26.3** with **Java 25**. It does not load on other versions yet. Back up your world before you edit it.

![A glass dome and quartz pillars on a stone plaza, built with Bayzyl commands](https://raw.githubusercontent.com/sagedeutschle/Bayzyl/v0.3.0-alpha.1/docs/images/showcase-plaza-dome.webp)

## Check a build before you change it

| Tool | Try | What you get |
| --- | --- | --- |
| **Build Phases** | `/buildphases list` | A creative build split into survival construction stages, with a materials list per stage and a private ghost outline you can project onto another plot. |
| **Road Planner** | `/roadplanner preview width:5 slope:4` | A route between two points, direct or with switchbacks, showing the cuts, fill and retaining walls before anything is placed. |
| **Refit** | `/refit preview oak poplar` | A material swap that keeps each stair's facing and shape, and lists the pieces it could not convert. |
| **Leak Test** | `/leaktest` | Look at a plug and see where water could spread if you removed it. |
| **Walk Test** | `/walktest villager` | A ground route for a villager, baby villager, player or iron golem, or the first thing in the way. |
| **Vibration Map** | `/vibrationmap step` | Which sculk sensors hear a sample event, and what wool in the path would change. |
| **Redstone Audit** | `/redstoneaudit` | Findings for a selected circuit. `show <n>` explains one, `fix <n>` repairs an eligible backwards repeater. |

Road Planner and Refit only preview. Nothing changes until you run `apply`, and `/undo` reverses it in one step. The other tools leave the build as it is.

## Edit

- **Selections and movement:** `/wand`, `/corner1`, `/corner2`, `/expand`, `/contract`, `/measure`, `/ruler`, `/surface`, `/ascend`, `/descend`, `/thru`
- **Edits:** `/set`, `/replace`, `/copy`, `/cut`, `/paste`, `/move`, `/stack`, `/rotate`, `/flip`, `/walls`, `/overlay`, `/smooth`, `/naturalize`, `/cleanup`
- **Shapes:** spheres, domes, bowls, cylinders and pyramids, solid or hollow, plus `/generate` for shapes from a formula
- **Brushes:** bind one to any held item with `/brush`, then adjust it with `/mask`, `/material`, `/size` and `/density`
- **Weighted mixes:** `/set 60%stone,30%cobblestone,10%mossy_cobblestone`
- **Undo that survives a restart**, per player, and `/oops` to undo and tell your team
- **Shared kits and builder profiles** for a build team's items and settings

Every option is written `name:value`, Tab completes it, and `/bayzyl help find water` searches all 116 commands by what you want to do.

WorldEdit is optional. Bayzyl has its own selection, editing, shape and history commands. Loading and saving schematic files needs WorldEdit.

![A stone brick tower with a dark oak roof](https://raw.githubusercontent.com/sagedeutschle/Bayzyl/v0.3.0-alpha.1/docs/images/showcase-tower.webp)

*Screenshots show vanilla blocks placed with Bayzyl commands on an earlier build.*

## Install

1. Use Paper, Spigot or CraftBukkit for Minecraft Java 26.3, running on Java 25.
2. Stop the server. Back up your worlds and `plugins/Bayzyl/`.
3. Put the jar for your server in `plugins/`. Paper has its own jar, and Spigot and CraftBukkit share one. Use the one that matches your server.
4. Start the server and check that the log reports 0.3.0-alpha.1.

## First five minutes

1. Stand at one corner of a small area and type `/bayzyl corner1`. Walk to the opposite corner and type `/bayzyl corner2`.
2. `/bayzyl measure` shows the size. `/bayzyl set poplar_planks` fills it. `/bayzyl undo` puts it back.
3. Select something you have already built and run `/buildphases list`.

## Permissions

| Permission | Default | Allows |
| --- | --- | --- |
| `bayzyl.use` | everyone | Commands and tools that do not change the world |
| `bayzyl.edit` | op | World edits and editing tools |
| `bayzyl.generate` | op | Procedural generation commands and brushes |
| `bayzyl.genstructure` | op | Placing and rerolling vanilla structures |
| `bayzyl.kit.create` | op | Creating and updating shared kits |
| `bayzyl.kit.delete` | op | Deleting shared kits |
| `bayzyl.eraser.unlimited` | op | Removing the eraser radius limit |
| `bayzyl.toggle`, `bayzyl.runtime`, `bayzyl.wetoggle` | op | Runtime settings and the WorldEdit integration switch |
| `bayzyl.adminmode`, `bayzyl.jail` | op | Admin mode and its player controls |
| `bayzyl.admin` | op | Everything |

## Links

- [Builder guide](https://github.com/sagedeutschle/Bayzyl/blob/v0.3.0-alpha.1/docs/builder-guide.md)
- [All 116 commands](https://github.com/sagedeutschle/Bayzyl/blob/v0.3.0-alpha.1/docs/plugin-commands.md)
- [Release notes and checksums](https://github.com/sagedeutschle/Bayzyl/releases/tag/v0.3.0-alpha.1)
- [Source code](https://github.com/sagedeutschle/Bayzyl) (MIT)
- [Report a problem](https://github.com/sagedeutschle/Bayzyl/issues)

If a result surprises you, the smallest layout that reproduces it is the most useful thing you can send.
