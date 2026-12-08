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

import com.ohhapple.carpetplus.network.PLUS_CustomPayload;
import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.settings.CarpetPlusSettings;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.level.ServerPlayer;

import java.util.UUID;

public class CarpetRuleRequestC2SPayload extends PLUS_CustomPayload {
    private static final String ID =
            PLUS_PayloadManager.PacketId.CARPET_RULE_REQUEST_C2S.getId();
    private final UUID playerId;

    public CarpetRuleRequestC2SPayload(UUID playerId) {
        super(ID);
        this.playerId = playerId;
    }

    public CarpetRuleRequestC2SPayload(FriendlyByteBuf buffer) {
        super(ID);
        this.playerId = buffer.readUUID();
    }

    @Override
    protected void writeData(FriendlyByteBuf buffer) {
        buffer.writeUUID(this.playerId);
    }

    @Override
    public void handle() {
        ServerPlayer sender = NetworkUtil.getCurrentServerPlayer();
        if (sender == null) {
            return;
        }
        NetworkUtil.executeOnServerThread(() -> {
            if (!CarpetPlusSettings.CarpetPlusNetwork) {
                return;
            }
            ServerCarpetRuleValuesS2CPayload.sendTo(sender, true, "");
        });
    }
}
