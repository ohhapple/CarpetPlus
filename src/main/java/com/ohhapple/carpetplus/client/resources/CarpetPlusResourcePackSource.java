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

package com.ohhapple.carpetplus.client.resources;

import net.fabricmc.api.EnvType;
import net.fabricmc.api.Environment;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.FilePackResources;
import net.minecraft.server.packs.PackLocationInfo;
import net.minecraft.server.packs.PackSelectionConfig;
import net.minecraft.server.packs.PathPackResources;
import net.minecraft.server.packs.repository.Pack;
import net.minecraft.server.packs.repository.PackCompatibility;
import net.minecraft.server.packs.repository.PackSource;
import net.minecraft.server.packs.repository.RepositorySource;
import net.minecraft.world.flag.FeatureFlagSet;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;

@Environment(EnvType.CLIENT)
public final class CarpetPlusResourcePackSource implements RepositorySource {
    public static final CarpetPlusResourcePackSource INSTANCE = new CarpetPlusResourcePackSource();
    private static final String MOD_ID = "carpetplus";
    private static final String PACK_ID = MOD_ID + ":resources";

    private CarpetPlusResourcePackSource() {
    }

    @Override
    public void loadPacks(Consumer<Pack> consumer) {
        FabricLoader loader = FabricLoader.getInstance();
        if (loader.isModLoaded("fabric-resource-loader-v1")
                || loader.isModLoaded("fabric-resource-loader-v0")) {
            return;
        }
        List<Path> rootPaths = loader.getModContainer(MOD_ID)
                .map(container -> container.getRootPaths())
                .orElse(List.of());
        Path root = findResourceRoot(rootPaths);
        if (root == null) {
            return;
        }

        Pack.ResourcesSupplier resources = Files.isDirectory(root)
                ? new PathPackResources.PathResourcesSupplier(root)
                : new FilePackResources.FileResourcesSupplier(root);
        PackLocationInfo location = new PackLocationInfo(
                PACK_ID,
                Component.literal("CarpetPlus"),
                PackSource.BUILT_IN,
                Optional.empty()
        );
        Pack.Metadata metadata = new Pack.Metadata(
                Component.literal("CarpetPlus resources"),
                PackCompatibility.COMPATIBLE,
                FeatureFlagSet.of(),
                List.of()
        );
        PackSelectionConfig selection = new PackSelectionConfig(
                true,
                Pack.Position.TOP,
                true
        );
        consumer.accept(new Pack(location, resources, metadata, selection));
    }

    private static Path findResourceRoot(List<Path> rootPaths) {
        for (Path root : rootPaths) {
            if (Files.isDirectory(root)
                    && Files.isRegularFile(root.resolve("assets/carpetplus/lang/zh_cn.json"))) {
                return root;
            }
        }
        for (Path root : rootPaths) {
            if (Files.isRegularFile(root)) {
                return root;
            }
        }
        return null;
    }
}
