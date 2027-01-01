package com.bayzyl.blender.gametest;

import com.bayzyl.blender.client.BzlBlender;
import com.bayzyl.blender.client.edit.ArrowHandles;
import com.bayzyl.blender.client.edit.Axis;
import com.bayzyl.blender.client.edit.Handle;
import com.bayzyl.blender.client.edit.SideHandles;
import com.bayzyl.blender.client.edit.Vec;
import com.bayzyl.blender.client.link.ServerSession;
import com.bayzyl.blender.client.render.GhostBlocks;
import com.bayzyl.blender.client.render.GhostMesh;
import com.bayzyl.blender.client.view.BuildView;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Face;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.shape.ShapeOffsets;
import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.DisconnectedScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.StairBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;

import static com.bayzyl.blender.gametest.Player.check;

/**
 * Plays through the build view against a real server with the Bayzyl plugin, whose address is passed in as
 * {@code bzlblender.server}. Everything is done with the mouse and keyboard, and checked by looking at the world.
 */
public final class LiveTest implements FabricClientGameTest {
    /** The keep stands on a flat world, whose surface is at -61. */
    private static final Box KEEP = new Box(10, -60, 10, 16, -53, 18);
    private static final int CHEST_X = 12;
    private static final int CHEST_Y = -59;
    private static final int CHEST_Z = 12;

    private Player player;

    @Override
    public void runTest(ClientGameTestContext context) {
        player = new Player(context);
        String address = System.getProperty("bzlblender.server", "");
        if (address.isEmpty() || !Boolean.getBoolean("bzlblender.quick")) {
            staysQuietWithoutThePlugin(context);
        }
        if (address.isEmpty()) {
            return;
        }
        join(address);
        ghostsShowOnlyWhatCanBeSeen();
        buildKeep();
        selectByDragging();
        lookAndFly();
        moveByArrow();
        moveByNumberAndUndo();
        resizeBySide();
        moveATiedBoat();
        copyInALine();
        turnAndFlip();
        pasteOnTheGround();
        pasteWithNothingUnderTheCursor();
        refusesAnOutdatedSelection();
        noticesWhenTheGhostIsOutdated();
        browsePanels();
        previewBrushes();
        brushesDoWhatTheyShow();
        moveSomethingLarge();
        stopHalfway();
        leaveDuringAnUndo(address);
        comeBack(address);
        losePermission();
        player.run(mc -> mc.disconnectWithProgressScreen());
        player.waitFor("the way out", mc -> mc.level == null);
        context.setScreen(TitleScreen::new);
    }

    private void staysQuietWithoutThePlugin(ClientGameTestContext context) {
        try (TestSingleplayerContext ignored = context.worldBuilder().create()) {
            player.pause(20);
            player.key(InputConstants.KEY_B);
            check(player.ask(mc -> mc.gui.screen() == null), "The build view opened on a server without Bayzyl");
            check(player.ask(mc -> player.editor().session().status()) == ServerSession.Status.ABSENT, "It believed Bayzyl was there");
            check(player.ask(mc -> player.editor().message()).contains("does not run a Bayzyl"), "It did not say why");
            player.picture("without-the-plugin");
        }
    }

    private void join(String address) {
        connect(address);
        player.command("minecraft:gamerule advance_time false");
        player.command("minecraft:gamerule advance_weather false");
        player.command("minecraft:weather clear");
        // Mobs wander through the pictures, and what they drop when they die would look like a leak.
        player.command("minecraft:gamerule spawn_mobs false");
        player.command("minecraft:kill @e[type=!player]");
        player.command("minecraft:time set 5000");
        player.command("minecraft:gamemode creative");
    }

    private void connect(String address) {
        player.run(mc -> mc.options.renderDistance().set(7));
        // The first player to join makes a cold server load a great deal, which can take a busy computer past the time limit.
        for (int attempt = 1; player.ask(mc -> mc.player == null); attempt++) {
            check(attempt <= 4, "The server kept dropping the connection");
            player.run(mc -> ConnectScreen.startConnecting(new TitleScreen(), mc, ServerAddress.parseString(address),
                    new ServerData("Live test", address, ServerData.Type.OTHER), false, null));
            player.waitFor("the world", mc -> mc.player != null || mc.gui.screen() instanceof DisconnectedScreen);
        }
        player.waitFor("the world to show", mc -> mc.level != null && mc.gui.screen() == null);
        player.waitFor("Bayzyl to answer", mc -> player.editor().session().status() == ServerSession.Status.READY);
        check(player.ask(mc -> player.editor().session().mayEdit()), "The test player must be an operator");
    }

