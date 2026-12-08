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

package com.ohhapple.carpetplus.client;

import com.ohhapple.carpetplus.network.PLUS_PayloadManager;
import com.ohhapple.carpetplus.network.payloads.cp.modlist.ClientModInfo;
import com.ohhapple.carpetplus.network.payloads.cp.modlist.ClientModInventoryC2SPayload;
import com.ohhapple.carpetplus.network.payloads.handshake.HandShakeC2SPayload;
import com.ohhapple.carpetplus.rules.CarpetRuleClientState;
import com.ohhapple.carpetplus.rules.CarpetRuleScreen;
import com.ohhapple.carpetplus.settings.CarpetPlusSettings;
import com.ohhapple.carpetplus.utils.IdentifierUtil;
import com.ohhapple.carpetplus.utils.MinecraftClientUtil;
import com.ohhapple.carpetplus.utils.NetworkUtil;
import com.ohhapple.carpetplus.utils.music.MusicChannelClientState;
import com.ohhapple.carpetplus.utils.music.MusicQueue;
import com.ohhapple.carpetplus.utils.music.SongManager;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.loader.api.FabricLoader;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.player.LocalPlayer;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

import java.util.Comparator;
import java.util.List;

public class CarpetPLUSClient implements ClientModInitializer {
    private static final String MOD_ID = "carpetplus";
    public static final String fancyName = "CarpetPlus";
    public static final String name = getModId();
    public static Minecraft minecraftClient;
    public static final Logger LOGGER = LogManager.getLogger(fancyName);
    public static LocalPlayer player;
    private static String version;
    private static final KeyMapping.Category RULE_MENU_CATEGORY =
            KeyMapping.Category.register(IdentifierUtil.of(MOD_ID, "rules"));
    private static KeyMapping openRuleMenuKey;
    private boolean modInventorySent;
    private static final CarpetPLUSClient PLUS_CLIENT_INSTANCE = new CarpetPLUSClient();

    @Override
    public void onInitializeClient() {
        version = FabricLoader.getInstance().getModContainer(MOD_ID).orElseThrow(RuntimeException::new).getMetadata().getVersion().getFriendlyString();
        minecraftClient = Minecraft.getInstance();
        PLUS_PayloadManager.registerPayloads();
        SongManager.initialize();
    }

    public static CarpetPLUSClient getInstance() {
        return PLUS_CLIENT_INSTANCE;
    }

    public static String getModId() {
        return MOD_ID;
    }

    public static String getVersion() {
        return version;
    }

    public void onGameJoin() {
        modInventorySent = false;
        player = MinecraftClientUtil.getCurrentPlayer();
        NetworkUtil.sendC2SPacket(player, HandShakeC2SPayload.create(version, player.getUUID()), NetworkUtil.SendMode.FORCE);
    }

    public void sendModInventory() {
        if (modInventorySent || player == null) {
            return;
        }
        if (!NetworkUtil.isServerPacketSupported(
                PLUS_PayloadManager.PacketId.CP_MOD_INVENTORY_C2S.getId())) {
            modInventorySent = true;
            return;
        }
        List<ClientModInfo> mods = FabricLoader.getInstance().getAllMods().stream()
                .map(modContainer -> new ClientModInfo(
                        modContainer.getMetadata().getId(),
                        modContainer.getMetadata().getVersion().getFriendlyString(),
                        modContainer.getMetadata().getType(),
                        modContainer.getContainingMod()
                                .map(parent -> parent.getMetadata().getId())
                                .orElse("")
                ))
                .sorted(Comparator.comparing(ClientModInfo::id)
                        .thenComparing(ClientModInfo::version)
                        .thenComparing(ClientModInfo::parentId))
                .toList();
        NetworkUtil.sendC2SPacket(player,
                ClientModInventoryC2SPayload.create(player.getUUID(), mods),
                NetworkUtil.SendMode.NEED_SUPPORT);
        modInventorySent = true;
    }

    public void onDisconnect() {
        modInventorySent = false;
        NetworkUtil.setServerSupport(false);
        CarpetPlusSettings.setSyncedAmethystShardMusicChannel(null);
        CarpetRuleClientState.clear();
        MusicChannelClientState.clear();
        MusicQueue.clearAndStop();
    }

    public void onClientTick() {
        ensureRuleMenuKey();
        CarpetRuleClientState.tick();
        if (openRuleMenuKey == null) {
            return;
        }
        while (openRuleMenuKey.consumeClick()) {
            CarpetRuleScreen.open();
        }
    }

    private void ensureRuleMenuKey() {
        if (minecraftClient.options == null) {
            return;
        }
        registerRuleMenuKey(minecraftClient.options);
    }

    public static void registerRuleMenuKey(Options options) {
        if (openRuleMenuKey != null) {
            ((OptionsAccessor) options)
                    .carpetplus$appendKeyMapping(openRuleMenuKey);
            return;
        }
        openRuleMenuKey = new KeyMapping(
                "key.carpetplus.open_rule_menu",
                InputConstants.Type.KEYBOARD,
                InputConstants.KEY_V,
                RULE_MENU_CATEGORY
        );
        ((OptionsAccessor) options)
                .carpetplus$appendKeyMapping(openRuleMenuKey);
    }

}
