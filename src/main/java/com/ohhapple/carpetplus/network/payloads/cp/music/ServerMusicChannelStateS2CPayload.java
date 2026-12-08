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
import com.ohhapple.carpetplus.settings.CarpetPlusSettings;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import com.ohhapple.carpetplus.utils.MinecraftServerUtil;
import com.ohhapple.carpetplus.utils.music.MusicChannelClientState;
import com.ohhapple.carpetplus.utils.music.MusicQueue;
import com.ohhapple.carpetplus.utils.music.MusicSearchScreen;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.server.level.ServerPlayer;

public class ServerMusicChannelStateS2CPayload extends PLUS_CustomPayload {
    private static final String ID =
            PLUS_PayloadManager.PacketId.MUSIC_CHANNEL_STATE_S2C.getId();
    private final boolean enabled;

    public ServerMusicChannelStateS2CPayload(boolean enabled) {
        super(ID);
        this.enabled = enabled;
    }

    public ServerMusicChannelStateS2CPayload(FriendlyByteBuf buffer) {
        super(ID);
        this.enabled = buffer.readBoolean();
    }

    @Override
    protected void writeData(FriendlyByteBuf buffer) {
        buffer.writeBoolean(this.enabled);
    }

    @Override
    public void handle() {
        NetworkUtil.executeOnClientThread(() -> {
            CarpetPlusSettings.setSyncedAmethystShardMusicChannel(this.enabled);
            if (!this.enabled) {
                MusicChannelClientState.clear();
                MusicQueue.clearAndStop();
                MusicSearchScreen.closeOpenScreen();
            }
        });
    }

    public static void sendTo(ServerPlayer player) {
        NetworkUtil.sendS2CPacket(
                player,
                new ServerMusicChannelStateS2CPayload(
                        CarpetPlusSettings.AmethystShardMusicChannel),
                NetworkUtil.SendMode.NEED_SUPPORT
        );
    }

    public static void sendToAll() {
        for (ServerPlayer player : MinecraftServerUtil.getOnlinePlayers()) {
            sendTo(player);
        }
    }
}
