package com.bayzyl.blender.gametest;

import com.bayzyl.blender.client.BzlBlender;
import com.bayzyl.blender.client.Editor;
import com.bayzyl.blender.client.edit.Vec;
import com.bayzyl.blender.geometry.Box;
import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents;
import net.minecraft.client.Minecraft;
import net.minecraft.client.input.InputQuirks;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;
import java.util.function.Predicate;

/** Someone playing the game: moves the mouse, presses keys, waits for things to happen and looks at the result. */
final class Player {
    /** The machine may be busy with other things, so waiting is generous. It ends as soon as the thing happens. */
    private static final long PATIENCE_MILLIS = 120_000;

    private final ClientGameTestContext context;
    private final List<String> chat = new CopyOnWriteArrayList<>();
    private int pictures;

    Player(ClientGameTestContext context) {
        this.context = context;
        ClientReceiveMessageEvents.GAME.register((message, overlay) -> chat.add(message.getString()));
    }

    Editor editor() {
        return BzlBlender.get().editor();
    }

    <T> T ask(Function<Minecraft, T> question) {
        return context.computeOnClient(question::apply);
    }

    void run(java.util.function.Consumer<Minecraft> action) {
        context.runOnClient(action::accept);
    }

    /** Waits in real time, because the server on the other end lives in real time too. */
    void waitFor(String what, Predicate<Minecraft> happened) {
        long deadline = System.currentTimeMillis() + PATIENCE_MILLIS;
        while (!ask(happened::test)) {
            if (System.currentTimeMillis() > deadline) {
                picture("gave-up");
                throw new AssertionError("Waited too long for " + what + ". Message: \"" + ask(mc -> editor().message())
                        + "\". Last chat: " + chat.subList(Math.max(0, chat.size() - 5), chat.size()));
            }
            pause(1);
        }
    }

    void pause(int ticks) {
        for (int i = 0; i < ticks; i++) {
            context.waitTick();
            try {
                Thread.sleep(25);
            } catch (InterruptedException ex) {
                throw new IllegalStateException(ex);
            }
        }
    }

    /** Takes in what the screen has just said. An answer that comes faster than this does not count as one. */
    void read() {
        rest(500);
    }

    void rest(long millis) {
        long deadline = System.currentTimeMillis() + millis;
        while (System.currentTimeMillis() < deadline) {
            pause(1);
        }
    }

    void command(String command) {
        run(mc -> mc.player.connection.sendCommand(command));
        pause(2);
    }

    /** Runs a command and waits for an answer that contains the given text. */
    String commandAnswer(String command, String expected) {
        int before = chat.size();
        command(command);
        waitFor("an answer to /" + command, mc -> chat.stream().skip(before).anyMatch(line -> line.contains(expected)));
        return chat.stream().skip(before).filter(line -> line.contains(expected)).findFirst().orElseThrow();
    }

    void key(int key) {
        context.getInput().pressKey(key);
        pause(2);
    }

    /** Presses keys one after another without giving the server time to say anything in between. */
    void rush(int... keys) {
        for (int key : keys) {
            context.getInput().pressKey(key);
            context.waitTick();
        }
    }

    void typeKeys(int... keys) {
        for (int key : keys) {
            key(key);
        }
    }

    void typeText(String text) {
        for (char letter : text.toCharArray()) {
            context.getInput().pressKey(InputConstants.KEY_A + letter - 'a');
            context.getInput().typeChar(letter);
        }
        pause(3);
    }

    /** Ctrl, or Cmd on a Mac, with a letter. The framework leaves modifiers out of its key events, so this builds one. */
    void withControl(int key) {
        KeyEvent event = new KeyEvent(key, 'a' + key - InputConstants.KEY_A, InputQuirks.EDIT_SHORTCUT_KEY_MODIFIER);
        run(mc -> {
            mc.gui.screen().keyPressed(event);
            mc.gui.screen().keyReleased(event);
        });
        pause(2);
    }

    /** Clicks with the item in hand. */
    void use() {
        context.getInput().pressKey(options -> options.keyUse);
        pause(3);
    }