    private void ghostsShowOnlyWhatCanBeSeen() {
        player.stand(0, -50, 0, 0, 30);
        player.command("minecraft:fill 2 -60 2 5 -57 5 stone");
        player.waitFor("the cube", mc -> player.block(5, -57, 5).is(Blocks.STONE));
        int cube = facesOf(player.ask(mc -> GhostBlocks.capture(mc.level, new Box(2, -60, 2, 5, -57, 5))), false);
        check(cube == 6 * 4 * 4, "A solid cube of 4 blocks should show 96 faces and shows " + cube);
        player.command("minecraft:fill 2 -60 2 5 -57 5 air");

        int side = 52;
        int[] checkerboard = new int[side * side * side];
        for (int cell = 0; cell < checkerboard.length; cell++) {
            checkerboard[cell] = (cell % side + cell / side % side + cell / side / side) % 2;
        }
        BlockVolume scattered = new BlockVolume(side, side, side, List.of("minecraft:air", "minecraft:stone"), checkerboard);
        int shown = facesOf(() -> GhostBlocks.of(scattered), true);
        check(shown >= GhostMesh.MAX_FACES && shown < GhostMesh.MAX_FACES + 6 * side, "A ghost with too many faces showed " + shown);
    }

    private int facesOf(Supplier<GhostBlocks> blocks, boolean cutShort) {
        Box size = blocks.get().size();
        CompletableFuture<GhostMesh.Built> building =
                player.ask(mc -> GhostMesh.build(blocks, Placement.shift(size, 0, 0, 0), BlockPos.ZERO));
        player.waitFor("a ghost", mc -> building.isDone());
        GhostMesh ghost = player.ask(mc -> building.join().upload());
        check(ghost.cutShort() == cutShort, "The ghost says cut short: " + ghost.cutShort());
        int faces = ghost.faces();
        player.run(mc -> ghost.close());
        return faces;
    }

    private void buildKeep() {
        player.stand(13, -48, -4, 0, 35);
        player.fill(new Box(-10, -60, -10, 90, -45, 60), y -> "air");
        player.fill(HILL, y -> "air");
        player.fill(HILL.shifted(0, 70, 0), y -> "air");
        player.command("minecraft:fill 10 -60 10 16 -56 18 stone_bricks hollow");
        player.command("minecraft:fill 11 -60 11 15 -60 17 oak_planks");
        player.command("minecraft:fill 13 -59 10 13 -58 10 air");
        player.command("minecraft:setblock 13 -59 10 oak_door[facing=south,half=lower,hinge=left]");
        player.command("minecraft:setblock 13 -58 10 oak_door[facing=south,half=upper,hinge=left]");
        player.command("minecraft:fill 10 -58 13 10 -57 15 glass");
        player.command("minecraft:fill 16 -58 13 16 -57 15 glass");
        for (int layer = 0; layer < 3; layer++) {
            player.command(String.format("minecraft:fill %d %d 10 %d %d 18 dark_oak_stairs[facing=east]", 10 + layer, -55 + layer, 10 + layer, -55 + layer));
            player.command(String.format("minecraft:fill %d %d 10 %d %d 18 dark_oak_stairs[facing=west]", 16 - layer, -55 + layer, 16 - layer, -55 + layer));
        }
        player.command("minecraft:fill 13 -53 10 13 -53 18 dark_oak_slab");
        player.command("minecraft:setblock 12 -59 12 chest[facing=south]{Items:[{Slot:0b,id:\"minecraft:diamond\",count:5}]}");
        player.command("minecraft:setblock 14 -59 16 red_bed[facing=south,part=foot]");
        player.command("minecraft:setblock 11 -57 9 wall_torch[facing=north]");
        // Armor stands belong to a build and creatures do not, even when both sit in the same boat.
        player.command("minecraft:summon oak_boat 12.5 -59 14.5 "
                + "{Passengers:[{id:\"minecraft:armor_stand\"},{id:\"minecraft:villager\",NoAI:1b,Invulnerable:1b}]}");
        // The server scatters what is in a minecart like this one as soon as something removes it.
        player.command("minecraft:summon chest_minecart 14.5 -59 12.5 {Items:[{Slot:3b,id:\"minecraft:iron_ingot\",count:7}]}");
        player.command("minecraft:setblock 12 -59 16 campfire[lit=false]");
        player.command("minecraft:setblock 14 -59 14 chest[facing=west]{LootTable:\"minecraft:chests/simple_dungeon\"}");
        // One hangs inside and one outside. Both drop as items if their wall is ever gone.
        player.command("minecraft:summon item_frame 12 -58 17 {Facing:2b,Item:{id:\"minecraft:clock\",count:1}}");
        player.command("minecraft:summon painting 9 -58 12 {facing:1b,variant:\"minecraft:kebab\"}");
        player.waitFor("the keep", mc -> player.block(CHEST_X, CHEST_Y, CHEST_Z).is(Blocks.CHEST)
                && player.block(13, -53, 18).is(Blocks.DARK_OAK_SLAB));
        chestHoldsDiamonds(CHEST_X, CHEST_Y, CHEST_Z);
        // Clearing the last run's leftovers breaks a door or two.
        player.command("minecraft:kill @e[type=item]");
        nothingLiesAround();
        crewIs(1);
        villagerIsAboard();
    }

    /** Every keep has all of its lifeless things once, and there is only ever the one villager. */
    private void crewIs(int keeps) {
        for (String kind : List.of("oak_boat", "armor_stand", "item_frame", "painting", "chest_minecart,nbt={Items:[{count:7}]}")) {
            count(kind, keeps);
        }
        count("villager", 1);
    }

