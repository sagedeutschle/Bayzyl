package com.bayzyl;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.geometry.StateTransform;
import com.bayzyl.testsupport.MemoryItem;
import com.bayzyl.testsupport.MemoryWorld;
import org.bukkit.Bukkit;
import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mockStatic;

final class BulkTransformTest {
    private static final Box HOUSE = new Box(14, 64, -3, 18, 66, 2); // 5 x 3 x 6, across a chunk border
    private static final String AIR = "minecraft:air";

    private final MemoryWorld memory = new MemoryWorld();

    /** A house with no two blocks alike, some air inside, and a chest. */
    private void build() {
        int age = 0;
        for (int x = HOUSE.minX(); x <= HOUSE.maxX(); x++) {
            for (int y = HOUSE.minY(); y <= HOUSE.maxY(); y++) {
                for (int z = HOUSE.minZ(); z <= HOUSE.maxZ(); z++) {
                    age++;
                    if (age % 7 != 0) {
                        memory.set(x, y, z, "minecraft:observer[facing=" + new String[]{"north", "east", "up"}[age % 3]
                                + ",number=" + age + "]");
                    }
                }
            }
        }
        memory.setContainer(16, 65, 0, "minecraft:chest[facing=north,type=single]", "gold");
    }

    private BulkTransform.Request move(Placement placement) {
        return new BulkTransform.Request(memory.world(), placement, false, 1, true, false);
    }

    private BulkTransform.Request copy(Placement placement, int copies, boolean includeAir) {
        return new BulkTransform.Request(memory.world(), placement, true, copies, includeAir, false);
    }

    private BulkTransform engine(BulkTransform.Request request) {
        return BulkTransform.inWorld(request, null, memory::data);
    }

    private static BulkTransform.State finish(BulkTransform engine) {
        BulkTransform.State state;
        do {
            state = engine.step(Long.MAX_VALUE, 1_000);
        } while (state == BulkTransform.State.WORKING);
        return state;
    }

    private static void undo(List<BlockChange> changes) {
        for (int i = changes.size() - 1; i >= 0; i--) {
            changes.get(i).undo();
        }
    }

    /** What the world should look like, worked out block by block from the placement alone. */
    private Map<String, String> expected(BulkTransform.Request request) {
        MemoryWorld result = new MemoryWorld();
        Map<List<Integer>, String> house = new TreeMap<>(java.util.Comparator.comparing(List::toString));
        for (int x = HOUSE.minX(); x <= HOUSE.maxX(); x++) {
            for (int y = HOUSE.minY(); y <= HOUSE.maxY(); y++) {
                for (int z = HOUSE.minZ(); z <= HOUSE.maxZ(); z++) {
                    house.put(List.of(x, y, z), memory.get(x, y, z));
                    if (request.keepSource()) {
                        put(result, x, y, z, memory.get(x, y, z), memory.inside(x, y, z));
                    }
                }
            }
        }
        for (int number = 1; number <= request.copies(); number++) {
            Placement at = request.placement().copy(number);
            house.forEach((from, state) -> {
                if (state.equals(AIR) && !request.includeAir()) {
                    return;
                }
                put(result, at.destX(from.get(0), from.get(2)), at.destY(from.get(1)), at.destZ(from.get(0), from.get(2)),
                        StateTransform.apply(state, at.quarterTurns(), at.flipX(), at.flipY(), at.flipZ(), any -> true),
                        memory.inside(from.get(0), from.get(1), from.get(2)));
            });
        }
        return result.snapshot();
    }

    private static void put(MemoryWorld world, int x, int y, int z, String state, String inside) {
        if (inside == null) {
            world.world().getBlockAt(x, y, z).setBlockData(world.data(state), false);
        } else {
            world.setContainer(x, y, z, state, inside);
        }
    }

