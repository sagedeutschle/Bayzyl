package com.bayzyl;

import com.bayzyl.planning.CommandNames;
import com.bayzyl.security.CommandAccessPolicy;
import com.bayzyl.security.CommandCapability;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

final class BuilderGuideTest {
    private final CommandAccessPolicy policy = new CommandAccessPolicy();

    @Test void aliasesAndNamespacePreserveLeafPermissions() {
        for (var alias : CommandNames.ALIASES.entrySet()) {
            for (String action : List.of("preview", "apply", "status")) {
                var expected = policy.requiredCapability(alias.getValue(), new String[]{action});
                assertEquals(expected, policy.requiredCapability(alias.getKey(), new String[]{action}));
                assertEquals(expected, policy.requiredCapability("bayzyl", new String[]{alias.getKey(), action}));
            }
        }
        assertEquals(CommandCapability.EDIT, policy.requiredCapability("bayzyl", new String[]{"roadplanner", "apply"}));
        assertEquals(CommandCapability.USE, policy.requiredCapability("refit", new String[]{"preview", "oak", "poplar"}));
        assertEquals(CommandCapability.JAIL, policy.requiredCapability("bayzyl", new String[]{"jail", "Alex"}));
        assertEquals(CommandCapability.GENSTRUCTURE, policy.requiredCapability("bayzyl", new String[]{"brush", "structure"}));
        assertEquals(CommandCapability.ADMIN_MODE, policy.requiredCapability("bayzyl", new String[]{"bzltoggle", "admin"}));
    }

    @Test void offlineIndexContainsEveryRegisteredUsage() throws java.io.IOException {
        String index = java.nio.file.Files.readString(java.nio.file.Path.of("docs/plugin-commands.md"));
        for (var spec : CommandRegistry.getAllCommands()) {
            assertTrue(index.contains("`" + spec.usage() + "`"), spec.name());
        }
    }

    @Test void everydayWordsFindTheRightCommands() {
        for (String[] example : List.of(new String[]{"water plug", "leaktest"}, new String[]{"pink phrase", "bubu"},
                new String[]{"stairs", "refit"}, new String[]{"slope", "roadplan"}, new String[]{"wool", "vibrationmap"})) {
            var spec = CommandRegistry.getTopLevel().stream().filter(s -> s.name().equals(example[1])).findFirst().orElseThrow();
            assertTrue(CommandNames.matches(example[0], spec.name(), spec.description(), spec.usage()), example[0]);
        }
        assertFalse(CommandNames.matches("lava wool", "test", "water and lava", ""));
        assertEquals("roadplanner", CommandNames.display("roadplan"));
    }
}
