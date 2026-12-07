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

package com.ohhapple.carpetplus.CustomRecipes;

import net.minecraft.core.Holder;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.HolderSet;
import net.minecraft.resources.ResourceKey;
import net.minecraft.tags.TagKey;
import net.minecraft.world.item.crafting.Recipe;
import net.minecraft.world.item.crafting.RecipeHolder;
import net.minecraft.world.item.crafting.RecipeMap;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

public final class RecipeMapFactory {
    private RecipeMapFactory() {
    }

    public static RecipeMap create(Collection<RecipeHolder<?>> holders) {
        return RecipeMap.create(new RecipeHolderLookup(holders));
    }

    private static final class RecipeHolderLookup implements HolderLookup<Recipe<?>> {
        private final List<Holder.Reference<Recipe<?>>> elements;
        private final Map<ResourceKey<Recipe<?>>, Holder.Reference<Recipe<?>>> byKey;

        private RecipeHolderLookup(Collection<RecipeHolder<?>> holders) {
            List<Holder.Reference<Recipe<?>>> elements = new ArrayList<>(holders.size());
            Map<ResourceKey<Recipe<?>>, Holder.Reference<Recipe<?>>> byKey = new LinkedHashMap<>(holders.size());

            for (RecipeHolder<?> holder : holders) {
                Holder.Reference<Recipe<?>> reference = new RecipeReference(this, holder.id(), holder.value());
                elements.add(reference);
                byKey.put(holder.id(), reference);
            }

            this.elements = List.copyOf(elements);
            this.byKey = Map.copyOf(byKey);
        }

        @Override
        public Optional<Holder.Reference<Recipe<?>>> get(ResourceKey<Recipe<?>> key) {
            return Optional.ofNullable(this.byKey.get(key));
        }

        @Override
        public Optional<HolderSet.Named<Recipe<?>>> get(TagKey<Recipe<?>> tag) {
            return Optional.empty();
        }

        @Override
        public Stream<Holder.Reference<Recipe<?>>> listElements() {
            return this.elements.stream();
        }

        @Override
        public Stream<HolderSet.Named<Recipe<?>>> listTags() {
            return Stream.empty();
        }
    }

    private static final class RecipeReference extends Holder.Reference<Recipe<?>> {
        private RecipeReference(
                HolderLookup<Recipe<?>> owner,
                ResourceKey<Recipe<?>> key,
                Recipe<?> recipe
        ) {
            super(Holder.Reference.Type.STAND_ALONE, owner, key, recipe);
        }
    }
}