    private static List<Placement> interestingPlacements() {
        List<Placement> placements = new ArrayList<>();
        for (int[] by : new int[][]{{40, 5, -20}, {1, 0, 0}, {-1, 0, 0}, {0, 1, 0}, {0, -2, 0}, {0, 0, 3}, {0, 0, -3},
                {2, 1, -1}, {-3, 0, 4}, {-1, 2, 0}}) {
            placements.add(Placement.shift(HOUSE, by[0], by[1], by[2]));
        }
        for (int turns = 1; turns < 4; turns++) {
            placements.add(new Placement(HOUSE, 13, 64, -3, turns, false, false, false));
            placements.add(new Placement(HOUSE, 60, 70, 10, turns, true, false, false));
        }
        placements.add(new Placement(HOUSE, 14, 64, -3, 0, true, false, false));
        placements.add(new Placement(HOUSE, 14, 64, -3, 0, false, true, true));
        return placements;
    }

    @Test
    void movesLandExactlyWhereThePlacementSays() {
        for (Placement placement : interestingPlacements()) {
            MemoryWorldReset.clear(memory);
            build();
            Map<String, String> before = memory.snapshot();
            BulkTransform.Request request = move(placement);
            Map<String, String> wanted = expected(request);

            BulkTransform engine = engine(request);
            assertEquals(BulkTransform.State.DONE, finish(engine), placement.toString());

            assertEquals(wanted, memory.snapshot(), placement.toString());
            assertEquals(placement.destination(), engine.result());
            undo(engine.changes());
            assertEquals(before, memory.snapshot(), "undo after " + placement);
            engine.changes().forEach(BlockChange::redo);
            assertEquals(wanted, memory.snapshot(), "redo after " + placement);
            assertEquals(List.of(), memory.scattered(), "a second copy of the chest's gold fell out during " + placement);
        }
    }

    /** Doing or undoing half of it would duplicate or lose what is in the chest. */
    @Test
    void aBlockWhoseContentsCannotBeWrittenIsStillInTheUndoRecord() {
        build();
        Map<String, String> before = memory.snapshot();
        BulkTransform engine = engine(move(Placement.shift(HOUSE, 30, 0, 0)));
        memory.breakContents();
        assertThrows(IllegalStateException.class, () -> finish(engine));
        memory.repair();
        undo(engine.changes());
        assertEquals(before, memory.snapshot());
    }

    /** This move writes over its own source, where somebody has just broken a chest. */
    @Test
    void aChestThatIsGoneByNowIsNotRecordedAsFull() {
        for (int x = 0; x < 8; x++) {
            memory.set(x, 64, 0, "minecraft:stone");
        }
        memory.setContainer(5, 64, 0, "minecraft:chest[facing=north]", "gold");
        BulkTransform engine = engine(move(Placement.shift(new Box(0, 64, 0, 7, 64, 0), 3, 0, 0)));
        engine.step(Long.MAX_VALUE, 8);
        memory.set(5, 64, 0, AIR);
        finish(engine);
        assertEquals("gold", memory.inside(8, 64, 0));
        undo(engine.changes());
        assertEquals(AIR, memory.get(5, 64, 0));
    }

    /** A chest that replaces a chest keeps what was in there, and putting the old contents back would erase it. */
    @Test
    void undoDoesNotEraseWhatIsInANewChestInTheOldPlace() {
        memory.setContainer(0, 64, 0, "minecraft:chest[facing=north]", "gold");
        BulkTransform engine = engine(move(Placement.shift(new Box(0, 64, 0, 0, 64, 0), 5, 0, 0)));
        finish(engine);
        memory.setContainer(0, 64, 0, "minecraft:chest[facing=west]", "emerald");
        undo(engine.changes());
        assertEquals("gold", memory.inside(0, 64, 0));
        assertEquals(List.of("1 emerald"), memory.dropped());
        assertEquals(List.of(), memory.scattered());
    }

