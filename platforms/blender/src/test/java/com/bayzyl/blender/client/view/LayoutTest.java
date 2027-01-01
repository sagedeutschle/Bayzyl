package com.bayzyl.blender.client.view;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class LayoutTest {
    @Test
    void hintsShareALineWhileTheyFit() {
        assertEquals(List.of("Drag an arrow   Pull a cube", "Hold right mouse"),
                Ui.pack(List.of("Drag an arrow", "Pull a cube", "Hold right mouse"), 28, String::length));
    }

    @Test
    void aHintIsOnlyBrokenWhenItIsLongerThanALine() {
        assertEquals(List.of("Esc", "to select drag", "to a block"),
                Ui.pack(List.of("Esc", "to select drag to a block"), 14, String::length));
        assertEquals(List.of("unbreakable", "word"), Ui.pack(List.of("unbreakable word"), 5, String::length));
        assertEquals(List.of(), Ui.pack(List.of(), 10, String::length));
    }

    @Test
    void panelsShrinkToLeaveTheWorldInViewButStayReadable() {
        assertEquals(2, BuildView.panelScale(4, 1920), "full HD at the automatic interface scale");
        assertEquals(3, BuildView.panelScale(6, 2560));
        assertEquals(2, BuildView.panelScale(2, 854), "the window the game first opens with");
        assertEquals(1, BuildView.panelScale(1, 1920), "never larger than the player's own choice");
    }
}
