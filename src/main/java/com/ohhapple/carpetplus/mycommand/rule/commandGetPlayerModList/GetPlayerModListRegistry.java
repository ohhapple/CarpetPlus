/*
 * This file is part of the CarpetPlus project, licensed under the
 * GNU Lesser General Public License v3.0
 *
 * Copyright (C) 2026 ohhapple and contributors
 *
 * CarpetPlus is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Lesser General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * CarpetPlus is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Lesser General Public License for more details.
 *
 * You should have received a copy of the GNU Lesser General Public License
 * along with CarpetPlus. If not, see <https://www.gnu.org/licenses/>.
 */

package com.ohhapple.carpetplus.mycommand.rule.commandGetPlayerModList;

import carpet.utils.CommandHelper;
import com.mojang.brigadier.CommandDispatcher;
import com.ohhapple.carpetplus.settings.CarpetPlusSettings;
import com.ohhapple.carpetplus.utils.Layout;
import com.ohhapple.carpetplus.utils.PlayerModListRegistry;
import com.ohhapple.carpetplus.utils.PlayerUtil;
import com.ohhapple.carpetplus.utils.sendmessage.message;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.server.level.ServerPlayer;

public final class GetPlayerModListRegistry {
    private GetPlayerModListRegistry() {
    }

    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(
                Commands.literal("getPlayerModList")
                        .requires(CommandHelper.andRequirements(
                                CommandHelper.requireCondition(
                                        () -> CarpetPlusSettings.CarpetPlusNetwork),
                                CommandHelper.commandPermission(
                                        () -> CarpetPlusSettings.GetPlayerModList)))
                        .then(Commands.argument("player", EntityArgument.player())
                                .executes(ctx -> showModList(
                                        EntityArgument.getPlayer(ctx, "player"),
                                        ctx.getSource())))
                        .then(Commands.literal("help")
                                .executes(ctx -> help(ctx.getSource())))
        );
    }

    private static int showModList(ServerPlayer target, CommandSourceStack source) {
        PlayerModListRegistry.Snapshot snapshot =
                PlayerModListRegistry.get(target.getUUID());
        if (snapshot == null) {
            message.sendmessage(source, false, Layout.GRAY,
                    "尚未收到该玩家的模组列表，请确认客户端版本和网络规则");
            return 0;
        }
        message.sendmessage(source, false, Layout.GREEN,
                PlayerUtil.getName(target),
                " mods (" + snapshot.mods().size()
                        + ", builtin=" + snapshot.builtInCount()
                        + ", root=" + snapshot.rootCount()
                        + ", nested=" + snapshot.nestedCount() + "): ",
                snapshot.details());
        return 1;
    }

    private static int help(CommandSourceStack source) {
        message.sendmessage(source, false, Layout.GRAY,
                "/getPlayerModList <player> 获取玩家模组列表");
        return 1;
    }
}
