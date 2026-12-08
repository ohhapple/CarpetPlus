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

import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.network.payloads.cp.rules.CarpetRuleRequestC2SPayload;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import net.minecraft.client.Minecraft;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class CarpetRuleClientState {
    private static volatile Map<String, CarpetRuleValue> values = Map.of();
    private static volatile String message = "";
    private static volatile boolean lastOperationSuccessful = true;
    private static volatile boolean receivedSnapshot;
    private static volatile int refreshDelayTicks;

    private CarpetRuleClientState() {
    }

    public static void update(List<CarpetRuleValue> newValues,
                              boolean successful, String newMessage,
                              boolean authoritative) {
        Map<String, CarpetRuleValue> updated = new HashMap<>();
        for (CarpetRuleValue value : newValues) {
            updated.put(key(value.managerId(), value.ruleName()), value);
        }
        values = Map.copyOf(updated);
        lastOperationSuccessful = successful;
        message = newMessage == null ? "" : newMessage;
        receivedSnapshot = authoritative;
    }

    public static void clear() {
        values = Map.of();
        message = "";
        lastOperationSuccessful = true;
        receivedSnapshot = false;
        refreshDelayTicks = 0;
    }

    public static String value(String managerId, String ruleName) {
        CarpetRuleValue value = values.get(key(managerId, ruleName));
        return value == null ? null : value.value();
    }

    public static CarpetRuleValue snapshot(String managerId, String ruleName) {
        return values.get(key(managerId, ruleName));
    }

    public static List<CarpetRuleValue> all() {
        return List.copyOf(values.values());
    }

    public static boolean hasValues() {
        return !values.isEmpty();
    }

    public static boolean hasReceivedSnapshot() {
        return receivedSnapshot;
    }

    public static String message() {
        return message;
    }

    public static boolean lastOperationSuccessful() {
        return lastOperationSuccessful;
    }

    public static boolean requestFromServer() {
        if (Minecraft.getInstance().player == null
                || !NetworkUtil.isServerPacketSupported(
                PLUS_PayloadManager.PacketId.CARPET_RULE_VALUES_S2C.getId())) {
            return false;
        }
        NetworkUtil.sendC2SPacket(
                Minecraft.getInstance().player,
                new CarpetRuleRequestC2SPayload(Minecraft.getInstance().player.getUUID()),
                NetworkUtil.SendMode.NEED_SUPPORT
        );
        return true;
    }

    public static void scheduleRefresh() {
        refreshDelayTicks = 5;
    }

    public static void tick() {
        int delay = refreshDelayTicks;
        if (delay <= 0) {
            return;
        }
        if (delay == 1) {
            refreshDelayTicks = 0;
            requestFromServer();
        } else {
            refreshDelayTicks = delay - 1;
        }
    }

    private static String key(String managerId, String ruleName) {
        return managerId + '\u0000' + ruleName;
    }
}
