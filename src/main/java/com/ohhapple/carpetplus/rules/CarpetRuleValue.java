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

import java.util.List;

public record CarpetRuleValue(
        String managerId,
        String managerName,
        String moduleId,
        String moduleName,
        String ruleName,
        String value,
        String defaultValue,
        String type,
        List<String> categories,
        List<String> options,
        boolean clientSide,
        boolean strict,
        boolean canEdit
) {
    public CarpetRuleValue {
        categories = categories == null ? List.of() : List.copyOf(categories);
        options = options == null ? List.of() : List.copyOf(options);
    }
}
