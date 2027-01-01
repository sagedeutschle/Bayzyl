package com.bayzyl.blender.geometry;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

final class StateTransformTest {
    private static String turn(String state, int quarterTurns) {
        return StateTransform.apply(state, quarterTurns, false, false, false, any -> true);
    }

    private static String flip(String state, String axes) {
        return StateTransform.apply(state, 0, axes.contains("x"), axes.contains("y"), axes.contains("z"), any -> true);
    }

    @Test
    void blocksWithoutADirectionAreLeftAlone() {
        for (String state : new String[]{"minecraft:stone", "minecraft:wheat[age=7]", "minecraft:oak_leaves[distance=3,persistent=true]"}) {
            assertEquals(state, turn(state, 1));
            assertEquals(state, flip(state, "xyz"));
        }
    }

    @Test
    void facingTurnsClockwise() {
        assertEquals("minecraft:furnace[facing=east,lit=false]", turn("minecraft:furnace[facing=north,lit=false]", 1));
        assertEquals("minecraft:furnace[facing=south,lit=false]", turn("minecraft:furnace[facing=north,lit=false]", 2));
        assertEquals("minecraft:furnace[facing=west,lit=false]", turn("minecraft:furnace[facing=north,lit=false]", 3));
        assertEquals("minecraft:observer[facing=up,powered=false]", turn("minecraft:observer[facing=up,powered=false]", 1));
    }

    @Test
    void facingMirrorsAcrossTheRightAxis() {
        assertEquals("minecraft:observer[facing=west]", flip("minecraft:observer[facing=east]", "x"));
        assertEquals("minecraft:observer[facing=east]", flip("minecraft:observer[facing=east]", "z"));
        assertEquals("minecraft:observer[facing=south]", flip("minecraft:observer[facing=north]", "z"));
        assertEquals("minecraft:observer[facing=down]", flip("minecraft:observer[facing=up]", "y"));
    }

    @Test
    void logsLieDownTheOtherWayAfterAQuarterTurn() {
        assertEquals("minecraft:oak_log[axis=z]", turn("minecraft:oak_log[axis=x]", 1));
        assertEquals("minecraft:oak_log[axis=x]", turn("minecraft:oak_log[axis=x]", 2));
        assertEquals("minecraft:oak_log[axis=y]", turn("minecraft:oak_log[axis=y]", 1));
        assertEquals("minecraft:oak_log[axis=x]", flip("minecraft:oak_log[axis=x]", "xz"));
    }

    @Test
    void cornerStairsKeepTheirShapeWhenTurnedAndSwapItWhenMirrored() {
        String corner = "minecraft:oak_stairs[facing=north,half=bottom,shape=inner_left,waterlogged=false]";
        assertEquals("minecraft:oak_stairs[facing=east,half=bottom,shape=inner_left,waterlogged=false]", turn(corner, 1));
        assertEquals("minecraft:oak_stairs[facing=north,half=bottom,shape=inner_right,waterlogged=false]", flip(corner, "x"));
        assertEquals("minecraft:oak_stairs[facing=south,half=bottom,shape=inner_right,waterlogged=false]", flip(corner, "z"));
        assertEquals("minecraft:oak_stairs[facing=north,half=top,shape=inner_left,waterlogged=false]", flip(corner, "y"));
        assertEquals(turn(corner, 2), flip(corner, "xz"), "mirroring both ways is half a turn");
    }

    @Test
    void slabsAndTrapdoorsTurnUpsideDown() {
        assertEquals("minecraft:oak_slab[type=top]", flip("minecraft:oak_slab[type=bottom]", "y"));
        assertEquals("minecraft:oak_slab[type=double]", flip("minecraft:oak_slab[type=double]", "y"));
        assertEquals("minecraft:oak_slab[type=bottom]", flip("minecraft:oak_slab[type=bottom]", "xz"));
        assertEquals("minecraft:oak_trapdoor[facing=east,half=bottom]", flip("minecraft:oak_trapdoor[facing=east,half=top]", "y"));
    }

    @Test
    void doorsStayUsable() {
        String door = "minecraft:oak_door[facing=east,half=lower,hinge=left,open=false,powered=false]";
        assertEquals("minecraft:oak_door[facing=west,half=lower,hinge=right,open=false,powered=false]", flip(door, "x"));
        assertEquals("minecraft:oak_door[facing=east,half=upper,hinge=left,open=false,powered=false]", flip(door, "y"));
        assertEquals("minecraft:oak_door[facing=south,half=lower,hinge=left,open=false,powered=false]", turn(door, 1));
    }

    @Test
    void doubleChestsStayJoinedWhenMirrored() {
        assertEquals("minecraft:chest[facing=north,type=right]", flip("minecraft:chest[facing=north,type=left]", "x"));
        assertEquals("minecraft:chest[facing=north,type=single]", flip("minecraft:chest[facing=north,type=single]", "x"));
        assertEquals("minecraft:chest[facing=west,type=left]", turn("minecraft:chest[facing=south,type=left]", 1));
    }