    @Test
    void whatSomebodyElseBuildsInTheOldPlaceMeanwhileStays() {
        for (int x = 0; x < 20; x++) {
            memory.set(x, 64, 0, "minecraft:stone");
        }
        BulkTransform engine = engine(move(Placement.shift(new Box(0, 64, 0, 19, 64, 0), 0, 0, 5)));
        engine.step(Long.MAX_VALUE, 25);
        memory.set(3, 64, 0, "minecraft:gold_block");
        finish(engine);
        assertEquals("minecraft:gold_block", memory.get(3, 64, 0));
        assertEquals("minecraft:stone", memory.get(3, 64, 5));
        assertEquals(AIR, memory.get(4, 64, 0));
    }

    private BulkTransform.Request withEntities(Placement placement, boolean keepSource, int copies) {
        return new BulkTransform.Request(memory.world(), placement, keepSource, copies, true, true);
    }

    @Test
    void standsAndFramesComeAlongEvenFromChunksThatWentToSleep() {
        for (int[] by : new int[][]{{40, 0, 0}, {2, 0, 0}}) {
            MemoryWorld world = new MemoryWorld();
            for (int x = 10; x <= 40; x++) {
                world.set(x, 64, 0, "minecraft:stone");
            }
            world.addArmorStand("west", 10.5, 65, 0.5);
            world.addArmorStand("east", 39.5, 65, 0.5);
            world.addArmorStand("bystander", 25.5, 65, 9.5);
            Box row = new Box(10, 64, 0, 40, 65, 0);
            BulkTransform engine = BulkTransform.inWorld(new BulkTransform.Request(world.world(),
                    Placement.shift(row, by[0], by[1], by[2]), false, 1, true, true), null, world::data);
            while (engine.done() < row.volume()) {
                engine.step(Long.MAX_VALUE, 1);
            }
            for (int chunk = 0; chunk < 6; chunk++) {
                world.unload(chunk, 0);
            }
            assertEquals(BulkTransform.State.DONE, finish(engine));
            assertEquals(List.of("bystander 25.5 65.0 9.5", "east " + (39.5 + by[0]) + " 65.0 0.5", "west " + (10.5 + by[0]) + " 65.0 0.5"),
                    world.entities());
            assertEquals(4, engine.entityChanges().size(), "undo has to know both that they left and that they arrived");
        }
    }

    @Test
    void copiesBringTheirOwnStands() {
        memory.set(0, 64, 0, "minecraft:stone");
        memory.addArmorStand("guard", 0.5, 65, 0.5);
        BulkTransform engine = engine(withEntities(Placement.shift(new Box(0, 64, 0, 0, 65, 0), 10, 0, 0), true, 3));
        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals(List.of("guard 0.5 65.0 0.5", "guard 10.5 65.0 0.5", "guard 20.5 65.0 0.5", "guard 30.5 65.0 0.5"),
                memory.entities());
    }

    /** A villager in a boat stays behind like any other creature. It must not be cloned with the boat. */
    @Test
    void whoeverStaysBehindIsNotClonedWithTheirSeat() {
        for (boolean keepSource : new boolean[]{false, true}) {
            MemoryWorld world = cartWithRider(75);
            BulkTransform engine = slideBoxOfTwo(world, keepSource);
            assertEquals(1, riders(world));
            assertTrue(world.entities().contains("cart 10.5 65.0 0.5"), world.entities().toString());
            if (keepSource) {
                assertEquals(List.of("rider"), world.ridersOf("cart"), "the original keeps its rider");
            }
            onServer(world, () -> engine.entityChanges().stream()
                    .filter(change -> change.getKind() == EntityChange.Kind.DELETE).forEach(EntityChange::undo));
            assertEquals(1, riders(world), "undo brings back the cart alone");
        }
    }

