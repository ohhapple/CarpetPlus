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

package com.ohhapple.carpetplus.network.payloads.cp.rules;

import carpet.CarpetServer;
import carpet.CarpetSettings;
import carpet.api.settings.RuleHelper;
import carpet.utils.CommandHelper;
import com.ohhapple.carpetplus.network.PLUS_CustomPayload;
import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.rules.CarpetRuleClientState;
import com.ohhapple.carpetplus.rules.CarpetRuleOwner;
import com.ohhapple.carpetplus.rules.CarpetRuleValue;
import com.ohhapple.carpetplus.rules.CarpetRuleScreen;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.level.ServerPlayer;
import net.fabricmc.loader.api.FabricLoader;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public class ServerCarpetRuleValuesS2CPayload extends PLUS_CustomPayload {
    private static final String ID =
            PLUS_PayloadManager.PacketId.CARPET_RULE_VALUES_S2C.getId();
    private static final int MAX_RULE_COUNT = 8192;

    private final List<CarpetRuleValue> values;
    private final boolean successful;
    private final String message;
    private final boolean available;

    public ServerCarpetRuleValuesS2CPayload(List<CarpetRuleValue> values,
                                            boolean successful, String message,
                                            boolean available) {
        super(ID);
        this.values = List.copyOf(values);
        this.successful = successful;
        this.message = message == null ? "" : message;
        this.available = available;
    }

    public ServerCarpetRuleValuesS2CPayload(FriendlyByteBuf buffer) {
        super(ID);
        int count = Math.min(MAX_RULE_COUNT, Math.max(0, buffer.readVarInt()));
        List<CarpetRuleValue> decoded = new ArrayList<>(count);
        for (int index = 0; index < count; index++) {
            decoded.add(new CarpetRuleValue(
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    readStrings(buffer),
                    readStrings(buffer),
                    buffer.readBoolean(),
                    buffer.readBoolean(),
                    buffer.readBoolean()
            ));
        }
        this.values = List.copyOf(decoded);
        this.successful = buffer.readBoolean();
        this.message = buffer.readUtf();
        this.available = buffer.readBoolean();
    }

    @Override
    protected void writeData(FriendlyByteBuf buffer) {
        buffer.writeVarInt(this.values.size());
        for (CarpetRuleValue value : this.values) {
            buffer.writeUtf(value.managerId());
            buffer.writeUtf(value.managerName());
            buffer.writeUtf(value.moduleId());
            buffer.writeUtf(value.moduleName());
            buffer.writeUtf(value.ruleName());
            buffer.writeUtf(value.value());
            buffer.writeUtf(value.defaultValue());
            buffer.writeUtf(value.type());
            writeStrings(buffer, value.categories());
            writeStrings(buffer, value.options());
            buffer.writeBoolean(value.clientSide());
            buffer.writeBoolean(value.strict());
            buffer.writeBoolean(value.canEdit());
        }
        buffer.writeBoolean(this.successful);
        buffer.writeUtf(this.message);
        buffer.writeBoolean(this.available);
    }

    @Override
    public void handle() {
        NetworkUtil.executeOnClientThread(() -> {
            CarpetRuleClientState.update(
                    this.values, this.successful, this.message, this.available);
            CarpetRuleScreen.refreshOpenScreen();
        });
    }

    public static void sendTo(ServerPlayer player, boolean successful, String message) {
        CommandSourceStack source = player.createCommandSourceStack();
        if (!CommandHelper.canUseCommand(
                source, CarpetSettings.carpetCommandPermissionLevel)) {
            NetworkUtil.sendS2CPacket(
                    player,
                    new ServerCarpetRuleValuesS2CPayload(
                            List.of(), false, "没有查看 Carpet 规则的权限", false),
                    NetworkUtil.SendMode.NEED_SUPPORT
            );
            return;
        }
        NetworkUtil.sendS2CPacket(
                player,
                new ServerCarpetRuleValuesS2CPayload(
                        collectValues(), successful, message, true),
                NetworkUtil.SendMode.NEED_SUPPORT
        );
    }

    private static List<CarpetRuleValue> collectValues() {
        List<CarpetRuleValue> values = new ArrayList<>();
        CarpetServer.forEachManager(manager -> {
            String managerName = FabricLoader.getInstance()
                    .getModContainer(manager.identifier())
                    .map(container -> container.getMetadata().getName())
                    .orElse(manager.identifier());
            manager.getCarpetRules().forEach(rule -> {
                CarpetRuleOwner.Owner owner = CarpetRuleOwner.resolve(rule, manager);
                values.add(new CarpetRuleValue(
                        manager.identifier(),
                        managerName,
                        owner.id(),
                        owner.name(),
                        rule.name(),
                        RuleHelper.toRuleString(rule.value()),
                        RuleHelper.toRuleString(rule.defaultValue()),
                        rule.type().getSimpleName(),
                        List.copyOf(rule.categories()),
                        List.copyOf(rule.suggestions()),
                        rule.canBeToggledClientSide(),
                        rule.strict(),
                        !manager.locked()
                ));
            });
        });
        values.sort(Comparator.comparing(CarpetRuleValue::moduleName,
                        String.CASE_INSENSITIVE_ORDER)
                .thenComparing(CarpetRuleValue::managerId)
                .thenComparing(CarpetRuleValue::ruleName));
        return List.copyOf(values);
    }

    private static List<String> readStrings(FriendlyByteBuf buffer) {
        int count = Math.min(256, Math.max(0, buffer.readVarInt()));
        List<String> values = new ArrayList<>(count);
        for (int index = 0; index < count; index++) {
            values.add(buffer.readUtf());
        }
        return List.copyOf(values);
    }

    private static void writeStrings(FriendlyByteBuf buffer, List<String> values) {
        buffer.writeVarInt(values.size());
        for (String value : values) {
            buffer.writeUtf(value);
        }
    }
}
