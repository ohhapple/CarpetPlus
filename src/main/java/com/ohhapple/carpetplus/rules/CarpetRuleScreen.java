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

import carpet.CarpetServer;
import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.EnvType;
import net.fabricmc.api.Environment;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.AbstractSelectionList;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.ObjectSelectionList;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Consumer;

@Environment(EnvType.CLIENT)
public final class CarpetRuleScreen extends Screen {
    private static final int ROW_HEIGHT = 46;
    private static final int INLINE_POPUP_ITEM_HEIGHT = 18;
    private static final int INLINE_POPUP_MAX_ITEMS = 8;
    private static final String CUSTOM_VALUE_OPTION = "\u0000carpetplus:custom";
    private static final int COLOR_TEXT = 0xFFF4F7FB;
    private static final int COLOR_MUTED = 0xFFA9B7C5;
    private static final int COLOR_DIM = 0xFF718191;
    private static final int COLOR_ACCENT = 0xFF5CB8FF;
    private static final int COLOR_PANEL = 0xF00B1118;
    private static final int COLOR_CONTENT = 0xC00C141C;
    private static final int COLOR_ROW_A = 0xC00D161E;
    private static final int COLOR_ROW_B = 0xC0121C24;
    private static final int COLOR_ROW_BORDER = 0x50304759;

    private List<CarpetRuleData> allRules = List.of();
    private List<ManagerTab> managers = List.of();
    private List<CategoryOption> categories = List.of();
    private String selectedManagerId = "";
    private String selectedCategoryId = "";
    private String query = "";
    private String status = "";
    private boolean statusError;

    private EditBox searchBox;
    private DropdownSelector managerDropdown;
    private DropdownSelector categoryDropdown;
    private AbstractWidget reloadButton;
    private RuleList ruleList;
    private RuleRow openRuleDropdown;
    private int inlineDropdownScroll;

    private int panelX;
    private int panelY;
    private int panelWidth;
    private int panelHeight;
    private int headerHeight;
    private int bodyY;
    private int bodyHeight;
    private int filterY;
    private int filterHeight;
    private int contentBottom;
    private int footerHeight;
    private int statusWidth;
    private boolean compact;

    public CarpetRuleScreen() {
        super(Component.literal("CarpetPlus 规则 GUI"));
    }

