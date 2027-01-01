package com.bayzyl.fabric;

import com.bayzyl.redstone.*;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.bayzyl.fabric.BayzylFabric.say;
import static com.bayzyl.fabric.Region.error;
import static com.mojang.brigadier.arguments.IntegerArgumentType.*;
import static net.minecraft.commands.Commands.*;

final class AuditCommands {
    private static final int PAGE_SIZE = 6;
    record Results(ResourceKey<Level> dimension, Region area, List<AuditFinding> findings, Map<Integer, AuditRepair> repairs) {}

    static LiteralArgumentBuilder<CommandSourceStack> tree(String name) {
        return literal(name).requires(hasPermission(LEVEL_GAMEMASTERS))
                .executes(c -> scan(c.getSource(), false, 1))
                .then(literal("suggest").executes(c -> scan(c.getSource(), true, 1))
                        .then(argument("page", integer(1)).executes(c -> scan(c.getSource(), true, getInteger(c, "page")))))
                .then(literal("page").then(argument("page", integer(1)).executes(c ->
                        page(c.getSource(), cached(c.getSource()).findings(), getInteger(c, "page"), false))))
                .then(literal("show").then(argument("number", integer(1)).executes(c -> show(c.getSource(), getInteger(c, "number")))))
                .then(literal("fix").then(argument("number", integer(1)).executes(c -> fix(c.getSource(), getInteger(c, "number")))))
                .then(literal("clear").executes(c -> {
                    BayzylFabric.session(c.getSource()).audit = null;
                    return say(c.getSource(), "Cleared your audit results.");
                }));
    }

    private static int scan(CommandSourceStack src, boolean advice, int number) throws CommandSyntaxException {
        BuilderSession session = BayzylFabric.session(src);
        Region area = session.selection(src.getLevel());
        var snap = FabricAuditCapture.capture(src.getLevel(), area);
        if (advice) return page(src, AuditAdvice.suggest(snap), number, true);
        var findings = RedstoneAuditService.standard().audit(snap);
        var repairs = new HashMap<Integer, AuditRepair>();
        for (int i = 0; i < findings.size(); i++) {
            int index = i + 1;
            AuditRepair.forFinding(snap, findings.get(i)).ifPresent(plan -> repairs.put(index, plan));
        }
        session.audit = new Results(src.getLevel().dimension(), area, findings, Map.copyOf(repairs));
        return page(src, findings, number, false);
    }

    private static Results cached(CommandSourceStack src) throws CommandSyntaxException {
        var results = BayzylFabric.session(src).audit;
        if (results == null || results.dimension != src.getLevel().dimension()) throw error("Run /redstoneaudit on this machine first.");
        return results;
    }

    private static AuditFinding result(Results results, int index) throws CommandSyntaxException {
        if (index > results.findings.size()) throw error("There is no finding numbered " + index + ".");
        return results.findings.get(index - 1);
    }

    private static int page(CommandSourceStack src, List<AuditFinding> findings, int page, boolean advice) throws CommandSyntaxException {
        int pages = Math.max(1, (findings.size() + PAGE_SIZE - 1) / PAGE_SIZE);
        if (page > pages) throw error("Choose a page from 1 to " + pages + ".");
        say(src, (advice ? "Design suggestions" : "Redstone audit findings") + " (" + findings.size() + "), page " + page + "/" + pages);
        for (int i = (page - 1) * PAGE_SIZE; i < Math.min(page * PAGE_SIZE, findings.size()); i++) {
            var f = findings.get(i);
            say(src, "#" + (i + 1) + " " + f.title() + " (" + f.position() + ") " +
                    (advice ? f.suggestion() : "[" + f.confidence() + "] /redstoneaudit show " + (i + 1)));
        }
        return findings.size();
    }

    private static int show(CommandSourceStack src, int index) throws CommandSyntaxException {
        var results = cached(src);
        var f = result(results, index);
        say(src, "#" + index + " " + f.title() + " (" + f.position() + "). " + f.pattern() + " " + f.suggestion());
        if (results.repairs.containsKey(index)) say(src, "Rotate this repeater with /redstoneaudit fix " + index + ".");
        if (src.getPlayer() != null) {
            var p = f.position();
            src.getLevel().sendParticles(src.getPlayer(), ParticleTypes.END_ROD, true, false,
                    p.x() + 0.5, p.y() + 0.7, p.z() + 0.5, 12, 0.22, 0.2, 0.22, 0.01);
        }
        return 1;
    }

    private static int fix(CommandSourceStack src, int index) throws CommandSyntaxException {
        Results results = cached(src);
        var finding = result(results, index);
        var original = results.repairs.get(index);
        if (original == null) throw error("This finding calls for a manual change. Use /redstoneaudit show " + index + ".");
        ServerLevel level = src.getLevel();
        BuilderSession session = BayzylFabric.session(src);
        if (!results.area.equals(session.selection(level))) throw error("The selection changed. Run /redstoneaudit again.");
        var current = FabricAuditCapture.capture(level, results.area);
        if (!AuditRepair.forFinding(current, finding).filter(original::equals).isPresent()) {
            throw error("The circuit changed. Run /redstoneaudit again.");
        }
        var p = original.position();
        BlockPos pos = new BlockPos(p.x(), p.y(), p.z());
        BlockState before = level.getBlockState(pos);
        if (!before.is(Blocks.REPEATER) || before.getValue(net.minecraft.world.level.block.state.properties.BlockStateProperties.LOCKED)) {
            throw error("The repeater changed or is locked. Run /redstoneaudit again.");
        }
        if (session.repair(level, pos, before) != 1) throw error("The repeater could not be rotated.");
        session.audit = null;
        return say(src, "Rotated the repeater at " + pos.toShortString() + ". Use /undo to restore it.");
    }
}
