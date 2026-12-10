---
title: Carpet 规则
sidebar_position: 3
---

# Carpet 规则

规则使用 Carpet 命令修改：

```text
/carpet <规则名> <值>
```

大部分规则也可以通过客户端规则 GUI 编辑。

## 玩家与生物

### SuperWindCharge

启用特殊的风弹螺旋丸手里剑行为。

- 类型：`boolean`
- 默认值：`false`
- 可选值：`false`、`true`

### VillageAlwaysBreed

让村民持续保持可繁殖状态。

- 类型：`boolean`
- 默认值：`false`
- 可选值：`false`、`true`

## 超级海绵

### SuperSponge

启用扩展海绵行为。

- 类型：`String`
- 默认值：`false`
- 可选值：`false`、`water`、`lava`、`both`

### SuperSpongeRadius

设置超级海绵的作用半径。

- 类型：`int`
- 默认值：`6`
- 常用值：`0`、`6`、`10`、`20`、`100`
- 值必须为非负数

## 配方与方块

### concreteBurnedIntoglass

启用混凝土粉末烧制为对应颜色玻璃的自定义配方。

- 类型：`boolean`
- 默认值：`false`

### ShulkerBoxNested

控制哪些操作允许潜影盒嵌套。

- 类型：`String`
- 默认值：`false`
- 可选值：
  - `false`：禁止嵌套
  - `player`：只允许玩家操作
  - `redstone`：只允许漏斗或发射器等红石操作
  - `both`：全部允许

## 可堆叠物品

以下规则取值 `1`、`16` 或 `64`，默认值均为 `1`。

### StackablePotion

设置药水的最大堆叠数量。

### StackableEnchantedBook

设置附魔书的最大堆叠数量。

### StackableTotemOfUndying

设置不死图腾的最大堆叠数量。

### StackableMilkBucket

设置奶桶的最大堆叠数量。

## 装备

### EquipmentUnbreak

让装备不消耗耐久。

- 类型：`boolean`
- 默认值：`false`

## 网络与命令

### CarpetPlusNetwork

CarpetPlus 网络协议处理总开关。

- 类型：`boolean`
- 默认值：`true`

关闭后，多人队列、频道状态、客户端模组清单和部分远程查询功能将不可用。

### GetPlayerFps

控制 `/getPlayerFps` 命令的权限。

- 类型：`String`
- 默认值：`false`
- 可选值：`0`、`1`、`2`、`3`、`4`、`ops`、`true`、`false`

### GetPlayerModList

控制 `/getPlayerModList` 命令的权限。

- 类型：`String`
- 默认值：`false`
- 可选值：`0`、`1`、`2`、`3`、`4`、`ops`、`true`、`false`

## 音乐

### AmethystShardMusicChannel

控制紫水晶碎片音乐频道的总开关。

- 类型：`boolean`
- 默认值：`false`

开启后可使用 `++cp music`、紫水晶碎片快捷入口和多人音乐频道。