    /** Snapshots taken by /copy have their riders in them, and undo would not know about the clones. */
    @Test
    void aClipboardDoesNotCloneRidersEither() {
        MemoryWorld world = cartWithRider(75);
        org.bukkit.Location corner = new org.bukkit.Location(world.world(), 0, 64, 0);
        ClipboardEntity cart = ClipboardEntity.from(world.world().getChunkAt(0, 0).getEntities()[0], corner);
        Clipboard clipboard = new Clipboard(1, 2, 1, new org.bukkit.block.data.BlockData[2], new org.bukkit.block.BlockState[2],
                List.of(cart), corner, 0, 0, 0);
        BulkTransform engine = BulkTransform.fromClipboard(world.world(), clipboard,
                new Placement(new Box(0, 0, 0, 0, 1, 0), 10, 64, 0, 0, false, false, false), true, true, null, world::data);
        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertTrue(world.entities().contains("cart 10.5 65.0 0.5"), world.entities().toString());
        assertEquals(1, riders(world));
        onServer(world, () -> engine.entityChanges().getFirst().undo());
        onServer(world, () -> engine.entityChanges().getFirst().redo());
        assertEquals(1, riders(world), "nor does placing it once more");
    }

    @Test
    void aRiderInsideTheBuildMovesOnItsOwn() {
        MemoryWorld moved = cartWithRider(65.5);
        slideBoxOfTwo(moved, false);
        assertEquals(List.of("cart 10.5 65.0 0.5", "rider 10.5 65.5 0.5"), moved.entities());

        MemoryWorld copied = cartWithRider(65.5);
        slideBoxOfTwo(copied, true);
        assertEquals(List.of("cart 0.5 65.0 0.5", "cart 10.5 65.0 0.5", "rider 0.5 65.5 0.5", "rider 10.5 65.5 0.5"),
                copied.entities());
    }

    private static MemoryWorld cartWithRider(double riderY) {
        MemoryWorld world = new MemoryWorld();
        world.set(0, 64, 0, "minecraft:stone");
        world.addArmorStand("cart", 0.5, 65, 0.5);
        world.addArmorStand("rider", 0.5, riderY, 0.5);
        world.seat("rider", "cart");
        return world;
    }

    private static BulkTransform slideBoxOfTwo(MemoryWorld world, boolean keepSource) {
        BulkTransform engine = BulkTransform.inWorld(new BulkTransform.Request(world.world(),
                Placement.shift(new Box(0, 64, 0, 0, 65, 0), 10, 0, 0), keepSource, 1, true, true), null, world::data);
        assertEquals(BulkTransform.State.DONE, finish(engine));
        return engine;
    }

    private static long riders(MemoryWorld world) {
        return world.entities().stream().filter(entity -> entity.startsWith("rider")).count();
    }

    /** The server scatters what is in a chest minecart once it is gone, so a second copy would lie around. */
    @Test
    void aChestMinecartTakesItsThingsAlongOnce() {
        MemoryWorld world = minecartWithIron();
        BulkTransform engine = slideBoxOfTwo(world, false);
        assertEquals(List.of("cart 10.5 65.0 0.5"), world.entities());
        assertEquals(List.of("7 iron"), world.insideMinecart("cart"));
        for (int round = 0; round < 2; round++) {
            onServer(world, () -> engine.entityChanges().reversed().forEach(EntityChange::undo));
            assertEquals(List.of("cart 0.5 65.0 0.5"), world.entities());
            assertEquals(List.of("7 iron"), world.insideMinecart("cart"));
            onServer(world, () -> engine.entityChanges().forEach(EntityChange::redo));
            assertEquals(List.of("cart 10.5 65.0 0.5"), world.entities());
            assertEquals(List.of("7 iron"), world.insideMinecart("cart"));
        }
        assertEquals(List.of(), world.scattered());
        assertEquals(List.of(), world.dropped());
    }

    @Test
    void whatSomebodyPutsInAMovedMinecartIsNotLostByUndo() {
        MemoryWorld world = minecartWithIron();
        BulkTransform engine = slideBoxOfTwo(world, false);
        world.putInMinecart("cart", MemoryItem.stack("emerald", 3));
        onServer(world, () -> engine.entityChanges().reversed().forEach(EntityChange::undo));
        assertEquals(List.of("3 emerald"), world.dropped());
        assertEquals(List.of("7 iron"), world.insideMinecart("cart"));
        assertEquals(List.of(), world.scattered());
    }

