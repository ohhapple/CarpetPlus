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

package com.ohhapple.carpetplus.mixin;

import com.ohhapple.carpetplus.settings.CarpetPlusSettings;
import net.minecraft.world.item.ItemInstance;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ItemInstance.class)
public interface ItemInstanceMixin {
    @Inject(method = "getMaxStackSize", at = @At("RETURN"), cancellable = true)
    private void carpetplus$overrideConfiguredStackSizes(
            CallbackInfoReturnable<Integer> callbackInfo) {
        if (!((Object) this instanceof ItemStack self)) {
            return;
        }
        if (CarpetPlusSettings.StackablePotion != 1
                && (self.is(Items.POTION)
                || self.is(Items.SPLASH_POTION)
                || self.is(Items.LINGERING_POTION))) {
            callbackInfo.setReturnValue(CarpetPlusSettings.StackablePotion);
            return;
        }
        if (CarpetPlusSettings.StackableEnchantedBook != 1
                && self.is(Items.ENCHANTED_BOOK)) {
            callbackInfo.setReturnValue(CarpetPlusSettings.StackableEnchantedBook);
            return;
        }
        if (CarpetPlusSettings.StackableTotemOfUndying != 1
                && self.is(Items.TOTEM_OF_UNDYING)) {
            callbackInfo.setReturnValue(CarpetPlusSettings.StackableTotemOfUndying);
            return;
        }
        if (CarpetPlusSettings.StackableMilkBucket != 1
                && self.is(Items.MILK_BUCKET)) {
            callbackInfo.setReturnValue(CarpetPlusSettings.StackableMilkBucket);
        }
    }
}
