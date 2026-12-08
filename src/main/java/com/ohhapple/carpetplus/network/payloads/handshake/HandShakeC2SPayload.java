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

package com.ohhapple.carpetplus.network.payloads.handshake;

import com.ohhapple.carpetplus.CarpetPlus;
import com.ohhapple.carpetplus.network.PLUS_CustomPayload;
import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.network.payloads.cp.music.ServerMusicChannelListS2CPayload;
import com.ohhapple.carpetplus.network.payloads.cp.music.ServerMusicChannelMembersS2CPayload;
import com.ohhapple.carpetplus.network.payloads.cp.music.ServerMusicChannelStateS2CPayload;
import com.ohhapple.carpetplus.settings.ohhappleinit;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import com.ohhapple.carpetplus.utils.PlayerUtil;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.level.ServerPlayer;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

public class HandShakeC2SPayload extends PLUS_CustomPayload {
    private static final String ID = PLUS_PayloadManager.PacketId.HANDSHAKE_C2S.getId();
    private final String modVersion;
    private final UUID playerUuid;
    private final Set<String> supportedPackets;

    public HandShakeC2SPayload(String modVersion, UUID playerUuid, Set<String> supportedPackets) {
        super(ID);
        this.modVersion = modVersion;
        this.playerUuid = playerUuid;
        this.supportedPackets = supportedPackets;
    }

    public HandShakeC2SPayload(FriendlyByteBuf buf) {
        super(ID);

        this.modVersion = buf.readUtf();
        this.playerUuid = buf.readUUID();
        int packetCount = buf.readVarInt();
        this.supportedPackets = new HashSet<>();

        for (int i = 0; i < packetCount; i++) {
            this.supportedPackets.add(buf.readUtf());
        }
    }

    @Override
    protected void writeData(FriendlyByteBuf buf) {
        buf.writeUtf(this.modVersion);
        buf.writeUUID(this.playerUuid);
        buf.writeVarInt(this.supportedPackets.size());

        for (String packetId : this.supportedPackets) {
            buf.writeUtf(packetId);
        }
    }

    @Override
    public void handle() {
        NetworkUtil.executeOnServerThread(() -> {
            ServerPlayer player = PlayerUtil.getServerPlayerEntity(this.playerUuid);
            String playerName = player != null ? PlayerUtil.getName(player) : "Unknown Player";

            if (this.modVersion.equals(CarpetPlus.getVersion())) {
                ohhappleinit.LOGGER.info("{} joined with matched carpetplus v{}", playerName, this.modVersion);
            } else {
                ohhappleinit.LOGGER.info("{} joined with mismatched carpetplus version (client: v{}, server: v{})", playerName, this.modVersion, CarpetPlus.getVersion());
            }

            NetworkUtil.setClientSupportedPackets(this.playerUuid, this.supportedPackets);
            NetworkUtil.addSupportClient(this.playerUuid);

            if (player != null) {
                ohhappleinit.getInstance().sendS2CPacketOnHandShake(player);
                ServerMusicChannelStateS2CPayload.sendTo(player);
                ServerMusicChannelListS2CPayload.sendTo(player);
                ServerMusicChannelMembersS2CPayload.sendTo(player);
            } else {
                ohhappleinit.LOGGER.warn("Could not find player entity for UUID: {}", this.playerUuid);
            }
        });
    }

    public static HandShakeC2SPayload create(String modVersion, UUID playerUuid) {
        Set<String> supportedPackets = NetworkUtil.getLocalSupportedPackets();
        return new HandShakeC2SPayload(modVersion, playerUuid, supportedPackets);
    }
}
