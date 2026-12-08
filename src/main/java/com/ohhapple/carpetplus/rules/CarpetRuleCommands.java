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

package com.ohhapple.carpetplus.rules;

import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;

public final class CarpetRuleCommands {
    private CarpetRuleCommands() {
    }

    public static boolean set(String managerId, String ruleName, String value) {
        return send(managerId + ' ' + ruleName + ' ' + quoted(value));
    }

    public static boolean setDefault(String managerId, String ruleName, String value) {
        return send(managerId + " setDefault " + ruleName + ' ' + quoted(value));
    }

    public static boolean removeDefault(String managerId, String ruleName) {
        return send(managerId + " removeDefault " + ruleName);
    }

    private static boolean send(String command) {
        LocalPlayer player = Minecraft.getInstance().player;
        if (player == null || player.connection == null || command.isBlank()) {
            return false;
        }
        player.connection.sendCommand(command);
        CarpetRuleClientState.scheduleRefresh();
        return true;
    }

    private static String quoted(String value) {
        String safe = value == null ? "" : value;
        if (safe.indexOf(' ') < 0 && safe.indexOf('\t') < 0
                && safe.indexOf('"') < 0 && safe.indexOf('\\') < 0) {
            return safe;
        }
        return '"' + safe.replace("\\", "\\\\").replace("\"", "\\\"") + '"';
    }
}