    @Test
    void railsFollowTheirCurve() {
        assertEquals("minecraft:rail[shape=east_west]", turn("minecraft:rail[shape=north_south]", 1));
        assertEquals("minecraft:rail[shape=south_west]", turn("minecraft:rail[shape=south_east]", 1));
        assertEquals("minecraft:rail[shape=north_west]", turn("minecraft:rail[shape=south_west]", 1));
        assertEquals("minecraft:rail[shape=ascending_south]", turn("minecraft:rail[shape=ascending_east]", 1));
        assertEquals("minecraft:rail[shape=south_west]", flip("minecraft:rail[shape=south_east]", "x"));
        assertEquals("minecraft:rail[shape=north_east]", flip("minecraft:rail[shape=south_east]", "z"));
    }

    @Test
    void connectionsMoveToTheNewSide() {
        assertEquals("minecraft:redstone_wire[east=up,north=none,power=3,south=side,west=none]",
                turn("minecraft:redstone_wire[east=side,north=up,power=3,south=none,west=none]", 1));
        assertEquals("minecraft:cobblestone_wall[east=none,north=tall,south=none,up=true,west=low]",
                flip("minecraft:cobblestone_wall[east=low,north=tall,south=none,up=true,west=none]", "x"));
        assertEquals("minecraft:cobblestone_wall[east=none,north=none,south=none,up=true,west=none]",
                flip("minecraft:cobblestone_wall[east=none,north=none,south=none,up=true,west=none]", "y"),
                "a wall's up is its post, not a direction");
        assertEquals("minecraft:brown_mushroom_block[down=true,east=false,north=true,south=false,up=false,west=false]",
                flip("minecraft:brown_mushroom_block[down=false,east=false,north=true,south=false,up=true,west=false]", "y"));
    }

    @Test
    void signsKeepTheirAngle() {
        assertEquals("minecraft:oak_sign[rotation=5]", turn("minecraft:oak_sign[rotation=1]", 1));
        assertEquals("minecraft:oak_sign[rotation=1]", turn("minecraft:oak_sign[rotation=13]", 1));
        assertEquals("minecraft:oak_sign[rotation=12]", flip("minecraft:oak_sign[rotation=4]", "x"));
        assertEquals("minecraft:oak_sign[rotation=0]", flip("minecraft:oak_sign[rotation=0]", "x"));
        assertEquals("minecraft:oak_sign[rotation=8]", flip("minecraft:oak_sign[rotation=0]", "z"));
        assertEquals("minecraft:oak_sign[rotation=4]", flip("minecraft:oak_sign[rotation=4]", "z"));
    }

    @Test
    void thingsThatHangSitAndTheOtherWayRound() {
        assertEquals("minecraft:lever[face=ceiling,facing=north]", flip("minecraft:lever[face=floor,facing=north]", "y"));
        assertEquals("minecraft:lantern[hanging=true]", flip("minecraft:lantern[hanging=false]", "y"));
        assertEquals("minecraft:bell[attachment=floor,facing=north]", flip("minecraft:bell[attachment=ceiling,facing=north]", "y"));
        assertEquals("minecraft:pointed_dripstone[thickness=tip,vertical_direction=down]",
                flip("minecraft:pointed_dripstone[thickness=tip,vertical_direction=up]", "y"));
    }

    @Test
    void craftersAndShelvesFollow() {
        assertEquals("minecraft:crafter[orientation=east_up]", turn("minecraft:crafter[orientation=north_up]", 1));
        assertEquals("minecraft:crafter[orientation=up_south]", flip("minecraft:crafter[orientation=down_south]", "y"));
        assertEquals("minecraft:crafter[orientation=north_up]", flip("minecraft:crafter[orientation=north_up]", "y"));
        assertEquals("minecraft:oak_shelf[facing=north,side_chain=right]", flip("minecraft:oak_shelf[facing=north,side_chain=left]", "x"));
        assertEquals("minecraft:oak_shelf[facing=north,side_chain=center]", flip("minecraft:oak_shelf[facing=north,side_chain=center]", "x"));
    }

    /** A hopper cannot point up. Better to leave it as it was than to lose the block. */
    @Test
    void aStateTheGameDoesNotHaveIsNotUsed() {
        String hopper = "minecraft:hopper[enabled=true,facing=down]";
        assertEquals(hopper, StateTransform.apply(hopper, 0, false, true, false,
                candidate -> !candidate.contains("facing=up")));

        String side = "minecraft:hopper[enabled=true,facing=east]";
        assertEquals("minecraft:hopper[enabled=true,facing=west]", StateTransform.apply(side, 0, true, true, false,
                Set.of("minecraft:hopper[enabled=true,facing=west]")::contains));
    }

    @Test
    void fourQuarterTurnsChangeNothing() {
        for (String state : new String[]{
                "minecraft:oak_stairs[facing=north,half=bottom,shape=outer_right,waterlogged=true]",
                "minecraft:rail[shape=ascending_north]", "minecraft:rail[shape=north_east]",
                "minecraft:oak_sign[rotation=11]", "minecraft:crafter[orientation=up_west]",
                "minecraft:vine[east=true,north=false,south=false,up=true,west=true]"}) {
            String turned = state;
            for (int i = 0; i < 4; i++) {
                turned = turn(turned, 1);
            }
            assertEquals(state, turned);
            assertEquals(turn(turn(state, 1), 1), turn(state, 2));
            for (String axis : new String[]{"x", "y", "z"}) {
                assertEquals(state, flip(flip(state, axis), axis), axis);
            }
        }
    }
}
