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

package com.ohhapple.carpetplus.network.payloads.cp.music;

import com.ohhapple.carpetplus.network.PLUS_CustomPayload;
import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import com.ohhapple.carpetplus.utils.MinecraftServerUtil;
import com.ohhapple.carpetplus.utils.music.MusicChannelClientState;
import com.ohhapple.carpetplus.utils.music.MusicChannelManager;
import com.ohhapple.carpetplus.utils.music.MusicChannelMember;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.level.ServerPlayer;

import java.util.ArrayList;
import java.util.List;

public class ServerMusicChannelMembersS2CPayload extends PLUS_CustomPayload {
    private static final String ID =
            PLUS_PayloadManager.PacketId.MUSIC_CHANNEL_MEMBERS_S2C.getId();
    private final String channelId;
    private final List<MusicChannelMember> members;

    public ServerMusicChannelMembersS2CPayload(String channelId,
                                               List<MusicChannelMember> members) {
        super(ID);
        this.channelId = channelId == null ? "" : channelId;
        this.members = List.copyOf(members);
    }

    public ServerMusicChannelMembersS2CPayload(FriendlyByteBuf buffer) {
        super(ID);
        this.channelId = buffer.readUtf();
        int count = Math.min(256, Math.max(0, buffer.readVarInt()));
        List<MusicChannelMember> decoded = new ArrayList<>(count);
        for (int index = 0; index < count; index++) {
            decoded.add(new MusicChannelMember(
                    buffer.readUUID(),
                    buffer.readUtf(),
                    buffer.readBoolean()
            ));
        }
        this.members = List.copyOf(decoded);
    }

    @Override
    protected void writeData(FriendlyByteBuf buffer) {
        buffer.writeUtf(this.channelId);
        buffer.writeVarInt(this.members.size());
        for (MusicChannelMember member : this.members) {
            buffer.writeUUID(member.id());
            buffer.writeUtf(member.name());
            buffer.writeBoolean(member.owner());
        }
    }

    @Override
    public void handle() {
        NetworkUtil.executeOnClientThread(() ->
                MusicChannelClientState.updateMembers(this.channelId, this.members));
    }

    public static void sendTo(ServerPlayer player) {
        String channelId = MusicChannelManager.getCurrentChannelId(player.getUUID());
        NetworkUtil.sendS2CPacket(
                player,
                new ServerMusicChannelMembersS2CPayload(
                        channelId,
                        channelId == null
                                ? List.of()
                                : MusicChannelManager.memberSnapshot(channelId)
                ),
                NetworkUtil.SendMode.NEED_SUPPORT
        );
    }

    public static void sendToAll() {
        for (ServerPlayer player : MinecraftServerUtil.getOnlinePlayers()) {
            sendTo(player);
        }
    }
}