    public static void open() {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.player != null && minecraft.level != null
                && minecraft.gui.screen() == null) {
            minecraft.setScreenAndShow(new CarpetRuleScreen());
        }
    }

    public static void refreshOpenScreen() {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.gui.screen() instanceof CarpetRuleScreen screen) {
            screen.onServerValuesUpdated();
        }
    }

    @Override
    protected void init() {
        this.allRules = CarpetRuleData.collect();
        this.buildManagerTabs();
        this.calculateLayout();

        this.searchBox = new EditBox(this.font, 0, 0, 180, 18,
                Component.literal("搜索规则"));
        this.searchBox.setHint(Component.literal("搜索规则、翻译键、分类或值"));
        this.searchBox.setMaxLength(256);
        this.searchBox.setValue(this.query);
        this.searchBox.setResponder(value -> {
            this.query = value;
            this.rebuildRows(true);
        });
        this.addRenderableWidget(this.searchBox);

        this.reloadButton = this.addRenderableWidget(net.minecraft.client.gui.components.Button.builder(
                        Component.literal("刷新"),
                        button -> this.refreshFromServer())
                .bounds(0, 0, 44, 18)
                .build());

        this.ruleList = this.addRenderableWidget(new RuleList());
        this.managerDropdown = this.addRenderableWidget(new DropdownSelector(
                "模组",
                this.managers.stream()
                        .map(manager -> new DropdownOption(manager.id(), manager.name()))
                        .toList(),
                this.selectedManagerId,
                this::selectManager
        ));
        this.categoryDropdown = this.addRenderableWidget(new DropdownSelector(
                "分类",
                List.of(new DropdownOption("", "全部")),
                this.selectedCategoryId,
                this::selectCategory
        ));
        this.rebuildCategoryOptions();
        this.rebuildRows(true);
        this.layoutWidgets();
        this.ruleList.setSelected(null);
        this.minecraft.mouseHandler.releaseMouse();

        if (!CarpetRuleClientState.requestFromServer()) {
            this.status = "当前服务器不支持规则同步，显示本地规则值";
            this.statusError = true;
        } else if (!CarpetRuleClientState.hasValues()) {
            this.status = "正在从服务器同步规则值…";
            this.statusError = false;
        }
    }

    @Override
    public void resize(int width, int height) {
        super.resize(width, height);
        this.calculateLayout();
        this.layoutWidgets();
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor graphics) {
        graphics.fill(0, 0, this.width, this.height, 0xE004080D);
        graphics.fillGradient(0, 0, this.width, this.height, 0x3015222D, 0xE0020508);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        int mouseX = graphics.mouseX();
        int mouseY = graphics.mouseY();
        float delta = graphics.partialTicks();
        this.drawPanels(graphics);
        super.extractRenderState(graphics);
        this.drawRuleDropdown(graphics, mouseX, mouseY);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == InputConstants.KEY_ESCAPE
                && this.openRuleDropdown != null) {
            this.closeRuleDropdown();
            return true;
        }
        if (event.key() == InputConstants.KEY_ESCAPE
                && (this.managerDropdown.isOpen() || this.categoryDropdown.isOpen())) {
            this.managerDropdown.close();
            this.categoryDropdown.close();
            return true;
        }
        if (event.key() == InputConstants.KEY_RETURN && !this.searchBox.isFocused()) {
            RuleRow selected = this.ruleList.getSelected();
            if (selected != null && selected.rule.canEdit()) {
                this.openRuleDropdown(selected);
                return true;
            }
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (this.handleRuleDropdownClick(event)) {
            return true;
        }
        if (this.managerDropdown.handleClick(event)) {
            this.closeRuleDropdown();
            this.categoryDropdown.close();
            return true;
        }
        if (this.categoryDropdown.handleClick(event)) {
            this.closeRuleDropdown();
            this.managerDropdown.close();
            return true;
        }
        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY,
                                 double horizontal, double vertical) {
        if (this.handleRuleDropdownScroll(mouseX, mouseY, vertical)) {
            return true;
        }
        if (this.managerDropdown.handleScroll(mouseX, mouseY, vertical)) {
            return true;
        }
        if (this.categoryDropdown.handleScroll(mouseX, mouseY, vertical)) {
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, horizontal, vertical);
    }

    public void applyEditedValue(CarpetRuleData rule, String value) {
        this.sendValue(rule, value);
    }

    private void onServerValuesUpdated() {
        this.closeRuleDropdown();
        this.status = CarpetRuleClientState.message();
        this.statusError = !CarpetRuleClientState.lastOperationSuccessful();
        this.allRules = CarpetRuleData.collect();
        this.buildManagerTabs();
        this.refreshManagerOptions();
        this.rebuildCategoryOptions();
        this.rebuildRows();
    }

    private void calculateLayout() {
        int margin = Math.max(4, Math.min(8, this.width / 100));
        this.panelX = margin;
        this.panelY = margin;
        this.panelWidth = Math.max(260, this.width - margin * 2);
        this.panelHeight = Math.max(180, this.height - margin * 2);
        this.compact = this.panelWidth < 620 || this.panelHeight < 300;
        this.headerHeight = this.compact ? 28 : 32;
        this.bodyY = this.panelY + this.headerHeight;
        this.filterY = this.bodyY + 5;
        this.filterHeight = 22;
        this.footerHeight = 22;
        this.contentBottom = this.panelY + this.panelHeight - this.footerHeight;
        this.bodyHeight = Math.max(80, this.contentBottom - this.bodyY);
    }

    private void layoutWidgets() {
        int panelRight = this.panelX + this.panelWidth;
        int reloadX = panelRight - 8 - 44;
        int searchLeft = this.panelX + 14
                + Math.min(this.font.width(this.title), this.panelWidth / 2) + 10;
        int searchRight = reloadX - 6;
        int searchWidth = Math.min(190, Math.max(64, searchRight - searchLeft));
        int searchX = searchRight - searchWidth;
        this.searchBox.setX(searchX);
        this.searchBox.setY(this.panelY + (this.headerHeight - 18) / 2);
        this.searchBox.setWidth(searchWidth);
        this.searchBox.setHeight(18);
        this.reloadButton.setX(reloadX);
        this.reloadButton.setY(this.searchBox.getY());
        this.reloadButton.setWidth(44);
        this.reloadButton.setHeight(18);

        this.statusWidth = this.panelWidth - 20;

        int filterX = this.panelX + 8;
        int filterAvailable = this.panelWidth - 16;
        int managerWidth = Math.min(compact ? 150 : 220,
                Math.max(90, filterAvailable * 52 / 100));
        int categoryWidth = Math.max(80,
                Math.min(180, filterAvailable - managerWidth - 8));
        this.managerDropdown.setX(filterX);
        this.managerDropdown.setY(this.filterY);
        this.managerDropdown.setWidth(managerWidth);
        this.managerDropdown.setHeight(this.filterHeight);
        this.categoryDropdown.setX(filterX + managerWidth + 8);
        this.categoryDropdown.setY(this.filterY);
        this.categoryDropdown.setWidth(categoryWidth);
        this.categoryDropdown.setHeight(this.filterHeight);

        int listX = this.panelX + 8;
        int listY = this.filterY + this.filterHeight + 6;
        int listWidth = this.panelWidth - 16;
        int listHeight = Math.max(40, this.contentBottom - listY - 3);
        this.ruleList.updateSizeAndPosition(listWidth, listHeight, listY, listX);
        this.ruleList.setX(listX);
        this.ruleList.setY(listY);
    }

    private void drawPanels(GuiGraphicsExtractor graphics) {
        graphics.fill(this.panelX, this.panelY,
                this.panelX + this.panelWidth, this.bodyY, COLOR_PANEL);
        graphics.fill(this.panelX, this.bodyY,
                this.panelX + this.panelWidth, this.contentBottom, COLOR_CONTENT);
        graphics.fill(this.panelX, this.contentBottom,
                this.panelX + this.panelWidth, this.panelY + this.panelHeight,
                COLOR_PANEL);

        graphics.text(this.font, this.title, this.panelX + 12,
                this.panelY + (this.headerHeight - this.font.lineHeight) / 2 + 1,
                COLOR_TEXT, false);
        String shownStatus = this.status.isBlank()
                ? this.visibleRules().size() + " 条规则"
                : this.status;
        int statusY = this.contentBottom
                + (this.footerHeight - this.font.lineHeight) / 2;
        graphics.text(this.font, this.fit(shownStatus, this.statusWidth),
                this.panelX + 10, statusY,
                this.statusError ? 0xFFFF6B6B : COLOR_MUTED, false);
    }

    private void buildManagerTabs() {
        Map<String, String> names = new LinkedHashMap<>();
        names.put("", "全部模组");
        CarpetServer.forEachManager(manager -> {
            CarpetRuleOwner.Owner owner = CarpetRuleOwner.resolveManager(manager);
            names.putIfAbsent(owner.id(), owner.name());
        });
        for (CarpetRuleData rule : this.allRules) {
            names.putIfAbsent(rule.moduleId(), rule.moduleName());
        }
        List<ManagerTab> sortedManagers = names.entrySet().stream()
                .filter(entry -> !entry.getKey().isBlank())
                .map(entry -> new ManagerTab(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparing(ManagerTab::name,
                        String.CASE_INSENSITIVE_ORDER))
                .toList();
        List<ManagerTab> managerList = new ArrayList<>(sortedManagers.size() + 1);
        managerList.add(new ManagerTab("", "全部模组"));
        managerList.addAll(sortedManagers);
        this.managers = List.copyOf(managerList);
        boolean selectedExists = this.managers.stream()
                .anyMatch(manager -> manager.id().equals(this.selectedManagerId));
        if (!selectedExists) {
            this.selectedManagerId = "";
        }
    }

    private void refreshManagerOptions() {
        if (this.managerDropdown == null) {
            return;
        }
        this.managerDropdown.replaceOptions(this.managers.stream()
                .map(manager -> new DropdownOption(manager.id(), manager.name()))
                .toList());
        this.managerDropdown.setSelectedId(this.selectedManagerId);
    }

    private void rebuildCategoryOptions() {
        Map<String, String> options = new LinkedHashMap<>();
        options.put("", "全部");
        for (CarpetRuleData rule : this.allRules) {
            if (!this.selectedManagerId.isBlank()
                    && !this.selectedManagerId.equals(rule.moduleId())) {
                continue;
            }
            for (int index = 0; index < rule.categories().size(); index++) {
                options.putIfAbsent(rule.categories().get(index),
                        rule.translatedCategories().get(index));
            }
        }
        List<CategoryOption> sortedCategories = options.entrySet().stream()
                .filter(entry -> !entry.getKey().isBlank())
                .map(entry -> new CategoryOption(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparing(CategoryOption::label,
                                String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(CategoryOption::id))
                .toList();
        List<CategoryOption> categoryList =
                new ArrayList<>(sortedCategories.size() + 1);
        categoryList.add(new CategoryOption("", "全部"));
        categoryList.addAll(sortedCategories);
        this.categories = List.copyOf(categoryList);
        boolean selectedExists = this.categories.stream()
                .anyMatch(category -> category.id().equals(this.selectedCategoryId));
        if (!selectedExists) {
            this.selectedCategoryId = "";
        }
        if (this.categoryDropdown != null) {
            this.categoryDropdown.replaceOptions(this.categories.stream()
                    .map(category -> new DropdownOption(
                            category.id(), category.label()))
                    .toList());
            this.categoryDropdown.setSelectedId(this.selectedCategoryId);
        }
    }

    private void rebuildRows() {
        this.rebuildRows(false);
    }

    private void rebuildRows(boolean resetScroll) {
        if (this.ruleList == null) {
            return;
        }
        this.closeRuleDropdown();
        String selectedKey = this.selectedRule() == null
                ? "" : ruleKey(this.selectedRule());
        List<CarpetRuleData> filtered = this.visibleRules();
        List<RuleRow> rows = new ArrayList<>(filtered.size());
        RuleRow selection = null;
        for (int index = 0; index < filtered.size(); index++) {
            CarpetRuleData rule = filtered.get(index);
            RuleRow row = new RuleRow(rule, index);
            rows.add(row);
            if (ruleKey(rule).equals(selectedKey)) {
                selection = row;
            }
        }
        this.ruleList.replaceRules(rows, resetScroll);
        if (selection != null) {
            this.ruleList.setSelected(selection);
        }
    }

    private List<CarpetRuleData> visibleRules() {
        return this.allRules.stream()
                .filter(rule -> this.selectedManagerId.isBlank()
                        || rule.moduleId().equals(this.selectedManagerId))
                .filter(rule -> this.selectedCategoryId.isBlank()
                        || rule.categories().contains(this.selectedCategoryId))
                .filter(rule -> rule.matches(this.query))
                .toList();
    }

    private void selectManager(String managerId) {
        this.selectedManagerId = managerId;
        this.selectedCategoryId = "";
        this.rebuildCategoryOptions();
        this.rebuildRows(true);
        this.ruleList.setSelected(null);
    }

    private void selectCategory(String categoryId) {
        this.selectedCategoryId = categoryId;
        this.rebuildRows(true);
        this.ruleList.setSelected(null);
    }

    private void openRuleDropdown(RuleRow row) {
        if (row == null || !row.rule.canEdit()) {
            return;
        }
        this.managerDropdown.close();
        this.categoryDropdown.close();
        this.openRuleDropdown = row;
        List<RuleChoice> choices = this.ruleChoices(row.rule);
        int selected = 0;
        for (int index = 0; index < choices.size(); index++) {
            if (!choices.get(index).custom()
                    && choices.get(index).value().equals(row.rule.currentValue())) {
                selected = index;
                break;
            }
        }
        this.inlineDropdownScroll = Math.max(0, Math.min(
                selected,
                Math.max(0, choices.size() - INLINE_POPUP_MAX_ITEMS)
        ));
    }

    private void closeRuleDropdown() {
        this.openRuleDropdown = null;
        this.inlineDropdownScroll = 0;
    }

    private List<RuleChoice> ruleChoices(CarpetRuleData rule) {
        Map<String, String> choices = new LinkedHashMap<>();
        if (rule.isBoolean()) {
            choices.put("true", "true");
            choices.put("false", "false");
        }
        for (String option : rule.options()) {
            choices.putIfAbsent(option, option);
        }
        if (!rule.currentValue().isBlank()) {
            choices.putIfAbsent(rule.currentValue(), rule.currentValue());
        }
        List<RuleChoice> result = choices.entrySet().stream()
                .map(entry -> new RuleChoice(entry.getKey(), entry.getValue(), false))
                .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
        if (!rule.isStrict() && !rule.isBoolean()) {
            result.add(new RuleChoice(CUSTOM_VALUE_OPTION, "输入自定义值…", true));
        }
        return List.copyOf(result);
    }

    private boolean handleRuleDropdownClick(MouseButtonEvent event) {
        if (this.openRuleDropdown == null
                || event.button() != InputConstants.MOUSE_BUTTON_LEFT) {
            return false;
        }
        RuleRow row = this.openRuleDropdown;
        if (row.isInsideValueButton(event.x(), event.y())) {
            this.closeRuleDropdown();
            return true;
        }
        if (!row.isMouseOverRulePopup(event.x(), event.y())) {
            this.closeRuleDropdown();
            return false;
        }
        int firstRowY = row.rulePopupY() + 2;
        int rowIndex = (int) ((event.y() - firstRowY) / INLINE_POPUP_ITEM_HEIGHT);
        List<RuleChoice> choices = this.ruleChoices(row.rule);
        int choiceIndex = this.inlineDropdownScroll + rowIndex;
        if (rowIndex >= 0 && choiceIndex >= 0 && choiceIndex < choices.size()) {
            RuleChoice choice = choices.get(choiceIndex);
            this.closeRuleDropdown();
            if (choice.custom()) {
                this.minecraft.setScreenAndShow(
                        new CarpetRuleValueEditScreen(this, row.rule));
            } else {
                this.sendValue(row.rule, choice.value());
            }
        }
        return true;
    }

    private boolean handleRuleDropdownScroll(double mouseX, double mouseY,
                                             double vertical) {
        if (this.openRuleDropdown == null) {
            return false;
        }
        RuleRow row = this.openRuleDropdown;
        if (!row.isMouseOverRulePopup(mouseX, mouseY)) {
            if (row.isInsideValueButton(mouseX, mouseY)
                    || this.ruleList.isMouseOver(mouseX, mouseY)) {
                this.closeRuleDropdown();
            }
            return false;
        }
        int choiceCount = this.ruleChoices(row.rule).size();
        int maxOffset = Math.max(0, choiceCount - row.rulePopupVisibleRows());
        this.inlineDropdownScroll = Math.max(0, Math.min(maxOffset,
                this.inlineDropdownScroll + (vertical < 0.0 ? 1 : -1)));
        return true;
    }

    private boolean isPointerOverOpenRulePopup(double mouseX, double mouseY) {
        return this.openRuleDropdown != null
                && this.openRuleDropdown.isMouseOverRulePopup(mouseX, mouseY);
    }

    private void drawRuleDropdown(GuiGraphicsExtractor graphics,
                                  int mouseX, int mouseY) {
        if (this.openRuleDropdown == null) {
            return;
        }
        RuleRow row = this.openRuleDropdown;
        List<RuleChoice> choices = this.ruleChoices(row.rule);
        int popupX = row.rulePopupX();
        int popupY = row.rulePopupY();
        int popupWidth = row.rulePopupWidth();
        int visibleRows = row.rulePopupVisibleRows();
        int popupHeight = visibleRows * INLINE_POPUP_ITEM_HEIGHT + 4;
        graphics.fill(popupX, popupY, popupX + popupWidth,
                popupY + popupHeight, 0xFF05090D);
        graphics.fill(popupX, popupY, popupX + popupWidth,
                popupY + 1, 0xFF6F8291);
        for (int visibleIndex = 0; visibleIndex < visibleRows; visibleIndex++) {
            int choiceIndex = this.inlineDropdownScroll + visibleIndex;
            RuleChoice choice = choices.get(choiceIndex);
            int itemY = popupY + 2 + visibleIndex * INLINE_POPUP_ITEM_HEIGHT;
            boolean hovered = inside(mouseX, mouseY, popupX + 1, itemY,
                    popupWidth - 2, INLINE_POPUP_ITEM_HEIGHT);
            if (hovered) {
                graphics.fill(popupX + 2, itemY,
                        popupX + popupWidth - 2, itemY + INLINE_POPUP_ITEM_HEIGHT,
                        choice.custom() ? 0xFF223441 : 0xFF1D3546);
            } else if (choice.custom()) {
                graphics.fill(popupX + 2, itemY,
                        popupX + popupWidth - 2, itemY + INLINE_POPUP_ITEM_HEIGHT,
                        0xFF17232D);
            } else if (!choice.custom()
                    && choice.value().equals(row.rule.currentValue())) {
                graphics.fill(popupX + 2, itemY,
                        popupX + popupWidth - 2, itemY + INLINE_POPUP_ITEM_HEIGHT,
                        0xFF1B3B50);
            }
            graphics.text(this.font,
                    this.fit(choice.label(), popupWidth - 14),
                    popupX + 6, itemY + 5,
                    choice.custom() ? COLOR_ACCENT : COLOR_TEXT, false);
        }
        if (choices.size() > INLINE_POPUP_MAX_ITEMS) {
            int trackX = popupX + popupWidth - 5;
            graphics.fill(trackX, popupY + 3, trackX + 2,
                    popupY + popupHeight - 3, 0x30FFFFFF);
            float progress = this.inlineDropdownScroll
                    / (float) (choices.size() - INLINE_POPUP_MAX_ITEMS);
            int thumbHeight = Math.max(10,
                    (popupHeight - 8) * INLINE_POPUP_MAX_ITEMS / choices.size());
            int thumbY = popupY + 3 + Math.round(
                    (popupHeight - thumbHeight - 6) * progress);
            graphics.fill(trackX, thumbY, trackX + 2,
                    thumbY + thumbHeight, 0xB0A9B7C5);
        }
    }

    private void setRuleDefault(CarpetRuleData rule) {
        if (rule.isClientSide() || !rule.isSynchronized() || !rule.canEdit()) {
            this.status = "当前规则无法设置服务端默认值";
            this.statusError = true;
            return;
        }
        if (CarpetRuleCommands.setDefault(
                rule.managerId(), rule.ruleName(), rule.currentValue())) {
            this.status = "正在设置规则默认值…";
            this.statusError = false;
        } else {
            this.status = "当前服务器不支持设置默认值";
            this.statusError = true;
        }
    }

    private void restoreRuleDefault(CarpetRuleData rule) {
        if (rule.isClientSide() || !rule.isSynchronized() || !rule.canEdit()) {
            this.status = "当前规则无法还原服务端默认值";
            this.statusError = true;
            return;
        }
        if (CarpetRuleCommands.removeDefault(
                rule.managerId(), rule.ruleName())) {
            this.status = "正在还原规则默认值…";
            this.statusError = false;
        } else {
            this.status = "当前服务器不支持还原默认值";
            this.statusError = true;
        }
    }

    private void restoreClientRuleDefault(CarpetRuleData rule) {
        if (!rule.isClientSide() || rule.rule() == null) {
            return;
        }
        try {
            rule.rule().set(null, rule.defaultValue());
            this.status = "客户端规则已恢复默认值";
            this.statusError = false;
            this.rebuildRows();
        } catch (Exception exception) {
            this.status = shortMessage(exception);
            this.statusError = true;
        }
    }

    private void sendValue(CarpetRuleData rule, String value) {
        this.closeRuleDropdown();
        if (!rule.canEdit()) {
            this.status = "没有修改该规则的权限";
            this.statusError = true;
            return;
        }
        if (rule.isClientSide()) {
            if (rule.rule() == null) {
                this.status = "客户端缺少该规则，无法本地修改";
                this.statusError = true;
                return;
            }
            try {
                rule.rule().set(null, value);
                this.status = "本地规则已更新";
                this.statusError = false;
                this.rebuildRows();
            } catch (Exception exception) {
                this.status = shortMessage(exception);
                this.statusError = true;
            }
            return;
        }
        if (CarpetRuleCommands.set(
                rule.managerId(), rule.ruleName(), value)) {
            this.status = "已发送 Carpet 规则指令…";
            this.statusError = false;
        } else {
            this.status = "当前服务器不支持规则修改";
            this.statusError = true;
        }
    }

    private void refreshFromServer() {
        if (CarpetRuleClientState.requestFromServer()) {
            this.status = "正在刷新服务器规则值…";
            this.statusError = false;
        } else {
            this.status = "当前服务器不支持规则同步";
            this.statusError = true;
        }
    }

    private CarpetRuleData selectedRule() {
        if (this.ruleList == null) {
            return null;
        }
        RuleRow selected = this.ruleList.getSelected();
        return selected == null ? null : selected.rule;
    }

    private String fit(String text, int width) {
        if (text == null || text.isBlank() || width <= 0) {
            return "";
        }
        if (this.font.width(text) <= width) {
            return text;
        }
        return this.font.plainSubstrByWidth(
                text, Math.max(0, width - this.font.width("..."))) + "...";
    }

    private static boolean inside(double mouseX, double mouseY,
                                  double x, double y, double width, double height) {
        return mouseX >= x && mouseX < x + width
                && mouseY >= y && mouseY < y + height;
    }

    private static String ruleKey(CarpetRuleData rule) {
        return rule.managerId() + '\u0000' + rule.ruleName();
    }

    private static String shortMessage(Throwable throwable) {
        String message = throwable.getMessage();
        return message == null || message.isBlank()
                ? throwable.getClass().getSimpleName() : message;
    }

    private RuleNameParts ruleNameParts(CarpetRuleData rule) {
        String fullName = rule.translatedName();
        String command = rule.ruleName();
        for (String suffix : List.of(
                " (" + command + ")",
                " <" + command + ">",
                "（" + command + "）",
                "〈" + command + "〉"
        )) {
            if (fullName.endsWith(suffix)) {
                return new RuleNameParts(
                        fullName.substring(0, fullName.length() - suffix.length())
                                .stripTrailing(),
                        suffix
                );
            }
        }
        return new RuleNameParts(fullName, " (" + command + ")");
    }

    private void drawRuleName(GuiGraphicsExtractor graphics, CarpetRuleData rule,
                              int x, int y, int width) {
        RuleNameParts parts = this.ruleNameParts(rule);
        String renderedCommand = parts.command().isBlank()
                ? "" : this.fit(parts.command(), Math.max(20, width / 2));
        String renderedName = this.fit(parts.name(),
                Math.max(20, width - this.font.width(renderedCommand)));
        if (!renderedCommand.isBlank()
                && this.font.width(renderedName) + this.font.width(renderedCommand) > width) {
            renderedCommand = this.fit(parts.command(),
                    Math.max(0, width - this.font.width(renderedName)));
        }
        graphics.text(this.font,
                Component.literal(renderedName).withStyle(ChatFormatting.GREEN),
                x, y, 0xFFFFFFFF, false);
        if (!renderedCommand.isBlank()) {
            graphics.text(this.font,
                    Component.literal(renderedCommand).withStyle(ChatFormatting.GOLD),
                    x + this.font.width(renderedName), y, 0xFFFFFFFF, false);
        }
    }

    private void showRuleTooltip(GuiGraphicsExtractor graphics, CarpetRuleData rule,
                                 int mouseX, int mouseY) {
        if (this.openRuleDropdown != null
                || this.managerDropdown.isOpen()
                || this.categoryDropdown.isOpen()) {
            return;
        }
        int maxWidth = Math.min(460, Math.max(180, this.width - 48));
        List<FormattedCharSequence> lines = new ArrayList<>();
        RuleNameParts parts = this.ruleNameParts(rule);
        Component title = Component.empty()
                .append(Component.literal(parts.name()).withStyle(ChatFormatting.GREEN))
                .append(Component.literal(parts.command()).withStyle(ChatFormatting.GOLD));
        lines.addAll(this.font.split(title, maxWidth));

        for (String paragraph : rule.translatedDescription().split("\\R", -1)) {
            if (paragraph.isBlank()) {
                lines.add(Component.empty().getVisualOrderText());
            } else {
                lines.addAll(this.font.split(
                        Component.literal(paragraph).withStyle(ChatFormatting.GRAY),
                        maxWidth
                ));
            }
        }
        lines.add(Component.empty().getVisualOrderText());

        String metadata = rule.moduleName();
        if (!rule.categoryLabel().isBlank()) {
            metadata += " · " + rule.categoryLabel();
        }
        lines.addAll(this.font.split(
                Component.literal(metadata).withStyle(ChatFormatting.DARK_GRAY),
                maxWidth
        ));
        lines.addAll(this.font.split(
                Component.literal("当前值: ")
                        .withStyle(ChatFormatting.AQUA)
                        .append(Component.literal(rule.currentValue())
                                .withStyle(ChatFormatting.WHITE))
                        .append(Component.literal("    默认值: ")
                                .withStyle(ChatFormatting.DARK_AQUA))
                        .append(Component.literal(rule.defaultValue())
                                .withStyle(ChatFormatting.GRAY)),
                maxWidth
        ));
        if (!rule.mismatchLabel().isBlank()) {
            lines.addAll(this.font.split(
                    Component.literal(rule.mismatchLabel())
                            .withStyle(ChatFormatting.RED),
                    maxWidth
            ));
        }
        graphics.setTooltipForNextFrame(this.font, lines, mouseX, mouseY);
    }

    private record ManagerTab(String id, String name) {
    }

    private record CategoryOption(String id, String label) {
    }

    private record DropdownOption(String id, String label) {
    }

    private record RuleChoice(String value, String label, boolean custom) {
    }

    private record RuleNameParts(String name, String command) {
    }

    private final class DropdownSelector extends AbstractWidget {
        private static final int ITEM_HEIGHT = 19;
        private static final int MAX_VISIBLE_ITEMS = 9;

        private final String label;
        private final Consumer<String> onSelected;
        private List<DropdownOption> options;
        private String selectedId;
        private boolean open;
        private int scrollOffset;

        private DropdownSelector(String label, List<DropdownOption> options,
                                 String selectedId, Consumer<String> onSelected) {
            super(0, 0, 120, 22, Component.literal(label));
            this.label = label;
            this.options = List.copyOf(options);
            this.selectedId = selectedId == null ? "" : selectedId;
            this.onSelected = onSelected;
        }

        private void replaceOptions(List<DropdownOption> newOptions) {
            this.options = List.copyOf(newOptions);
            this.scrollOffset = Math.max(0, Math.min(this.scrollOffset,
                    Math.max(0, this.options.size() - MAX_VISIBLE_ITEMS)));
        }

        private void setSelectedId(String id) {
            this.selectedId = id == null ? "" : id;
        }

        private void close() {
            this.open = false;
        }

        private boolean isOpen() {
            return this.open;
        }

        private boolean handleClick(MouseButtonEvent event) {
            if (event.button() != InputConstants.MOUSE_BUTTON_LEFT) {
                return false;
            }
            if (inside(event.x(), event.y(), getX(), getY(), getWidth(), getHeight())) {
                this.open = !this.open;
                this.scrollOffset = Math.max(0, Math.min(this.scrollOffset,
                        Math.max(0, this.options.size() - MAX_VISIBLE_ITEMS)));
                return true;
            }
            if (!this.open) {
                return false;
            }
            if (!this.isMouseOverPopup(event.x(), event.y())) {
                this.open = false;
                return false;
            }
            int popupX = getX() + 1;
            int popupY = getY() + getHeight() + 2;
            int row = (int) ((event.y() - popupY - 2) / ITEM_HEIGHT);
            int index = this.scrollOffset + row;
            if (row >= 0 && index >= 0 && index < this.options.size()) {
                DropdownOption option = this.options.get(index);
                this.selectedId = option.id();
                this.open = false;
                this.onSelected.accept(option.id());
                return true;
            }
            return true;
        }

        private boolean handleScroll(double mouseX, double mouseY, double vertical) {
            if (!this.open || !this.isMouseOverPopup(mouseX, mouseY)) {
                return false;
            }
            int maxOffset = Math.max(0, this.options.size() - MAX_VISIBLE_ITEMS);
            this.scrollOffset = Math.max(0, Math.min(maxOffset,
                    this.scrollOffset + (vertical < 0.0 ? 1 : -1)));
            return true;
        }

        private boolean isMouseOverPopup(double mouseX, double mouseY) {
            int popupX = getX() + 1;
            int popupY = getY() + getHeight() + 2;
            int rows = Math.min(MAX_VISIBLE_ITEMS, this.options.size());
            int popupHeight = rows <= 0 ? 0 : rows * ITEM_HEIGHT + 4;
            return inside(mouseX, mouseY, popupX, popupY,
                    getWidth() - 2, popupHeight);
        }

        @Override
        protected void extractWidgetRenderState(GuiGraphicsExtractor graphics) {
            int mouseX = graphics.mouseX();
            int mouseY = graphics.mouseY();
            float delta = graphics.partialTicks();
            int border = this.open || isHovered() ? 0x88FFFFFF : 0x44FFFFFF;
            graphics.fill(getX(), getY(), getX() + getWidth(), getY() + getHeight(),
                    this.open ? 0xD0182B3A : 0xB0121C25);
            graphics.fill(getX(), getY(), getX() + getWidth(), getY() + 1, border);
            graphics.fill(getX(), getY() + getHeight() - 1, getX() + getWidth(),
                    getY() + getHeight(), border);
            graphics.fill(getX(), getY(), getX() + 1, getY() + getHeight(), border);
            graphics.fill(getX() + getWidth() - 1, getY(), getX() + getWidth(),
                    getY() + getHeight(), border);
            String selected = selectedLabel();
            graphics.text(CarpetRuleScreen.this.font,
                    CarpetRuleScreen.this.fit(this.label + "：" + selected, getWidth() - 21),
                    getX() + 7, getY() + (getHeight() - CarpetRuleScreen.this.font.lineHeight) / 2 + 1,
                    COLOR_TEXT, false);
            graphics.text(CarpetRuleScreen.this.font, "▼", getX() + getWidth() - 14,
                    getY() + (getHeight() - CarpetRuleScreen.this.font.lineHeight) / 2 + 1,
                    COLOR_MUTED, false);
            if (!this.open) {
                return;
            }
            int popupX = getX() + 1;
            int popupY = getY() + getHeight() + 2;
            int rows = Math.min(MAX_VISIBLE_ITEMS, this.options.size());
            int popupHeight = Math.max(ITEM_HEIGHT + 4, rows * ITEM_HEIGHT + 4);
            graphics.fill(popupX, popupY, popupX + getWidth() - 2,
                    popupY + popupHeight, 0xFF05090D);
            graphics.fill(popupX, popupY, popupX + getWidth() - 2, popupY + 1,
                    0x88FFFFFF);
            for (int row = 0; row < rows; row++) {
                int index = this.scrollOffset + row;
                DropdownOption option = this.options.get(index);
                int rowY = popupY + 2 + row * ITEM_HEIGHT;
                boolean hovered = mouseX >= popupX && mouseX < popupX + getWidth() - 2
                        && mouseY >= rowY && mouseY < rowY + ITEM_HEIGHT;
                if (option.id().equals(this.selectedId)) {
                    graphics.fill(popupX + 2, rowY, popupX + getWidth() - 5,
                            rowY + ITEM_HEIGHT, 0x332D9CDB);
                } else if (hovered) {
                    graphics.fill(popupX + 2, rowY, popupX + getWidth() - 5,
                            rowY + ITEM_HEIGHT, 0x20FFFFFF);
                }
                graphics.text(CarpetRuleScreen.this.font,
                        CarpetRuleScreen.this.fit(option.label(), getWidth() - 17),
                        popupX + 7, rowY + 5,
                        option.id().equals(this.selectedId)
                                ? 0xFFE8F6FF : COLOR_TEXT, false);
            }
            if (this.options.size() > MAX_VISIBLE_ITEMS) {
                int trackX = popupX + getWidth() - 5;
                graphics.fill(trackX, popupY + 3, trackX + 2,
                        popupY + popupHeight - 3, 0x30FFFFFF);
                float progress = this.scrollOffset
                        / (float) (this.options.size() - MAX_VISIBLE_ITEMS);
                int thumbHeight = Math.max(10,
                        (popupHeight - 8) * MAX_VISIBLE_ITEMS / this.options.size());
                int thumbY = popupY + 3 + Math.round(
                        (popupHeight - thumbHeight - 6) * progress);
                graphics.fill(trackX, thumbY, trackX + 2,
                        thumbY + thumbHeight, 0xB0A9B7C5);
            }
        }

        private String selectedLabel() {
            return this.options.stream()
                    .filter(option -> option.id().equals(this.selectedId))
                    .map(DropdownOption::label)
                    .findFirst()
                    .orElse(this.selectedId);
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            defaultButtonNarrationText(output);
        }
    }

    private final class RuleList extends ObjectSelectionList<RuleRow> {
        private RuleList() {
            super(CarpetRuleScreen.this.minecraft, 0, 0, 0, ROW_HEIGHT);
            this.centerListVertically = false;
        }

        private void replaceRules(List<RuleRow> newRows, boolean resetScroll) {
            this.clearEntries();
            for (RuleRow row : newRows) {
                this.addEntry(row);
            }
            if (resetScroll) {
                this.setScrollAmount(0.0);
            }
            if (newRows.isEmpty()) {
                this.setSelected(null);
            }
        }

        @Override
        protected void extractSelection(GuiGraphicsExtractor graphics,
                                        RuleRow entry, int color) {
        }

        @Override
        public int getRowWidth() {
            return Math.max(80, this.getWidth() - 14);
        }

        @Override
        protected int scrollBarX() {
            return this.getRight() - 8;
        }

        @Override
        protected void extractListBackground(GuiGraphicsExtractor graphics) {
            graphics.fill(this.getX(), this.getY(),
                    this.getX() + this.getWidth(), this.getY() + this.getHeight(),
                    0x50070C11);
        }
    }

    private final class RuleRow extends ObjectSelectionList.Entry<RuleRow> {
        private final CarpetRuleData rule;
        private final int visualIndex;

        private RuleRow(CarpetRuleData rule, int visualIndex) {
            this.rule = rule;
            this.visualIndex = visualIndex;
        }

        @Override
        public void extractContent(GuiGraphicsExtractor graphics, boolean hovered) {
            int mouseX = graphics.mouseX();
            int mouseY = graphics.mouseY();
            float delta = graphics.partialTicks();
            int left = this.getContentX();
            int right = this.getContentRight();
            int top = this.getContentY();
            int bottom = top + this.getContentHeight();
            int rowWidth = Math.max(40, right - left);
            int cardColor = this.visualIndex % 2 == 0 ? COLOR_ROW_A : COLOR_ROW_B;
            boolean popupCapturesMouse =
                    CarpetRuleScreen.this.isPointerOverOpenRulePopup(mouseX, mouseY);
            graphics.fill(left + 2, top + 1, right - 3, bottom - 2, cardColor);
            graphics.fill(left + 2, bottom - 2, right - 3, bottom - 1,
                    COLOR_ROW_BORDER);
            if (hovered && !popupCapturesMouse) {
                graphics.fill(left + 2, top + 1, right - 3, bottom - 2,
                        0x12FFFFFF);
            }
            if (CarpetRuleScreen.this.ruleList.getSelected() == this) {
                graphics.fill(left + 2, top + 1, right - 3, top + 2, COLOR_ACCENT);
                graphics.fill(left + 2, bottom - 2, right - 3, bottom - 1,
                        COLOR_ACCENT);
                graphics.fill(left + 2, top + 1, left + 3, bottom - 2, COLOR_ACCENT);
                graphics.fill(right - 3, top + 1, right - 2, bottom - 2,
                        COLOR_ACCENT);
            }
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = right - controlWidth - 8;
            int textWidth = Math.max(40, controlX - left - 14);
            CarpetRuleScreen.this.drawRuleName(
                    graphics, this.rule, left + 8, top + 4, textWidth);
            graphics.text(CarpetRuleScreen.this.font,
                    CarpetRuleScreen.this.fit(this.rule.translatedDescription(), textWidth),
                    left + 8, top + 15, COLOR_MUTED, false);
            String meta = this.rule.moduleName();
            if (!this.rule.categoryLabel().isBlank()) {
                meta += " · " + this.rule.categoryLabel();
            }
            if (!this.rule.mismatchLabel().isBlank()) {
                meta += " · " + this.rule.mismatchLabel();
            } else if (!this.rule.isSynchronized()) {
                meta += " · 未同步";
            }
            graphics.text(CarpetRuleScreen.this.font,
                    CarpetRuleScreen.this.fit(meta, textWidth),
                    left + 8, top + 26, COLOR_DIM, false);

            int controlY = top + 5;
            int valueBorder = CarpetRuleScreen.this.openRuleDropdown == this
                    || (!popupCapturesMouse
                    && inside(mouseX, mouseY, controlX, controlY, controlWidth, 18))
                    ? 0xFF7CBDE8 : 0xFF334755;
            graphics.fill(controlX, controlY, controlX + controlWidth, controlY + 18,
                    this.rule.canEdit() ? 0xFF132431 : 0xFF20272D);
            graphics.fill(controlX, controlY, controlX + controlWidth, controlY + 1,
                    valueBorder);
            graphics.fill(controlX, controlY + 17,
                    controlX + controlWidth, controlY + 18,
                    valueBorder);
            graphics.fill(controlX, controlY, controlX + 1, controlY + 18,
                    valueBorder);
            graphics.fill(controlX + controlWidth - 1, controlY,
                    controlX + controlWidth, controlY + 18, valueBorder);
            graphics.text(CarpetRuleScreen.this.font,
                    CarpetRuleScreen.this.fit(
                            this.rule.currentValue(), controlWidth - 22),
                    controlX + 6, controlY + 5,
                    this.rule.canEdit() ? COLOR_TEXT : COLOR_DIM, false);
            graphics.text(CarpetRuleScreen.this.font, "▼",
                    controlX + controlWidth - 13, controlY + 5,
                    this.rule.canEdit() ? COLOR_MUTED : COLOR_DIM, false);

            boolean canSetDefault = this.rule.canEdit()
                    && !this.rule.isClientSide()
                    && this.rule.isSynchronized();
            int actionY = top + 27;
            int actionGap = 4;
            int actionWidth = (controlWidth - actionGap) / 2;
            int setDefaultX = controlX;
            int restoreDefaultX = controlX + actionWidth + actionGap;
            if (this.rule.isClientSide()) {
                boolean restoreHovered = !popupCapturesMouse
                        && inside(mouseX, mouseY, controlX, actionY,
                        controlWidth, 11);
                graphics.fill(controlX, actionY,
                        controlX + controlWidth, actionY + 11,
                        restoreHovered ? 0xFF455B6A : 0xFF2B3842);
                graphics.fill(controlX, actionY,
                        controlX + controlWidth, actionY + 1,
                        restoreHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(controlX, actionY + 10,
                        controlX + controlWidth, actionY + 11,
                        restoreHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(controlX, actionY,
                        controlX + 1, actionY + 11,
                        restoreHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(controlX + controlWidth - 1, actionY,
                        controlX + controlWidth, actionY + 11,
                        restoreHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.centeredText(CarpetRuleScreen.this.font,
                        "还原默认", controlX + controlWidth / 2, actionY + 1,
                        COLOR_TEXT);
            } else {
                boolean setDefaultHovered = canSetDefault
                        && !popupCapturesMouse
                        && inside(mouseX, mouseY, setDefaultX, actionY,
                        actionWidth, 11);
                boolean restoreDefaultHovered = canSetDefault
                        && !popupCapturesMouse
                        && inside(mouseX, mouseY, restoreDefaultX, actionY,
                        actionWidth, 11);
                graphics.fill(setDefaultX, actionY,
                        setDefaultX + actionWidth, actionY + 11,
                        setDefaultHovered ? 0xFF455B6A
                                : canSetDefault ? 0xFF31404B : 0xFF242A2F);
                graphics.fill(setDefaultX, actionY,
                        setDefaultX + actionWidth, actionY + 1,
                        setDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(setDefaultX, actionY + 10,
                        setDefaultX + actionWidth, actionY + 11,
                        setDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(setDefaultX, actionY,
                        setDefaultX + 1, actionY + 11,
                        setDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(setDefaultX + actionWidth - 1, actionY,
                        setDefaultX + actionWidth, actionY + 11,
                        setDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(restoreDefaultX, actionY,
                        restoreDefaultX + actionWidth, actionY + 11,
                        restoreDefaultHovered ? 0xFF455B6A
                                : canSetDefault ? 0xFF2B3842 : 0xFF242A2F);
                graphics.fill(restoreDefaultX, actionY,
                        restoreDefaultX + actionWidth, actionY + 1,
                        restoreDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(restoreDefaultX, actionY + 10,
                        restoreDefaultX + actionWidth, actionY + 11,
                        restoreDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(restoreDefaultX, actionY,
                        restoreDefaultX + 1, actionY + 11,
                        restoreDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.fill(restoreDefaultX + actionWidth - 1, actionY,
                        restoreDefaultX + actionWidth, actionY + 11,
                        restoreDefaultHovered ? 0xFF91A9BA : 0xFF3B4A55);
                graphics.centeredText(CarpetRuleScreen.this.font,
                        "设为默认", setDefaultX + actionWidth / 2, actionY + 1,
                        canSetDefault ? COLOR_TEXT : COLOR_DIM);
                graphics.centeredText(CarpetRuleScreen.this.font,
                        "还原默认", restoreDefaultX + actionWidth / 2, actionY + 1,
                        canSetDefault ? COLOR_TEXT : COLOR_DIM);
            }
            if (this.isInsideTextArea(mouseX, mouseY)
                    && !popupCapturesMouse) {
                CarpetRuleScreen.this.showRuleTooltip(
                        graphics, this.rule, mouseX, mouseY);
            }
        }

        @Override
        public Component getNarration() {
            return Component.literal(this.rule.translatedName() + "，"
                    + this.rule.translatedDescription() + "，当前值 "
                    + this.rule.currentValue());
        }

        @Override
        public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
            if (event.button() != InputConstants.MOUSE_BUTTON_LEFT) {
                return false;
            }
            CarpetRuleScreen.this.ruleList.setSelected(this);
            if (!this.rule.canEdit()) {
                return true;
            }
            if (this.rule.isClientSide()
                    && this.isInsideClientRestoreDefaultButton(
                    event.x(), event.y())) {
                CarpetRuleScreen.this.restoreClientRuleDefault(this.rule);
                return true;
            }
            if (!this.rule.isClientSide()
                    && this.isInsideSetDefaultButton(event.x(), event.y())) {
                CarpetRuleScreen.this.setRuleDefault(this.rule);
                return true;
            }
            if (!this.rule.isClientSide()
                    && this.isInsideRestoreDefaultButton(event.x(), event.y())) {
                CarpetRuleScreen.this.restoreRuleDefault(this.rule);
                return true;
            }
            if (this.isInsideValueButton(event.x(), event.y())) {
                CarpetRuleScreen.this.openRuleDropdown(this);
                return true;
            }
            return true;
        }

        private boolean isInsideValueButton(double mouseX, double mouseY) {
            int rowWidth = Math.max(40, this.getContentRight() - this.getContentX());
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = this.getContentRight() - controlWidth - 8;
            return inside(mouseX, mouseY, controlX, this.getContentY() + 5,
                    controlWidth, 18);
        }

        private boolean isInsideTextArea(double mouseX, double mouseY) {
            int left = this.getContentX();
            int right = this.getContentRight();
            int rowWidth = Math.max(40, right - left);
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = right - controlWidth - 8;
            return inside(mouseX, mouseY,
                    left + 2, this.getContentY() + 1,
                    Math.max(1, controlX - left - 5),
                    this.getContentHeight() - 3);
        }

        private boolean isInsideClientRestoreDefaultButton(double mouseX,
                                                           double mouseY) {
            int rowWidth = Math.max(40, this.getContentRight() - this.getContentX());
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = this.getContentRight() - controlWidth - 8;
            return inside(mouseX, mouseY, controlX, this.getContentY() + 27,
                    controlWidth, 11);
        }

        private boolean isInsideSetDefaultButton(double mouseX, double mouseY) {
            int rowWidth = Math.max(40, this.getContentRight() - this.getContentX());
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = this.getContentRight() - controlWidth - 8;
            int actionWidth = (controlWidth - 4) / 2;
            return inside(mouseX, mouseY, controlX, this.getContentY() + 27,
                    actionWidth, 11);
        }

        private boolean isInsideRestoreDefaultButton(double mouseX, double mouseY) {
            int rowWidth = Math.max(40, this.getContentRight() - this.getContentX());
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = this.getContentRight() - controlWidth - 8;
            int actionWidth = (controlWidth - 4) / 2;
            return inside(mouseX, mouseY,
                    controlX + actionWidth + 4, this.getContentY() + 27,
                    actionWidth, 11);
        }

        private int rulePopupWidth() {
            int rowWidth = Math.max(40, this.getContentRight() - this.getContentX());
            return Math.min(Math.max(
                            Math.min(150, Math.max(112, rowWidth / 4)), 150),
                    CarpetRuleScreen.this.panelWidth - 16);
        }

        private int rulePopupX() {
            int rowWidth = Math.max(40, this.getContentRight() - this.getContentX());
            int controlWidth = Math.min(150, Math.max(112, rowWidth / 4));
            int controlX = this.getContentRight() - controlWidth - 8;
            int popupWidth = this.rulePopupWidth();
            return Math.max(CarpetRuleScreen.this.panelX + 8,
                    Math.min(controlX, CarpetRuleScreen.this.panelX
                            + CarpetRuleScreen.this.panelWidth - popupWidth - 8));
        }

        private int rulePopupY() {
            int popupHeight = this.rulePopupVisibleRows()
                    * INLINE_POPUP_ITEM_HEIGHT + 4;
            int below = this.getContentY() + 45;
            int panelBottom = CarpetRuleScreen.this.panelY
                    + CarpetRuleScreen.this.panelHeight;
            if (this.usePopupBelow()) {
                return below;
            }
            return this.getContentY() - popupHeight - 2;
        }

        private boolean isMouseOverRulePopup(double mouseX, double mouseY) {
            int popupHeight = this.rulePopupVisibleRows()
                    * INLINE_POPUP_ITEM_HEIGHT + 4;
            return inside(mouseX, mouseY, this.rulePopupX(), this.rulePopupY(),
                    this.rulePopupWidth(), popupHeight);
        }

        private int rulePopupVisibleRows() {
            int choiceCount = CarpetRuleScreen.this.ruleChoices(this.rule).size();
            int visibleRows = this.usePopupBelow()
                    ? this.popupRowsBelow() : this.popupRowsAbove();
            return Math.max(1, Math.min(
                    Math.min(INLINE_POPUP_MAX_ITEMS, choiceCount),
                    visibleRows
            ));
        }

        private boolean usePopupBelow() {
            int choiceCount = CarpetRuleScreen.this.ruleChoices(this.rule).size();
            int requiredRows = Math.min(3, choiceCount);
            int rowsBelow = this.popupRowsBelow();
            int rowsAbove = this.popupRowsAbove();
            return rowsBelow >= requiredRows || rowsBelow >= rowsAbove;
        }

        private int popupRowsBelow() {
            int panelBottom = CarpetRuleScreen.this.panelY
                    + CarpetRuleScreen.this.panelHeight;
            int available = panelBottom - 4 - (this.getContentY() + 45) - 4;
            return Math.max(0, available / INLINE_POPUP_ITEM_HEIGHT);
        }

        private int popupRowsAbove() {
            int available = this.getContentY() - 2
                    - (CarpetRuleScreen.this.panelY + 4) - 4;
            return Math.max(0, available / INLINE_POPUP_ITEM_HEIGHT);
        }
    }
}