    /** Undo and redo ask the server for entities by their id. */
    private static void onServer(MemoryWorld world, Runnable action) {
        try (MockedStatic<Bukkit> bukkit = mockStatic(Bukkit.class)) {
            bukkit.when(() -> Bukkit.getEntity(any(UUID.class))).thenAnswer(call -> world.entity(call.getArgument(0)));
            action.run();
        }
    }

    private static MemoryWorld minecartWithIron() {
        MemoryWorld world = new MemoryWorld();
        world.set(0, 64, 0, "minecraft:stone");
        world.addMinecart("cart", 0.5, 65, 0.5, MemoryItem.stack("iron", 7));
        return world;
    }

    /** The knot of a lead can be neither copied nor put down again. It must not stop a stable from moving. */
    @Test
    void aLeadTiedToAFenceIsLeftAlone() {
        memory.set(0, 64, 0, "minecraft:oak_fence");
        memory.addLeashKnot(0, 64, 0);
        memory.addArmorStand("groom", 0.5, 65, 0.5);
        BulkTransform engine = engine(withEntities(Placement.shift(new Box(0, 64, 0, 0, 65, 0), 10, 0, 0), false, 1));
        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals(List.of("groom 10.5 65.0 0.5", "knot 0.0 64.0 0.0"), memory.entities());
        assertEquals(0, engine.lostEntities());
    }

    @Test
    void anEntityWithoutRoomDoesNotStopTheMoveAndIsReported() {
        memory.set(0, 64, 0, "minecraft:stone");
        memory.addArmorStand("giant", 0.5, 65, 0.5);
        memory.addArmorStand("dwarf", 0.6, 65, 0.5);
        memory.refuseToSpawn("giant");
        BulkTransform engine = engine(withEntities(Placement.shift(new Box(0, 64, 0, 0, 65, 0), 10, 0, 0), false, 1));
        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals(AIR, memory.get(0, 64, 0));
        assertEquals(List.of("dwarf 10.6 65.0 0.5"), memory.entities());
        assertEquals(1, engine.lostEntities());
        assertEquals(2, engine.entityChanges().stream().filter(change -> change.getKind() == EntityChange.Kind.DELETE).count(),
                "undo can still bring it back");
    }

    @Test
    void copiesInALineLeaveTheOriginalAlone() {
        build();
        for (boolean includeAir : new boolean[]{true, false}) {
            Map<String, String> before = memory.snapshot();
            BulkTransform.Request request = copy(Placement.shift(HOUSE, 3, 0, 8), 4, includeAir);
            Map<String, String> wanted = expected(request);

            BulkTransform engine = engine(request);
            finish(engine);

            assertEquals(wanted, memory.snapshot());
            assertEquals(HOUSE.shifted(12, 0, 32), engine.result());
            undo(engine.changes());
            assertEquals(before, memory.snapshot());
        }
    }

    @Test
    void withoutAirAMoveStillLeavesNothingBehind() {
        build();
        Placement placement = Placement.shift(HOUSE, 1, 0, 0);
        BulkTransform.Request request = new BulkTransform.Request(memory.world(), placement, false, 1, false, false);
        Map<String, String> wanted = expected(request);

        finish(engine(request));

        assertEquals(wanted, memory.snapshot());
    }

    /** Stop it anywhere, as a crash would: every block must still be somewhere. */
    @Test
    void aPlainMoveNeverHoldsTheOnlyCopyOfABlockInMemory() {
        for (int[] by : new int[][]{{1, 0, 0}, {-2, 1, 0}, {0, -1, 0}, {0, 0, 2}, {30, 0, 0}, {17, 0, -16}}) {
            Placement placement = Placement.shift(HOUSE, by[0], by[1], by[2]);
            for (int stopAfter = 0; ; stopAfter++) {
                MemoryWorldReset.clear(memory);
                build();
                Map<String, String> before = memory.snapshot();
                BulkTransform engine = engine(move(placement));
                BulkTransform.State state = BulkTransform.State.WORKING;
                for (int i = 0; i < stopAfter && state == BulkTransform.State.WORKING; i++) {
                    state = engine.step(Long.MAX_VALUE, 1);
                }
                List<String> present = new ArrayList<>(memory.snapshot().values());
                for (String block : before.values()) {
                    assertTrue(present.contains(block), block + " vanished after " + stopAfter + " steps of " + placement);
                }
                undo(engine.changes());
                assertEquals(before, memory.snapshot(), "undo after stopping at " + stopAfter);
                if (state != BulkTransform.State.WORKING) {
                    break;
                }
            }
        }
    }