    /** A key that stays down sends the same press again and again. This goes on for a while after something happened. */
    void holdOnto(int key, String what, Predicate<Minecraft> happened) {
        waitFor(what, mc -> {
            mc.gui.screen().keyPressed(new KeyEvent(key, 0, 0));
            return happened.test(mc);
        });
        for (int i = 0; i < 10; i++) {
            run(mc -> mc.gui.screen().keyPressed(new KeyEvent(key, 0, 0)));
            pause(1);
        }
        run(mc -> mc.gui.screen().keyReleased(new KeyEvent(key, 0, 0)));
    }

    void stand(double x, double y, double z, float yaw, float pitch) {
        command(String.format(java.util.Locale.ROOT, "minecraft:tp @s %.2f %.2f %.2f %.1f %.1f", x, y, z, yaw, pitch));
        waitFor("the teleport", mc -> mc.player.position().distanceTo(new Vec3(x, y, z)) < 1.5);
        run(mc -> mc.player.getAbilities().flying = true);
        pause(6);
    }

    /** Puts the mouse where a point in the world appears on screen. */
    void pointAt(double x, double y, double z) {
        double[] at = ask(mc -> {
            Vec3 seen = mc.gameRenderer.projectPointToScreen(new Vec3(x, y, z));
            return new double[]{(seen.x + 1) / 2 * mc.getWindow().getScreenWidth(), (1 - seen.y) / 2 * mc.getWindow().getScreenHeight()};
        });
        context.getInput().setCursorPos(at[0], at[1]);
        pause(3);
    }

    void cursor(double x, double y) {
        context.getInput().setCursorPos(x, y);
        pause(3);
    }

    void pointAt(Vec point) {
        pointAt(point.x(), point.y(), point.z());
    }

    void press() {
        context.getInput().holdMouse(InputConstants.MOUSE_BUTTON_LEFT);
        pause(2);
    }

    void release() {
        context.getInput().releaseMouse(InputConstants.MOUSE_BUTTON_LEFT);
        pause(2);
    }

    void lookAround(double x, double y, int flyKey) {
        context.getInput().holdMouse(InputConstants.MOUSE_BUTTON_RIGHT);
        pause(2);
        for (int step = 0; step < 6; step++) {
            context.getInput().moveCursor(x / 6, y / 6);
            pause(1);
        }
        context.getInput().holdKey(flyKey);
        pause(20);
        context.getInput().releaseKey(flyKey);
        context.getInput().releaseMouse(InputConstants.MOUSE_BUTTON_RIGHT);
        pause(2);
    }

    void resizeWindow(int width, int height) {
        context.getInput().resizeWindow(width, height);
        pause(4);
    }

    /** Fills an area of any size. One command may only fill 32,768 blocks. */
    void fill(Box box, java.util.function.IntFunction<String> blockAtHeight) {
        for (int x = box.minX(); x <= box.maxX(); x += 64) {
            for (int z = box.minZ(); z <= box.maxZ(); z += 64) {
                for (int y = box.minY(); y <= box.maxY(); y += 8) {
                    run(String.format("minecraft:fill %d %d %d %d %d %d %s", x, y, z, Math.min(x + 63, box.maxX()),
                            Math.min(y + 7, box.maxY()), Math.min(z + 63, box.maxZ()), blockAtHeight.apply(y)));
                }
            }
        }
        pause(4);
    }

    private void run(String command) {
        run(mc -> mc.player.connection.sendCommand(command));
        context.waitTick();
    }

    BlockState block(int x, int y, int z) {
        return ask(mc -> mc.level.getBlockState(new BlockPos(x, y, z)));
    }

    void picture(String name) {
        // The answers to this test's own commands would cover a good part of it.
        run(mc -> mc.gui.hud.getChat().clearMessages(false));
        pause(1);
        context.takeScreenshot(String.format("%02d-%s", ++pictures, name));
    }

    static void check(boolean condition, String complaint) {
        if (!condition) {
            throw new AssertionError(complaint);
        }
    }
}
