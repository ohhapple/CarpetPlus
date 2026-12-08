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

package com.ohhapple.carpetplus.utils;

import com.ohhapple.carpetplus.network.payloads.cp.modlist.ClientModInfo;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class PlayerModListRegistry {
    private static final Map<UUID, Snapshot> MOD_LISTS = new ConcurrentHashMap<>();

    private PlayerModListRegistry() {
    }

    public static Snapshot update(UUID playerId, List<ClientModInfo> mods) {
        Snapshot snapshot = new Snapshot(mods);
        MOD_LISTS.put(playerId, snapshot);
        return snapshot;
    }

    public static Snapshot get(UUID playerId) {
        return MOD_LISTS.get(playerId);
    }

    public static void remove(UUID playerId) {
        MOD_LISTS.remove(playerId);
    }

    public static void clear() {
        MOD_LISTS.clear();
    }

    public record Snapshot(List<ClientModInfo> mods) {
        public Snapshot {
            mods = mods.stream()
                    .sorted(Comparator.comparing(ClientModInfo::id)
                            .thenComparing(ClientModInfo::version)
                            .thenComparing(ClientModInfo::parentId))
                    .toList();
        }

        public long builtInCount() {
            return this.mods.stream()
                    .filter(mod -> "builtin".equals(mod.type()))
                    .count();
        }

        public long nestedCount() {
            return this.mods.stream()
                    .filter(mod -> !"builtin".equals(mod.type()) && !mod.parentId().isBlank())
                    .count();
        }

        public long rootCount() {
            return this.mods.stream()
                    .filter(mod -> !"builtin".equals(mod.type()) && mod.parentId().isBlank())
                    .count();
        }

        public String details() {
            return String.join(", ", this.mods.stream()
                    .map(Snapshot::formatMod)
                    .toList());
        }

        private static String formatMod(ClientModInfo mod) {
            StringBuilder result = new StringBuilder()
                    .append(logSafe(mod.id()))
                    .append('@')
                    .append(logSafe(mod.version()))
                    .append('[')
                    .append(logSafe(mod.type()));
            if (!mod.parentId().isBlank()) {
                result.append(", parent=").append(logSafe(mod.parentId()));
            }
            return result.append(']').toString();
        }

        private static String logSafe(String value) {
            if (value == null || value.isBlank()) {
                return "";
            }
            StringBuilder result = new StringBuilder(value.length());
            for (int index = 0; index < value.length(); index++) {
                char character = value.charAt(index);
                result.append(Character.isISOControl(character) ? '?' : character);
            }
            return result.toString();
        }
    }
}