    @Test
    void aMovePastTheBuildHeightIsRefusedAndTouchesNothing() {
        build();
        Map<String, String> before = memory.snapshot();
        int writes = memory.writes();

        BulkTransform up = engine(move(Placement.shift(HOUSE, 0, MemoryWorld.MAX_Y - 65, 0)));
        assertEquals(BulkTransform.State.REFUSED, finish(up));
        assertTrue(up.refusal().contains("build height"), up.refusal());

        BulkTransform down = engine(move(Placement.shift(HOUSE, 0, MemoryWorld.MIN_Y - 65, 0)));
        assertEquals(BulkTransform.State.REFUSED, finish(down));

        assertEquals(before, memory.snapshot());
        assertEquals(writes, memory.writes());
    }

    @Test
    void airAboveTheBuildHeightIsNoReasonToRefuse() {
        memory.set(0, 64, 0, "minecraft:stone");
        Box tall = new Box(0, 64, 0, 0, 90, 0);
        BulkTransform engine = engine(move(Placement.shift(tall, 0, MemoryWorld.MAX_Y - 1 - 64, 0)));

        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals("minecraft:stone", memory.get(0, MemoryWorld.MAX_Y - 1, 0));
    }

    @Test
    void aCopyPastTheBuildHeightIsTrimmedAndSaysHowMuch() {
        for (int y = 300; y < 310; y++) {
            memory.set(0, y, 0, "minecraft:stone");
        }
        BulkTransform engine = engine(copy(Placement.shift(new Box(0, 300, 0, 0, 309, 0), 1, 15, 0), 1, true));

        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals(5, engine.trimmed());
        assertEquals("minecraft:stone", memory.get(1, MemoryWorld.MAX_Y - 1, 0));
    }

    @Test
    void blocksThatAreAlreadyRightAreNotWritten() {
        for (int x = 0; x < 20; x++) {
            memory.set(x, 64, 0, "minecraft:stone");
        }
        BulkTransform engine = engine(move(Placement.shift(new Box(0, 64, 0, 19, 64, 0), 1, 0, 0)));
        finish(engine);
        assertEquals(2, engine.changes().size(), "only the two ends change when a solid bar slides along itself");
    }

    @Test
    void aGlobalMaskLimitsWhatIsOverwritten() {
        memory.set(0, 64, 0, "minecraft:stone");
        memory.set(5, 64, 0, "minecraft:gold_block");
        BulkTransform engine = BulkTransform.inWorld(copy(Placement.shift(new Box(0, 64, 0, 0, 64, 0), 5, 0, 0), 2, true),
                BlockMask.parse("air"), memory::data);
        finish(engine);
        assertEquals("minecraft:gold_block", memory.get(5, 64, 0));
        assertEquals("minecraft:stone", memory.get(10, 64, 0));
        assertEquals(1, engine.heldBack());
    }

    /** The source is cleared after a move, so a block the mask kept from arriving would be gone. */
    @Test
    void aMoveTheGlobalMaskWouldOnlyDoInPartIsRefused() {
        memory.set(0, 64, 0, "minecraft:stone");
        memory.set(1, 64, 0, "minecraft:andesite");
        memory.set(6, 64, 0, "minecraft:gold_block");
        Box pair = new Box(0, 64, 0, 1, 64, 0);
        Map<String, String> before = memory.snapshot();

        BulkTransform intoGold = BulkTransform.inWorld(move(Placement.shift(pair, 5, 0, 0)),
                BlockMask.parse("air,stone,andesite"), memory::data);
        assertEquals(BulkTransform.State.REFUSED, finish(intoGold));
        assertTrue(intoGold.refusal().contains("global mask holds back 1 "), intoGold.refusal());

        BulkTransform andesiteMayNotGo = BulkTransform.inWorld(move(Placement.shift(pair, 0, 5, 0)),
                BlockMask.parse("air,stone"), memory::data);
        assertEquals(BulkTransform.State.REFUSED, finish(andesiteMayNotGo));
        assertEquals(before, memory.snapshot());
    }

