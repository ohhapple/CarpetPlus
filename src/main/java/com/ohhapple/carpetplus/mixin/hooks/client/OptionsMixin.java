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

package com.ohhapple.carpetplus.mixin.hooks.client;

import com.ohhapple.carpetplus.client.CarpetPLUSClient;
import com.ohhapple.carpetplus.client.OptionsAccessor;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Options;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.Arrays;

@Mixin(Options.class)
public abstract class OptionsMixin implements OptionsAccessor {
    @Shadow
    @Final
    @Mutable
    private KeyMapping[] keyMappings;

    @Inject(method = "load", at = @At("HEAD"))
    private void carpetplus$registerRuleMenuKey(CallbackInfo callbackInfo) {
        CarpetPLUSClient.registerRuleMenuKey((Options) (Object) this);
    }

    @Override
    public void carpetplus$appendKeyMapping(KeyMapping keyMapping) {
        for (KeyMapping existing : this.keyMappings) {
            if (existing.getName().equals(keyMapping.getName())) {
                return;
            }
        }
        KeyMapping[] updated = Arrays.copyOf(this.keyMappings, this.keyMappings.length + 1);
        updated[updated.length - 1] = keyMapping;
        this.keyMappings = updated;
    }
}
