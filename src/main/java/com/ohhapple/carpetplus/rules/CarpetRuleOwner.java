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

import carpet.api.settings.CarpetRule;
import carpet.api.settings.SettingsManager;
import net.fabricmc.loader.api.FabricLoader;
import net.fabricmc.loader.api.ModContainer;

import java.lang.reflect.Field;
import java.net.URISyntaxException;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.Optional;

public final class CarpetRuleOwner {
    private CarpetRuleOwner() {
    }

    public static Owner resolve(CarpetRule<?> rule, SettingsManager manager) {
        Class<?> declaringClass = declaringClass(rule);
        if (declaringClass != null) {
            Optional<Owner> declaringOwner = resolveClass(declaringClass);
            if (declaringOwner.isPresent()) {
                return declaringOwner.get();
            }
        }
        return resolveId(manager == null ? "" : manager.identifier());
    }

    private static Class<?> declaringClass(CarpetRule<?> rule) {
        try {
            // Carpet addons commonly register rules into the core manager.
            Field reflectedField = rule.getClass().getField("field");
            if (reflectedField.get(rule) instanceof Field declaringField) {
                return declaringField.getDeclaringClass();
            }
        } catch (ReflectiveOperationException | RuntimeException ignored) {
        }
        return null;
    }

    public static Owner resolveManager(SettingsManager manager) {
        return resolveId(manager.identifier());
    }

    private static Optional<Owner> resolveClass(Class<?> sourceClass) {
        String resource = sourceClass.getName().replace('.', '/') + ".class";
        return FabricLoader.getInstance().getAllMods().stream()
                .filter(container -> container.findPath(resource).isPresent())
                .findFirst()
                .map(CarpetRuleOwner::fromContainer)
                .or(() -> resolveByPackage(sourceClass))
                .or(() -> resolveByCodeSource(sourceClass));
    }

    private static Optional<Owner> resolveByPackage(Class<?> sourceClass) {
        String packageName = sourceClass.getPackageName();
        return FabricLoader.getInstance().getAllMods().stream()
                .filter(container -> {
                    String id = container.getMetadata().getId();
                    return packageName.equals(id)
                            || packageName.startsWith(id + ".");
                })
                .findFirst()
                .map(CarpetRuleOwner::fromContainer);
    }

    private static Optional<Owner> resolveByCodeSource(Class<?> sourceClass) {
        Path codeSource = codeSource(sourceClass);
        if (codeSource == null) {
            return Optional.empty();
        }
        // Development class output and mod resources are sibling roots.
        return FabricLoader.getInstance().getAllMods().stream()
                .filter(container -> commonPathLength(
                        codeSource, container) > 1)
                .max(Comparator.comparingInt(
                        container -> codeSourceScore(codeSource, container)))
                .map(CarpetRuleOwner::fromContainer);
    }

    private static Path codeSource(Class<?> sourceClass) {
        try {
            if (sourceClass.getProtectionDomain().getCodeSource() == null) {
                return null;
            }
            return Path.of(sourceClass.getProtectionDomain()
                            .getCodeSource().getLocation().toURI())
                    .toAbsolutePath().normalize();
        } catch (URISyntaxException | RuntimeException ignored) {
            return null;
        }
    }

    private static int commonPathLength(Path codeSource, ModContainer container) {
        return container.getRootPaths().stream()
                .mapToInt(path -> commonPathLength(
                        codeSource, path.toAbsolutePath().normalize()))
                .max()
                .orElse(0);
    }

    private static int codeSourceScore(Path codeSource, ModContainer container) {
        Path resourcesMain = Path.of("resources", "main");
        boolean developmentClasses = codeSource.endsWith(
                Path.of("classes", "java", "main"));
        return container.getRootPaths().stream()
                .map(path -> path.toAbsolutePath().normalize())
                .mapToInt(rootPath -> {
                    int score = commonPathLength(codeSource, rootPath);
                    if (codeSource.equals(rootPath)) {
                        return score + 200_000;
                    }
                    if (developmentClasses && rootPath.endsWith(resourcesMain)) {
                        return score + 100_000;
                    }
                    return score;
                })
                .max()
                .orElse(0);
    }

    private static int commonPathLength(Path first, Path second) {
        Path common = first;
        while (common != null && !second.startsWith(common)) {
            common = common.getParent();
        }
        return common == null ? 0 : common.toString().length();
    }

    private static Owner resolveId(String id) {
        return FabricLoader.getInstance().getModContainer(id)
                .map(CarpetRuleOwner::fromContainer)
                .orElseGet(() -> new Owner(id, id));
    }

    private static Owner fromContainer(ModContainer container) {
        return new Owner(
                container.getMetadata().getId(),
                container.getMetadata().getName()
        );
    }

    public record Owner(String id, String name) {
        public Owner {
            id = id == null ? "" : id;
            name = name == null || name.isBlank() ? id : name;
        }
    }
}