    /** The server looks every five seconds whether frames and paintings still have a wall behind them. */
    private void everythingStillHangs(int keeps) {
        player.rest(6_000);
        nothingLiesAround();
        crewIs(keeps);
    }

    private void count(String kind, int wanted) {
        String answer = "";
        for (int attempt = 0; attempt < 10; attempt++) {
            answer = player.commandAnswer("minecraft:execute if entity @e[type=" + kind + "]", "Test ");
            if (answer.endsWith("Count: " + wanted)) {
                return;
            }
            player.pause(10);
        }
        throw new AssertionError("There should be " + wanted + " of " + kind + ", but the server says: " + answer);
    }

    private void villagerIsAboard() {
        player.commandAnswer("minecraft:execute as @e[type=villager] on vehicle if entity @s[type=oak_boat]", "Count: 1");
    }

    private void chestHoldsDiamonds(int x, int y, int z) {
        player.commandAnswer(String.format("minecraft:data get block %d %d %d Items[0].count", x, y, z), "block data: 5");
    }

    /** The server scatters what is in a container when it is replaced, which would leave a second copy of it here. */
    private void nothingLiesAround() {
        String answer = player.commandAnswer("minecraft:execute if entity @e[type=item]", "Test ");
        check(answer.contains("failed"), "Something fell out of the build: " + answer);
    }

    private void openBuildView() {
        player.key(InputConstants.KEY_B);
        player.waitFor("the build view", mc -> mc.gui.screen() instanceof BuildView);
        player.pause(4);
    }

    private Box selection() {
        return player.ask(mc -> player.editor().session().selectionBox());
    }

    private void selectByDragging() {
        player.stand(13, -44, -6, 0, 42);
        openBuildView();
        player.picture("empty-build-view");
        player.pointAt(10.5, -60.9, 9.4);
        player.press();
        player.pointAt(16.5, -52.6, 18.5);
        player.release();
        player.waitFor("a selection", mc -> player.editor().session().selectionBox() != null);
        Box drawn = selection();
        check(drawn.maxZ() >= 17 && drawn.maxX() >= 15, "Dragging across the keep selected " + drawn);
        // The rest of the test needs an exact box.
        select(KEEP);
        player.picture("selected");
        player.key(InputConstants.KEY_TAB);
        player.picture("panels-hidden");
        player.key(InputConstants.KEY_TAB);
        // From here on, a common screen with the interface at its automatic size.
        player.resizeWindow(1920, 1080);
        check(player.ask(mc -> mc.gui.screen().getFocused() == null), "The search box took the keyboard from the tools");
        player.picture("selected-full-hd");
    }

    /** While the right button is down, the mouse turns the view and the movement keys fly, as in play. */
    private void lookAndFly() {
        float yaw = player.ask(mc -> mc.player.getYRot());
        Vec3 from = player.ask(mc -> mc.player.position());
        player.lookAround(180, 0, InputConstants.KEY_W);
        float turned = player.ask(mc -> mc.player.getYRot()) - yaw;
        check(Math.abs(turned) > 5, "The view turned by only " + turned + " degrees");
        check(player.ask(mc -> mc.player.position()).distanceTo(from) > 2, "W did not fly");
        check(player.ask(mc -> mc.gui.screen() instanceof BuildView && !mc.mouseHandler.isMouseGrabbed()), "The cursor did not come back");
        // Flight glides to a stop, as it does in play.
        player.pause(80);
        Vec3 stopped = player.ask(mc -> mc.player.position());
        player.pause(20);
        check(player.ask(mc -> mc.player.position()).distanceTo(stopped) < 0.05, "It kept flying after the button was released");
        player.stand(13, -44, -6, 0, 42);
    }

    private void select(Box box) {
        player.run(mc -> player.editor().session().select(box.minX(), box.minY(), box.minZ(), box.maxX(), box.maxY(), box.maxZ()));
        player.waitFor("the selection " + box, mc -> box.equals(player.editor().session().selectionBox()));
        player.pause(3);
    }

    private Vec handle(Handle handle, Box box) {
        Vec middle = SideHandles.middle(box);
        return ArrowHandles.spot(handle, middle, player.ask(mc -> BzlBlender.get().view().arrowSize(middle)));
    }

