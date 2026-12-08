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
import carpet.api.settings.CarpetRule;
import carpet.api.settings.RuleHelper;
import carpet.api.settings.SettingsManager;
import net.fabricmc.api.EnvType;
import net.fabricmc.api.Environment;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Environment(EnvType.CLIENT)
public final class CarpetRuleData {
    private final SettingsManager manager;
    private final CarpetRule<?> rule;
    private final CarpetRuleValue serverValue;
    private final String managerId;
    private final String managerName;
    private final String moduleId;
    private final String moduleName;
    private final String ruleName;
    private final String translatedName;
    private final String translatedDescription;
    private final List<String> categories;
    private final List<String> translatedCategories;
    private final List<String> options;
    private final String searchText;

    private CarpetRuleData(SettingsManager manager, CarpetRule<?> rule,
                           CarpetRuleValue serverValue) {
        this.manager = manager;
        this.rule = rule;
        this.serverValue = serverValue;
        this.managerId = manager != null
                ? manager.identifier() : serverValue.managerId();
        this.managerName = serverValue != null && !serverValue.managerName().isBlank()
                ? serverValue.managerName()
                : FabricLoader.getInstance().getModContainer(this.managerId)
                .map(container -> container.getMetadata().getName())
                .orElse(this.managerId);
        if (manager != null && rule != null) {
            CarpetRuleOwner.Owner owner = CarpetRuleOwner.resolve(rule, manager);
            this.moduleId = owner.id();
            this.moduleName = owner.name();
        } else {
            this.moduleId = serverValue == null
                    ? this.managerId : serverValue.moduleId();
            this.moduleName = serverValue == null
                    || serverValue.moduleName().isBlank()
                    ? this.moduleId : serverValue.moduleName();
        }
        this.ruleName = rule != null ? rule.name() : serverValue.ruleName();
        this.translatedName = rule != null
                ? RuleHelper.translatedName(rule)
                : translatedKey(this.managerId + ".rule." + this.ruleName + ".name",
                this.ruleName);
        this.translatedDescription = rule != null
                ? RuleHelper.translatedDescription(rule)
                : translatedKey(this.managerId + ".rule." + this.ruleName + ".desc",
                "服务器规则（客户端未安装对应模组）");
        this.categories = rule != null
                ? List.copyOf(rule.categories()) : serverValue.categories();
        this.translatedCategories = this.categories.stream()
                .map(category -> RuleHelper.translatedCategory(this.managerId, category))
                .toList();
        List<String> ruleOptions = rule != null
                ? new ArrayList<>(rule.suggestions())
                : new ArrayList<>(serverValue.options());
        if (isBooleanRule()) {
            for (String value : List.of("true", "false")) {
                if (!ruleOptions.contains(value)) {
                    ruleOptions.add(value);
                }
            }
        }
        this.options = List.copyOf(ruleOptions);
        this.searchText = buildSearchText();
    }

    public static List<CarpetRuleData> collect() {
        Map<String, CarpetRuleData> rules = new LinkedHashMap<>();
        CarpetServer.forEachManager(manager -> manager.getCarpetRules().forEach(rule -> {
            CarpetRuleValue synchronizedValue =
                    CarpetRuleClientState.snapshot(manager.identifier(), rule.name());
            CarpetRuleData data = new CarpetRuleData(manager, rule, synchronizedValue);
            rules.put(key(manager.identifier(), rule.name()), data);
        }));
        if (CarpetRuleClientState.hasReceivedSnapshot()) {
            for (CarpetRuleValue value : CarpetRuleClientState.all()) {
                rules.putIfAbsent(key(value.managerId(), value.ruleName()),
                        new CarpetRuleData(null, null, value));
            }
        }
        List<CarpetRuleData> result = new ArrayList<>(rules.values());
        result.sort(Comparator.comparing(CarpetRuleData::managerName,
                        String.CASE_INSENSITIVE_ORDER)
                .thenComparing(CarpetRuleData::translatedName,
                        String.CASE_INSENSITIVE_ORDER)
                .thenComparing(CarpetRuleData::ruleName));
        return List.copyOf(result);
    }

    public SettingsManager manager() {
        return this.manager;
    }

    public CarpetRule<?> rule() {
        return this.rule;
    }

    public String managerId() {
        return this.managerId;
    }

    public String managerName() {
        return this.managerName;
    }

    public String moduleId() {
        return this.moduleId;
    }

    public String moduleName() {
        return this.moduleName;
    }

