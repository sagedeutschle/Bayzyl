# BzlBlender for Minecraft 26.3

BzlBlender is an optional Fabric mod for people who build on a Paper, Spigot or CraftBukkit server running Bayzyl. It adds a build view where you take hold of a build, see it move as a ghost, and put it down. The server makes the real edit, so your permissions, limits and `/undo` work as they always do. Players without the mod notice nothing.

![A stone house held by its red arrow. The original is tinted red, and its see-through copy stands ten blocks to the left.](../images/bzlblender-build-view.jpg)

## Install

**On your computer:** use a Minecraft Java Edition 26.3 profile with Fabric Loader 0.20.1 or newer. Put the BzlBlender JAR and [Fabric API 0.167.0+26.3](https://modrinth.com/mod/fabric-api/versions?g=26.3) in that profile's `mods/` folder.

**On the server:** use a Bayzyl JAR that knows the mod. The 0.3.0-alpha.1 download does not, so build it from this repository until the next release. There is nothing to set up.

When you join, a line above the hotbar says that Bayzyl is connected. If it does not appear, press **B** and the game tells you why.

## Move your first build

1. Press **B**. A mouse cursor appears. Hold the right mouse button whenever you want to look around and fly.
2. Drag from one corner of your build to the opposite one. Pull the small cubes on the sides of the box until it fits.
3. Drag a colored arrow. A see-through copy of the build follows the mouse, and the bottom of the screen shows how far it has gone.
4. Press **Enter** to place it. **Ctrl+Z** puts everything back, including what was in the chests.

To move an exact distance, press **X**, type `40` and press **Enter**.

## Controls

On a Mac, use **Cmd** where this table says Ctrl.

| To do this | Use this |
| --- | --- |
| Open or close the build view | **B** (change it under Controls) |
| Look and fly | Hold the right mouse button |
| Select | Drag from block to block. **Shift**-drag stretches the selection |
| Resize the selection | Pull a cube on one of its sides |
| Move along one axis | Drag an arrow, or press **X**, **Y** or **Z** |
| Move along two axes | Drag a colored square between two arrows |
| Move with the mouse | **G**, then click to let go |
| Move an exact distance | Type a number. **-** turns it around |
| Move block by block | Arrow keys, **Page Up**, **Page Down** or the scroll wheel |
| Turn | **R** or drag the ring. **Shift+R** turns the other way |
| Mirror | **F**, along the locked axis or the one you face |
| Copy instead of move | **D** |
| Repeat the copy in a row | **A** adds one, **Shift+A** takes one away |
| Place, cancel | **Enter**, **Esc** |
| Copy, cut, paste | **Ctrl+C**, **Ctrl+X**, **Ctrl+V** |
| Undo, redo | **Ctrl+Z**, **Ctrl+Y** |
| Remove every block in the selection | **Delete** |
| Hide or show the panels | **Tab** |

The panel on the left has buttons for most of these, and for filling the selection, adding walls, smoothing it and clearing it out. Two switches there decide what comes along:

- **Bring air along:** the air inside your build replaces what stands at the destination. Turn it off to keep what is there.
- **Bring entities:** paintings, item frames, armor stands, boats, minecarts and loose items move with the build. Mobs stay where they are, even if they sit in a boat that moves. The ghost shows none of these.

The panel on the right has three tabs:

- **Blocks** searches the block list. The block you pick is the one that Fill, Walls and brushes use. **What is it made of?** lists the six most common blocks in your selection. Click one to pick it, or right-click it to replace it with the block you picked before.
- **Brushes** turns the item in your hand into a brush with the size and block you choose, and loads brushes saved on the server.
- **Kits** loads the building kits and profiles saved on the server.

## Outside the build view

- Your selection is drawn as a clean box instead of particles.
- A shape brush shows which blocks it will change. A mix of blocks is shown as its most common one. With a mask the shape is fainter, because only some of it will change. Other brushes, and shapes made of air, show how far they reach. Detail and structure brushes show nothing.
- The clipboard brush shows the clipboard where a click would paste it.
- Brushes on the hotbar are marked with their kind and size.

## Limits

| | |
| --- | --- |
| Largest move, copy or paste | 10,000,000 blocks. Above 200,000 it asks you to press **Enter** twice |
| Largest ghost | 4,000,000 blocks, or 2,000,000 for a clipboard, and 400,000 visible faces. Beyond that you see part of the build or its outline, and the screen says so |
| Fill, Walls, Smooth, Clear and Replace | 1,000,000 blocks, because these buttons run the ordinary commands |
| Copies in a row | 64 |
| Turns | Quarter turns only |

A long edit is spread over many ticks, so the server keeps running. **Esc** stops it halfway and puts everything back. If you leave once it has started to change blocks, it finishes without you, and so does a long undo.

If somebody has put something into a chest since you moved it, undo drops it on the ground. The exception is a loot chest that was still unopened when you moved it: it comes back unopened, and what is in it by then is gone.

Undo lasts for 20 minutes. If you leave and come back, your last ten edits can still be undone, but only back to the first one that changed more than 1,000 blocks or touched a chest, a sign or another block with contents.

If you have a global mask on (`/gmask`), a move either happens in full or not at all. Copies and pastes leave out what the mask protects and tell you how much that was.

It has not been tested together with Sodium, Iris or shader packs yet.

## Build it yourself

Java 25 is all you need. `(cd platforms/blender && ./gradlew build)` puts the JAR in `platforms/blender/build/libs/`.

`platforms/blender/scripts/live-test.py` plays through the build view against a private Paper server and saves screenshots. Run it with `--help` for its options.