    /** Drags the red arrow ten blocks and sets the keep down there. */
    private void moveByArrow() {
        Vec arrow = handle(Handle.ARROW_X, KEEP);
        player.pointAt(arrow);
        player.press();
        check(player.ask(mc -> player.editor().held() != null), "Pressing on the arrow did not pick the keep up");
        player.pointAt(arrow.plus(new Vec(6, 0, 0)));
        player.pointAt(arrow.plus(new Vec(10, 0, 0)));
        player.waitFor("the ghost", mc -> player.editor().heldGhost() != null);
        player.pause(4);
        player.picture("dragging-the-arrow");
        player.release();
        check(player.ask(mc -> player.editor().held().placement().destination()).equals(KEEP.shifted(10, 0, 0)),
                "Ten blocks of mouse became " + player.ask(mc -> player.editor().held().readout()));
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the move", mc -> player.editor().held() == null);
        player.waitFor("the keep in its new place", mc -> player.block(CHEST_X + 10, CHEST_Y, CHEST_Z).is(Blocks.CHEST));
        check(player.block(10, -60, 10).isAir() && player.block(13, -53, 14).isAir(), "The keep left something behind");
        check(KEEP.shifted(10, 0, 0).equals(selection()), "The selection did not follow the keep");
        chestHoldsDiamonds(CHEST_X + 10, CHEST_Y, CHEST_Z);
        nothingLiesAround();
        crewIs(1);
        player.pause(4);
        player.picture("moved");
        // Undo has no record of what somebody adds by hand. It must neither vanish nor keep the build from coming back:
        // emeralds in the moved chest and in the moved minecart, food on the campfire, a new chest where the old one stood.
        player.command(String.format("minecraft:item replace block %d %d %d container.7 with emerald 3", CHEST_X + 10, CHEST_Y, CHEST_Z));
        player.command("minecraft:item replace entity @e[type=chest_minecart] container.9 with lapis_lazuli 6");
        player.command("minecraft:data merge block 22 -59 16 {Items:[{Slot:0b,id:\"minecraft:porkchop\",count:1}]}");
        player.command(String.format("minecraft:setblock %d %d %d chest{Items:[{Slot:0b,id:\"minecraft:gold_ingot\",count:4}]}",
                CHEST_X, CHEST_Y, CHEST_Z));
        // This opens the other chest. Its loot is no addition, because the unopened chest comes back.
        player.command("minecraft:item replace block 24 -59 14 container.26 with air");
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> player.block(CHEST_X + 10, CHEST_Y, CHEST_Z).isAir() && KEEP.equals(selection()));
        chestHoldsDiamonds(CHEST_X, CHEST_Y, CHEST_Z);
        player.commandAnswer("minecraft:data get block 14 -59 14 LootTable", "simple_dungeon");
        for (String added : List.of("emerald\",count:3", "lapis_lazuli\",count:6", "porkchop\",count:1", "gold_ingot\",count:4")) {
            count("item,nbt={Item:{id:\"minecraft:" + added + "}}", 1);
        }
        count("item", 4);
        player.command("minecraft:kill @e[type=item]");
        crewIs(1);
    }

    /** X, 3, Enter: a move shorter than the keep, so it lands partly on itself. Then the same again right away. */
    private void moveByNumberAndUndo() {
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1 + 2);
        check(player.ask(mc -> player.editor().held().readout()).equals("Move  X +3"), "The readout says "
                + player.ask(mc -> player.editor().held().readout()));
        player.waitFor("the ghost", mc -> player.editor().heldGhost() != null);
        player.pause(4);
        player.picture("typed-distance");
        // This setting draws the world in another way, and the ghost has to survive it.
        player.run(mc -> mc.options.improvedTransparency().set(true));
        player.pause(20);
        player.picture("improved-transparency");
        player.run(mc -> mc.options.improvedTransparency().set(false));
        player.pause(20);
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the move", mc -> player.editor().held() == null && KEEP.shifted(3, 0, 0).equals(selection()));
        player.waitFor("the chest", mc -> player.block(CHEST_X + 3, CHEST_Y, CHEST_Z).is(Blocks.CHEST));
        check(player.block(10, -60, 10).isAir(), "The far edge stayed behind");
        check(player.block(19, -57, 14).is(Blocks.GLASS), "The far window is missing");
        check(player.block(13, -57, 14).is(Blocks.GLASS), "The near window is missing");
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1 + 2, InputConstants.KEY_RETURN);
        player.waitFor("the second move", mc -> player.editor().held() == null);
        player.rush(InputConstants.KEY_X, InputConstants.KEY_1 + 2, InputConstants.KEY_RETURN);
        player.waitFor("the third move", mc -> player.editor().held() == null);
        player.waitFor("the chest nine blocks along", mc -> player.block(CHEST_X + 9, CHEST_Y, CHEST_Z).is(Blocks.CHEST));
        check(KEEP.shifted(9, 0, 0).equals(selection()), "Three quick moves ended at " + selection());
        everythingStillHangs(1);
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the third undo", mc -> KEEP.shifted(6, 0, 0).equals(selection()));
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the second undo", mc -> KEEP.shifted(3, 0, 0).equals(selection()));
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> KEEP.equals(selection()) && player.block(10, -57, 14).is(Blocks.GLASS));
        everythingStillHangs(1);
    }

    private void resizeBySide() {
        Vec cube = SideHandles.spot(KEEP, Face.UP, player.ask(mc -> BzlBlender.get().view().arrowSize(SideHandles.middle(KEEP))));
        player.pointAt(cube);
        player.press();
        player.pointAt(cube.plus(new Vec(0, 3, 0)));
        player.release();
        player.waitFor("the taller selection", mc -> selection().maxY() == KEEP.maxY() + 3);
        check(selection().minY() == KEEP.minY(), "The other side moved too");
        select(KEEP);
    }

    /** The post it was tied to is gone after the move, so its lead comes off. That must leave one lead, not two. */
    private void moveATiedBoat() {
        Box dock = new Box(30, -60, 11, 34, -59, 13);
        player.command("minecraft:setblock 30 -60 12 oak_fence");
        player.command("minecraft:summon birch_boat 33.0 -60 12.5 {leash:[I;30,-60,12]}");
        player.rest(1_000);
        select(dock);
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1 + 5, InputConstants.KEY_RETURN);
        player.waitFor("the dock in its new place", mc -> player.editor().held() == null && player.block(36, -60, 12).is(Blocks.OAK_FENCE));
        player.rest(7_000);
        count("birch_boat", 1);
        count("item,nbt={Item:{id:\"minecraft:lead\",count:1}}", 1);
        count("item", 1);
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> player.block(36, -60, 12).isAir() && dock.equals(selection()));
        count("birch_boat", 1);
        player.command("minecraft:kill @e[type=birch_boat]");
        player.command("minecraft:setblock 30 -60 12 air");
        player.rest(500);
        player.command("minecraft:kill @e[type=item]");
        select(KEEP);
    }

    private void copyInALine() {
        player.stand(40, -30, -14, 0, 48);
        player.typeKeys(InputConstants.KEY_D, InputConstants.KEY_X, InputConstants.KEY_1, InputConstants.KEY_1 + 1, InputConstants.KEY_A,
                InputConstants.KEY_A, InputConstants.KEY_A);
        player.waitFor("the ghost", mc -> player.editor().heldGhost() != null);
        player.pause(4);
        player.picture("four-copies");
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the copies", mc -> player.editor().held() == null);
        for (int number = 0; number <= 4; number++) {
            int x = CHEST_X + 12 * number;
            player.waitFor("chest " + number, mc -> player.block(x, CHEST_Y, CHEST_Z).is(Blocks.CHEST));
        }
        chestHoldsDiamonds(CHEST_X + 48, CHEST_Y, CHEST_Z);
        crewIs(5);
        player.pause(4);
        player.picture("five-keeps");
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> player.block(CHEST_X + 48, CHEST_Y, CHEST_Z).isAir() && KEEP.equals(selection()));
        crewIs(1);
    }

    /** What the ghost shows must be what the server builds, including which way the stairs and the door face. */
    private void turnAndFlip() {
        player.stand(13, -40, -10, 0, 42);
        player.typeKeys(InputConstants.KEY_R, InputConstants.KEY_X, InputConstants.KEY_F, InputConstants.KEY_1 + 1, InputConstants.KEY_0);
        player.waitFor("the ghost", mc -> player.editor().heldGhost() != null);
        player.pause(4);
        player.picture("turned-and-flipped");
        Placement placement = player.ask(mc -> player.editor().held().placement());
        GhostBlocks shown = player.ask(mc -> GhostBlocks.capture(mc.level, KEEP)).get().oriented(placement);
        BlockState stairs = player.block(10, -55, 14);
        check(stairs.getValue(StairBlock.FACING) == Direction.EAST, "The roof was built wrong to begin with");
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the move", mc -> player.editor().held() == null);
        player.waitFor("the chest", mc -> player.block(placement.destX(CHEST_X, CHEST_Z), placement.destY(CHEST_Y),
                placement.destZ(CHEST_X, CHEST_Z)).is(Blocks.CHEST));
        BlockState moved = player.block(placement.destX(10, 14), placement.destY(-55), placement.destZ(10, 14));
        // East turned a quarter clockwise is south, and mirroring along X leaves south alone.
        check(moved.is(stairs.getBlock()) && moved.getValue(StairBlock.FACING) == Direction.SOUTH, "The roof faces " + moved);
        player.waitFor("every block to be what the ghost showed", mc -> differences(shown, placement) == 0);
        player.picture("turned-and-placed");
        everythingStillHangs(1);
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> KEEP.equals(selection()) && player.block(10, -55, 14).equals(stairs));
        everythingStillHangs(1);
    }

    /** Compares each block of the keep, turned as in the ghost, with what the server has put there. */
    private int differences(GhostBlocks shown, Placement placement) {
        int differences = 0;
        for (int x = KEEP.minX(); x <= KEEP.maxX(); x++) {
            for (int y = KEEP.minY(); y <= KEEP.maxY(); y++) {
                for (int z = KEEP.minZ(); z <= KEEP.maxZ(); z++) {
                    BlockState wanted = shown.at(x - KEEP.minX(), y - KEEP.minY(), z - KEEP.minZ());
                    BlockPos at = new BlockPos(placement.destX(x, z), placement.destY(y), placement.destZ(x, z));
                    if (!Minecraft.getInstance().level.getBlockState(at).equals(wanted)) {
                        differences++;
                    }
                }
            }
        }
        return differences;
    }

    private void pasteOnTheGround() {
        player.stand(20, -42, -8, 0, 42);
        // The server may still hold a clipboard from an earlier visit.
        long before = player.ask(mc -> player.editor().session().clipboard().revision());
        player.withControl(InputConstants.KEY_C);
        player.waitFor("the clipboard", mc -> player.editor().session().clipboard().present()
                && player.editor().session().clipboard().revision() != before);
        player.pointAt(30.5, -61, 8.5);
        player.withControl(InputConstants.KEY_V);
        player.waitFor("the clipboard's ghost", mc -> player.editor().heldGhost() != null);
        player.pointAt(28.5, -61, 12.5);
        player.pause(4);
        player.picture("pasting");
        Box ghost = player.ask(mc -> player.editor().held().placement().destination());
        check(ghost.minY() == -60, "The ghost does not stand on the ground but at " + ghost.minY());
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the paste", mc -> player.editor().held() == null);
        int x = ghost.minX() + CHEST_X - KEEP.minX();
        int z = ghost.minZ() + CHEST_Z - KEEP.minZ();
        player.waitFor("the pasted chest", mc -> player.block(x, CHEST_Y, z).is(Blocks.CHEST));
        chestHoldsDiamonds(x, CHEST_Y, z);
        crewIs(2);
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> player.block(x, CHEST_Y, z).isAir());
        crewIs(1);
        select(KEEP);
    }

    /** A paste must never wait somewhere the player cannot see. */
    private void pasteWithNothingUnderTheCursor() {
        player.stand(20, -42, -8, 0, -50);
        player.withControl(InputConstants.KEY_V);
        player.waitFor("the clipboard's ghost", mc -> player.editor().heldGhost() != null);
        Box ghost = player.ask(mc -> player.editor().held().placement().destination());
        check(ghost.maxX() > 5 && ghost.minX() < 35 && ghost.minZ() > -8 && ghost.minZ() < 20 && ghost.minY() == -42,
                "Looking at the sky, the ghost stands at " + ghost);
        player.key(InputConstants.KEY_ESCAPE);
        check(player.ask(mc -> player.editor().held() == null), "Esc did not let go");
    }

    private void refusesAnOutdatedSelection() {
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1 + 4);
        check(player.ask(mc -> player.editor().held() != null), "Nothing was picked up");
        player.command("bayzyl:pos1 0 -60 0");
        player.waitFor("the build to be let go", mc -> player.editor().held() == null);
        check(player.ask(mc -> player.editor().message()).contains("selection changed"), "It did not say why: "
                + player.ask(mc -> player.editor().message()));
        check(player.block(CHEST_X, CHEST_Y, CHEST_Z).is(Blocks.CHEST), "The keep moved anyway");
        select(KEEP);
        // The mod noticed by itself this time. If a request is already on its way, the server has to.
        player.run(mc -> player.editor().session().transform(Placement.shift(KEEP.shifted(1, 0, 0), 5, 0, 0), false, 1,
                true, true, true));
        player.waitFor("the server's refusal", mc -> player.editor().message().contains("selection changed on the server"));
        check(player.block(CHEST_X, CHEST_Y, CHEST_Z).is(Blocks.CHEST), "The server moved a box that was not selected");
    }

    /** Somebody changes the keep while it is held. Enter must not place something the ghost does not show. */
    private void noticesWhenTheGhostIsOutdated() {
        player.stand(13, -44, -6, 0, 42);
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1 + 8);
        player.waitFor("the ghost", mc -> player.editor().heldGhost() != null);
        player.command("minecraft:setblock 13 -57 10 gold_block");
        player.waitFor("the change", mc -> player.block(13, -57, 10).is(Blocks.GOLD_BLOCK));
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the warning", mc -> player.editor().message().contains("changed since you picked it up"));
        check(player.block(CHEST_X, CHEST_Y, CHEST_Z).is(Blocks.CHEST), "It moved without showing the change first");
        player.waitFor("the new ghost", mc -> player.editor().heldGhost() != null);
        player.read();
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the move", mc -> player.editor().held() == null && player.block(22, -57, 10).is(Blocks.GOLD_BLOCK));
        player.withControl(InputConstants.KEY_Z);
        player.waitFor("the undo", mc -> KEEP.equals(selection()) && player.block(CHEST_X, CHEST_Y, CHEST_Z).is(Blocks.CHEST));
        player.command("minecraft:setblock 13 -57 10 stone_bricks");
    }

    private void browsePanels() {
        player.stand(13, -44, -6, 0, 42);
        clickPanel(110, 18);
        clickPanel(70, 54);
        // These letters are all tools, so they show whether typing stays in the box.
        player.typeText("gold");
        check(player.ask(mc -> player.editor().held() == null), "Typing in the search box picked the build up");
        player.picture("blocks-tab");
        player.key(InputConstants.KEY_ESCAPE);
        check(player.ask(mc -> mc.gui.screen() instanceof BuildView && mc.gui.screen().getFocused() == null),
                "Esc should leave the search box and stay in the build view");
        clickPanel(68, 18);
        player.command("minecraft:item replace entity @s hotbar.4 with stick");
        player.run(mc -> mc.player.getInventory().setSelectedSlot(4));
        player.pause(4);
        clickPanel(70, 139);
        player.waitFor("the stick to become a brush", mc -> player.editor().session().brush(4) != null
                && player.editor().session().brush(4).shape() == ServerMessage.BrushShape.SPHERE);
        player.picture("brushes-tab");
        clickPanel(24, 18);
        player.pause(6);
        player.picture("kits-tab");
        clickPanel(110, 18);
        player.key(InputConstants.KEY_ESCAPE);
        player.waitFor("the build view to close", mc -> mc.gui.screen() == null);
    }

    /** Clicks at a distance from the right and top edges, in the panels' own units of two pixels. */
    private void clickPanel(double fromRight, double fromTop) {
        double[] at = player.ask(mc -> new double[]{
                (mc.getWindow().getWidth() - 2 * fromRight) * mc.getWindow().getScreenWidth() / mc.getWindow().getWidth(),
                2 * fromTop * mc.getWindow().getScreenHeight() / mc.getWindow().getHeight()});
        player.cursor(at[0], at[1]);
        player.press();
        player.release();
        player.pause(3);
    }

    /** Clicks with a plain brush and with a mix, and compares every block with the shape the preview is made of. */
    private void brushesDoWhatTheyShow() {
        player.stand(40, -50, -14, 0, 40);
        player.run(mc -> mc.player.getInventory().setSelectedSlot(0));
        player.pause(4);
        for (boolean mixed : new boolean[]{false, true}) {
            player.command("bayzyl:brush hpyramid " + (mixed ? "50%glass,50%tinted_glass" : "glass") + " 5");
            player.waitFor("the brush", mc -> player.editor().session().brush(0) != null
                    && player.editor().session().brush(0).shape() == ServerMessage.BrushShape.HOLLOW_PYRAMID
                    && player.editor().session().brush(0).mixed() == mixed);
            player.pause(8);
            player.picture(mixed ? "mixed-pyramid" : "pyramid");
            BlockPos anchor = player.ask(mc -> ((BlockHitResult) mc.player.pick(64, 1, false)).getBlockPos());
            Set<BlockPos> expected = new HashSet<>();
            for (long offset : mixed ? ShapeOffsets.mixedPyramid(5, true) : ShapeOffsets.pyramid(5, true)) {
                expected.add(anchor.offset(ShapeOffsets.x(offset), ShapeOffsets.y(offset), ShapeOffsets.z(offset)));
            }
            player.use();
            player.waitFor("exactly the pyramid from the preview", mc -> glassAround(anchor).equals(expected));
            player.command("bayzyl:undo");
            player.waitFor("the undo", mc -> glassAround(anchor).isEmpty());
        }
    }

    private static Set<BlockPos> glassAround(BlockPos middle) {
        Set<BlockPos> found = new HashSet<>();
        for (BlockPos at : BlockPos.betweenClosed(middle.offset(-9, -9, -9), middle.offset(9, 9, 9))) {
            BlockState state = Minecraft.getInstance().level.getBlockState(at);
            if (state.is(Blocks.GLASS) || state.is(Blocks.TINTED_GLASS)) {
                found.add(at.immutable());
            }
        }
        return found;
    }

    /** 204,800 blocks, which is enough for the server to ask for a second Enter. */
    private static final Box HILL = new Box(10, -60, 30, 73, -11, 93);

    private void moveSomethingLarge() {
        player.stand(42, 40, -5, 0, 40);
        player.fill(new Box(10, -60, 10, 90, -45, 60), y -> "air");
        player.fill(HILL.shifted(0, 70, 0), y -> "air");
        player.fill(HILL, LiveTest::layerOfHill);
        player.waitFor("the hill", mc -> !player.block(73, -11, 93).isAir());
        player.command("minecraft:summon armor_stand 40.5 -20 60.5 {Marker:1b,NoGravity:1b,Tags:[\"surveyor\"]}");
        select(HILL);
        openBuildView();
        player.typeKeys(InputConstants.KEY_Y, InputConstants.KEY_1 + 6, InputConstants.KEY_0);
        player.holdOnto(InputConstants.KEY_RETURN, "the question",
                mc -> !player.editor().isPlacing() && player.editor().message().contains("Place it again"));
        check(player.ask(mc -> !player.editor().isPlacing()), "Holding Enter answered the question");
        check(player.block(73, 59, 93).isAir(), "It moved without being asked twice");
        player.waitFor("the ghost", mc -> player.editor().heldGhost() != null);
        player.read();
        player.picture("large-ghost");
        long started = System.currentTimeMillis();
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("the large move", mc -> player.editor().held() == null);
        System.out.printf("LIVE large move took %,d ms%n", System.currentTimeMillis() - started);
        check(HILL.shifted(0, 70, 0).equals(selection()), "The selection is " + selection());
        player.waitFor("every block of the hill to be up there and none down here", mc -> misplacedAfterLifting() == 0);
        System.out.println("LIVE " + player.commandAnswer("minecraft:tick query", "Percentiles"));
        player.picture("large-move");
    }

    /** Esc during a large move stops it and puts everything back. */
    private void stopHalfway() {
        Box now = HILL.shifted(0, 70, 0);
        player.typeKeys(InputConstants.KEY_Y, InputConstants.KEY_MINUS, InputConstants.KEY_1 + 6, InputConstants.KEY_0, InputConstants.KEY_RETURN);
        player.waitFor("the question", mc -> !player.editor().isPlacing() && player.editor().message().contains("Place it again"));
        player.read();
        player.key(InputConstants.KEY_RETURN);
        player.waitFor("some progress", mc -> player.editor().held() == null
                || player.editor().session().running() != null && player.editor().session().running().fraction() > 0.36);
        check(player.ask(mc -> player.editor().held() != null), "The move was over before it could be stopped");
        player.picture("placing");
        player.key(InputConstants.KEY_ESCAPE);
        player.picture("putting-back");
        player.waitFor("it to stop", mc -> player.editor().held() == null);
        check(player.ask(mc -> player.editor().message()).contains("back where it was"), "It says: " + player.ask(mc -> player.editor().message()));
        player.waitFor("every block to be put back", mc -> misplacedAfterLifting() == 0);
        check(now.equals(selection()), "The selection is " + selection());
    }

    /** Two kinds of stone take turns every eight blocks, which is how high one /fill reaches. */
    private static String layerOfHill(int y) {
        return (y - HILL.minY()) / 8 % 2 == 0 ? "stone" : "andesite";
    }

    private static int misplacedAfterLifting() {
        return misplaced(70, 0);
    }

    private static int misplacedAfterLowering() {
        return misplaced(0, 70);
    }

    /** Looks at every block of the hill in its two places. A few corners would not show a missing part. */
    private static int misplaced(int fullAt, int emptyAt) {
        int misplaced = 0;
        for (BlockPos at : BlockPos.betweenClosed(HILL.minX(), HILL.minY(), HILL.minZ(), HILL.maxX(), HILL.maxY(), HILL.maxZ())) {
            BlockState full = Minecraft.getInstance().level.getBlockState(at.above(fullAt));
            BlockState empty = Minecraft.getInstance().level.getBlockState(at.above(emptyAt));
            if (!empty.isAir() || !full.is(layerOfHill(at.getY()).equals("stone") ? Blocks.STONE : Blocks.ANDESITE)) {
                misplaced++;
            }
        }
        return misplaced;
    }

    /** An undo this large takes the server a while. It has to be seen through although nobody is there any more. */
    private void leaveDuringAnUndo(String address) {
        count("armor_stand,tag=surveyor,x=40.5,y=50,z=60.5,distance=..1", 1);
        player.commandAnswer("bayzyl:undo", "Starting chunked undo");
        player.run(mc -> mc.disconnectWithProgressScreen());
        player.waitFor("the link to end", mc -> mc.level == null);
        connect(address);
        player.stand(42, 40, -5, 0, 40);
        player.waitFor("every block of the hill to be back on the ground", mc -> misplacedAfterLowering() == 0);
        count("armor_stand,tag=surveyor,x=40.5,y=-20,z=60.5,distance=..1", 1);
        count("armor_stand,tag=surveyor", 1);
        select(HILL);
        openBuildView();
    }

    /** Leaves in the middle of things and joins again. Nothing from the last visit may be left. */
    private void comeBack(String address) {
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1 + 4);
        check(player.ask(mc -> player.editor().held() != null), "Nothing was picked up");
        player.run(mc -> mc.disconnectWithProgressScreen());
        player.waitFor("the link to end", mc -> mc.level == null
                && player.editor().session().status() == ServerSession.Status.ABSENT);
        check(player.ask(mc -> player.editor().held() == null && player.editor().selection() == null), "Something was left over");
        join(address);
        check(selection() == null, "A new visit starts without a selection, but there is " + selection());
        openBuildView();
        player.picture("back-again");
    }

    /** Without operator rights a player may look around in the build view but not change anything, and is told so. */
    private void losePermission() {
        select(KEEP);
        player.command("minecraft:deop " + player.ask(mc -> mc.player.getGameProfile().name()));
        player.waitFor("the news", mc -> !player.editor().session().mayEdit());
        player.typeKeys(InputConstants.KEY_X, InputConstants.KEY_1);
        check(player.ask(mc -> player.editor().held() == null), "The build was picked up without permission");
        check(player.ask(mc -> player.editor().message()).contains("permission"), "It says: " + player.ask(mc -> player.editor().message()));
        player.picture("without-permission");
    }

    private void previewBrushes() {
        player.stand(40, -52, -6, 0, 38);
        player.command("minecraft:item replace entity @s hotbar.0 with brush");
        player.command("minecraft:item replace entity @s hotbar.1 with brush");
        player.command("minecraft:item replace entity @s hotbar.2 with brush");
        player.run(mc -> mc.player.getInventory().setSelectedSlot(0));
        player.pause(4);
        player.command("bayzyl:brush hsphere glass 5");
        player.waitFor("the sphere brush", mc -> player.editor().session().brush(0) != null);
        player.pause(8);
        player.picture("sphere-brush");
        player.run(mc -> mc.player.getInventory().setSelectedSlot(1));
        player.pause(4);
        player.command("bayzyl:brush raise 7");
        player.waitFor("the terrain brush", mc -> player.editor().session().brush(1) != null);
        player.pause(8);
        player.picture("terrain-brush");
        player.run(mc -> mc.player.getInventory().setSelectedSlot(2));
        player.pause(4);
        player.command("bayzyl:brush clipboard");
        player.waitFor("the clipboard brush", mc -> player.editor().session().brush(2) != null);
        player.pause(10);
        player.picture("clipboard-brush");
    }
}