    @Test
    void aGlobalMaskThatAllowsTheWholeMoveDoesNotStopIt() {
        memory.set(0, 64, 0, "minecraft:stone");
        memory.set(1, 64, 0, "minecraft:andesite");
        BulkTransform engine = BulkTransform.inWorld(move(Placement.shift(new Box(0, 64, 0, 1, 64, 0), 1, 0, 0)),
                BlockMask.parse("air,stone,andesite"), memory::data);
        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals("minecraft:stone", memory.get(1, 64, 0));
        assertEquals("minecraft:andesite", memory.get(2, 64, 0));
        assertEquals(AIR, memory.get(0, 64, 0));
        assertEquals(engine.total(), engine.done());
    }

    @Test
    void aClipboardCanBePlacedTurnedAndMirrored() {
        org.bukkit.block.data.BlockData[] data = {memory.data("minecraft:stone"),
                memory.data("minecraft:oak_stairs[facing=east,half=bottom,shape=straight]"), memory.data(AIR), null};
        Clipboard clipboard = new Clipboard(2, 1, 2, data, new org.bukkit.block.BlockState[4], List.of(),
                new org.bukkit.Location(memory.world(), 0, 0, 0), -7, 3, 9);
        memory.set(100, 64, 100, "minecraft:dirt");
        memory.set(100, 64, 101, "minecraft:dirt");
        memory.set(101, 64, 101, "minecraft:dirt");

        BulkTransform engine = BulkTransform.fromClipboard(memory.world(), clipboard,
                new Placement(new Box(0, 0, 0, 1, 0, 1), 100, 64, 100, 1, false, false, false), true, true, null,
                memory::data);

        assertEquals(BulkTransform.State.DONE, finish(engine));
        assertEquals("minecraft:stone", memory.get(101, 64, 100));
        assertEquals("minecraft:oak_stairs[facing=south,half=bottom,shape=straight]", memory.get(101, 64, 101));
        assertEquals(AIR, memory.get(100, 64, 100));
        assertEquals("minecraft:dirt", memory.get(100, 64, 101), "a gap in the clipboard leaves the world as it is");
    }

    @Test
    void progressReachesItsTotal() {
        build();
        BulkTransform engine = engine(move(Placement.shift(HOUSE, 9, 0, 0)));
        long last = 0;
        while (engine.step(Long.MAX_VALUE, 10) == BulkTransform.State.WORKING) {
            assertTrue(engine.done() >= last && engine.done() <= engine.total());
            last = engine.done();
        }
        assertEquals(engine.total(), engine.done());
        assertEquals(HOUSE.volume() * 3, engine.total());
    }

    @Test
    void nothingIsWrittenBeforeEverythingHasBeenRead() {
        build();
        BulkTransform engine = engine(move(Placement.shift(HOUSE, 1, 0, 0)));
        engine.step(Long.MAX_VALUE, (int) HOUSE.volume());
        assertTrue(engine.untouched());
        engine.step(Long.MAX_VALUE, 20);
        assertFalse(engine.untouched());
    }

    /** Clears a world between rounds without giving the ordinary helper a way to forget. */
    private static final class MemoryWorldReset {
        static void clear(MemoryWorld memory) {
            for (String at : memory.snapshot().keySet()) {
                String[] parts = at.substring(1, at.length() - 1).split(", ");
                memory.world().getBlockAt(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), Integer.parseInt(parts[2]))
                        .setBlockData(memory.data(AIR), false);
            }
            memory.scattered().clear();
        }
    }
}
