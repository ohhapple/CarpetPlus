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

import net.fabricmc.api.EnvType;
import net.fabricmc.api.Environment;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.network.chat.Component;
import com.mojang.blaze3d.platform.InputConstants;

@Environment(EnvType.CLIENT)
public final class CarpetRuleValueEditScreen extends Screen {
    private static final int COLOR_TEXT = 0xFFF4F7FB;
    private static final int COLOR_MUTED = 0xFFA9B7C5;
    private static final int COLOR_PANEL = 0xF00B1118;

    private final CarpetRuleScreen parent;
    private final CarpetRuleData rule;
    private EditBox valueBox;

    public CarpetRuleValueEditScreen(CarpetRuleScreen parent, CarpetRuleData rule) {
        super(Component.literal("编辑规则值"));
        this.parent = parent;
        this.rule = rule;
    }

    @Override
    protected void init() {
        int panelWidth = Math.min(420, width - 30);
        int panelX = (width - panelWidth) / 2;
        int panelY = Math.max(30, height / 2 - 70);
        this.valueBox = new EditBox(this.font, panelX + 20, panelY + 48,
                panelWidth - 40, 20, Component.literal("规则值"));
        this.valueBox.setMaxLength(32767);
        this.valueBox.setValue(this.rule.currentValue());
        this.valueBox.setHint(Component.literal("输入新的规则值"));
        this.addRenderableWidget(this.valueBox);
        this.addRenderableWidget(Button.builder(
                        Component.literal("保存"),
                        button -> {
                            this.parent.applyEditedValue(this.rule, this.valueBox.getValue());
                            this.minecraft.setScreenAndShow(this.parent);
                        })
                .bounds(panelX + 20, panelY + 82, 90, 20)
                .build());
        this.addRenderableWidget(Button.builder(
                        Component.literal("取消"),
                        button -> this.minecraft.setScreenAndShow(this.parent))
                .bounds(panelX + 118, panelY + 82, 90, 20)
                .build());
        this.setInitialFocus(this.valueBox);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        int mouseX = graphics.mouseX();
        int mouseY = graphics.mouseY();
        float delta = graphics.partialTicks();
        int panelWidth = Math.min(420, width - 30);
        int panelX = (width - panelWidth) / 2;
        int panelY = Math.max(30, height / 2 - 70);
        graphics.fill(0, 0, width, height, 0xC004080D);
        graphics.fill(panelX, panelY, panelX + panelWidth, panelY + 122, COLOR_PANEL);
        graphics.text(this.font, this.rule.translatedName(),
                panelX + 20, panelY + 14, COLOR_TEXT, false);
        graphics.text(this.font, this.fit(this.rule.translatedDescription(), panelWidth - 40),
                panelX + 20, panelY + 29, COLOR_MUTED, false);
        super.extractRenderState(graphics);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == InputConstants.KEY_RETURN) {
            this.parent.applyEditedValue(this.rule, this.valueBox.getValue());
            this.minecraft.setScreenAndShow(this.parent);
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    private String fit(String text, int width) {
        if (text == null || text.isBlank()) {
            return "";
        }
        if (this.font.width(text) <= width) {
            return text;
        }
        return this.font.plainSubstrByWidth(text, Math.max(0, width - this.font.width("...")))
                + "...";
    }
}