    public String ruleName() {
        return this.ruleName;
    }

    public String translatedName() {
        return this.translatedName;
    }

    public String translatedDescription() {
        return this.translatedDescription;
    }

    public List<String> categories() {
        return this.categories;
    }

    public List<String> translatedCategories() {
        return this.translatedCategories;
    }

    public List<String> options() {
        return this.options;
    }

    public String currentValue() {
        if (isClientSide() && this.rule != null) {
            return RuleHelper.toRuleString(this.rule.value());
        }
        if (this.serverValue != null) {
            return this.serverValue.value();
        }
        return this.rule == null ? "" : RuleHelper.toRuleString(this.rule.value());
    }

    public boolean isSynchronized() {
        return isClientSide() || this.serverValue != null;
    }

    public boolean isServerOnly() {
        return this.rule == null;
    }

    public boolean isClientOnly() {
        return this.rule != null && !isClientSide()
                && CarpetRuleClientState.hasReceivedSnapshot()
                && this.serverValue == null;
    }

    public String mismatchLabel() {
        if (isServerOnly()) {
            return "客户端未安装对应模组";
        }
        if (!isClientSide() && this.serverValue != null && !this.serverValue.canEdit()) {
            return "服务器已锁定";
        }
        if (isClientOnly()) {
            return "服务器未安装对应模组";
        }
        return "";
    }

    public String defaultValue() {
        if (this.rule != null) {
            return RuleHelper.toRuleString(this.rule.defaultValue());
        }
        return this.serverValue == null ? "" : this.serverValue.defaultValue();
    }

    public boolean isClientSide() {
        return this.rule != null ? this.rule.canBeToggledClientSide()
                : this.serverValue != null && this.serverValue.clientSide();
    }

    public boolean isBoolean() {
        return isBooleanRule();
    }

    public boolean isStrict() {
        return this.rule != null
                ? this.rule.strict()
                : this.serverValue != null && this.serverValue.strict();
    }

    public boolean canEdit() {
        if (isClientSide()) {
            return true;
        }
        return this.serverValue != null && this.serverValue.canEdit();
    }

    public String typeName() {
        return this.rule != null
                ? this.rule.type().getSimpleName()
                : this.serverValue == null ? "" : this.serverValue.type();
    }

    public String categoryLabel() {
        return this.translatedCategories.isEmpty()
                ? "" : String.join(" · ", this.translatedCategories);
    }

    public boolean matches(String query) {
        if (query == null || query.isBlank()) {
            return true;
        }
        String searchable = (this.searchText + ' ' + currentValue() + ' ' + defaultValue())
                .toLowerCase(Locale.ROOT);
        for (String token : query.strip().toLowerCase(Locale.ROOT).split("\\s+")) {
            if (!searchable.contains(token)) {
                return false;
            }
        }
        return true;
    }

    private boolean isBooleanRule() {
        if (this.rule != null) {
            return this.rule.type() == Boolean.class;
        }
        return this.serverValue != null
                && "Boolean".equalsIgnoreCase(this.serverValue.type());
    }

    private String buildSearchText() {
        StringBuilder text = new StringBuilder()
                .append(this.managerName).append(' ')
                .append(this.managerId).append(' ')
                .append(this.moduleName).append(' ')
                .append(this.moduleId).append(' ')
                .append(this.ruleName).append(' ')
                .append(this.translatedName).append(' ')
                .append(this.translatedDescription).append(' ')
                .append(this.managerId).append(".rule.")
                .append(this.ruleName).append(".name ")
                .append(this.managerId).append(".rule.")
                .append(this.ruleName).append(".desc ")
                .append(this.currentValue()).append(' ')
                .append(this.defaultValue()).append(' ')
                .append(this.typeName()).append(' ');
        for (int index = 0; index < this.categories.size(); index++) {
            text.append(this.categories.get(index)).append(' ')
                    .append(this.translatedCategories.get(index)).append(' ');
        }
        text.append(String.join(" ", this.options)).append(' ');
        if (this.rule != null) {
            this.rule.extraInfo().forEach(component ->
                    text.append(component.getString()).append(' '));
        }
        return text.toString().toLowerCase(Locale.ROOT);
    }

    private static String translatedKey(String key, String fallback) {
        String translated = Component.translatable(key).getString();
        return translated.equals(key) ? fallback : translated;
    }

    private static String key(String managerId, String ruleName) {
        return managerId + '\u0000' + ruleName;
    }
}
