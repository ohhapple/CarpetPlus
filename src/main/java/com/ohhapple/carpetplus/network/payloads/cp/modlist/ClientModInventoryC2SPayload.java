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

package com.ohhapple.carpetplus.network.payloads.cp.modlist;

import com.ohhapple.carpetplus.network.PLUS_CustomPayload;
import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.settings.ohhappleinit;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import com.ohhapple.carpetplus.utils.PlayerModListRegistry;
import com.ohhapple.carpetplus.utils.PlayerUtil;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.level.ServerPlayer;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class ClientModInventoryC2SPayload extends PLUS_CustomPayload {
    private static final String ID =
            PLUS_PayloadManager.PacketId.CP_MOD_INVENTORY_C2S.getId();
    private static final int MAX_MOD_COUNT = 4096;

    private final UUID playerId;
    private final List<ClientModInfo> mods;

    public ClientModInventoryC2SPayload(UUID playerId, List<ClientModInfo> mods) {
        super(ID);
        this.playerId = playerId;
        this.mods = List.copyOf(mods);
    }

    public ClientModInventoryC2SPayload(FriendlyByteBuf buffer) {
        super(ID);
        this.playerId = buffer.readUUID();
        int count = Math.min(MAX_MOD_COUNT, Math.max(0, buffer.readVarInt()));
        List<ClientModInfo> decoded = new ArrayList<>(count);
        for (int index = 0; index < count; index++) {
            decoded.add(new ClientModInfo(
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf(),
                    buffer.readUtf()
            ));
        }
        this.mods = List.copyOf(decoded);
    }

    @Override
    protected void writeData(FriendlyByteBuf buffer) {
        buffer.writeUUID(this.playerId);
        buffer.writeVarInt(this.mods.size());
        for (ClientModInfo mod : this.mods) {
            buffer.writeUtf(mod.id());
            buffer.writeUtf(mod.version());
            buffer.writeUtf(mod.type());
            buffer.writeUtf(mod.parentId());
        }
    }

    @Override
    public void handle() {
        NetworkUtil.executeOnServerThread(() -> {
            ServerPlayer player = PlayerUtil.getServerPlayerEntity(this.playerId);
            if (player == null) {
                return;
            }
            PlayerModListRegistry.Snapshot snapshot =
                    PlayerModListRegistry.update(player.getUUID(), this.mods);
            ohhappleinit.LOGGER.info(
                    "{} mod inventory: total={}, builtin={}, root={}, nested={}; mods: {}",
                    PlayerUtil.getName(player),
                    snapshot.mods().size(),
                    snapshot.builtInCount(),
                    snapshot.rootCount(),
                    snapshot.nestedCount(),
                    snapshot.details()
            );
        });
    }

    public static ClientModInventoryC2SPayload create(UUID playerId,
                                                       List<ClientModInfo> mods) {
        return new ClientModInventoryC2SPayload(playerId, mods);
    }
}
