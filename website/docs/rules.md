---
title: Carpet 规则
sidebar_position: 2
---

# {red}Carpet 规则{/red}

规则使用 Carpet 命令修改：

```red
/carpet <规则名> <值>
```

大部分规则也可以通过客户端规则 GUI 编辑。

### 风弹螺旋丸手里剑（{cyan}SuperWindCharge{/cyan}）

启用特殊的风弹螺旋丸手里剑行为。

- 类型：{blue}`boolean`{/blue}
- 默认值：{orange}`false`{/orange}
- 可选值：{green}`false`{/green}、{green}`true`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 村民一直繁殖（{cyan}VillageAlwaysBreed{/cyan}）

让村民持续保持可繁殖状态。

- 类型：{blue}`boolean`{/blue}
- 默认值：{orange}`false`{/orange}
- 可选值：{green}`false`{/green}、{green}`true`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 超级海绵模式（{cyan}SuperSponge{/cyan}）

启用扩展海绵行为。

- 类型：{blue}`String`{/blue}
- 默认值：{orange}`false`{/orange}
- 可选值：{green}`false`{/green}、{green}`water`{/green}、{green}`lava`{/green}、{green}`both`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 超级海绵生效半径(需开启超级海绵)（{cyan}SuperSpongeRadius{/cyan}）

设置超级海绵的作用半径。

- 类型：{blue}`int`{/blue}
- 默认值：{orange}`6`{/orange}
- 常用值：{green}`0`{/green}、{green}`6`{/green}、{green}`10`{/green}、{green}`20`{/green}、{green}`100`{/green}
- 值必须为{yellow}非负数{/yellow}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 混凝土粉末烧玻璃（{cyan}concreteBurnedIntoglass{/cyan}）

启用混凝土粉末烧制为对应颜色玻璃的自定义配方。

- 类型：{blue}`boolean`{/blue}
- 默认值：{orange}`false`{/orange}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 潜影盒嵌套（{cyan}ShulkerBoxNested{/cyan}）

控制哪些操作允许潜影盒嵌套。

- 类型：{blue}`String`{/blue}
- 默认值：{orange}`false`{/orange}
- 可选值：
  - {green}`false`{/green}：禁止嵌套
  - {green}`player`{/green}：只允许玩家操作
  - {green}`redstone`{/green}：只允许漏斗或发射器等红石操作
  - {green}`both`{/green}：全部允许
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 药水可堆叠（{cyan}StackablePotion{/cyan}）

设置药水的最大堆叠数量。

- 类型：{blue}`int`{/blue}
- 默认值：{orange}`1`{/orange}
- 可选值：{green}`1`{/green}、{green}`16`{/green}、{green}`64`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 附魔书可堆叠（{cyan}StackableEnchantedBook{/cyan}）

设置附魔书的最大堆叠数量。

- 类型：{blue}`int`{/blue}
- 默认值：{orange}`1`{/orange}
- 可选值：{green}`1`{/green}、{green}`16`{/green}、{green}`64`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 不死图腾可堆叠（{cyan}StackableTotemOfUndying{/cyan}）

设置不死图腾的最大堆叠数量。

- 类型：{blue}`int`{/blue}
- 默认值：{orange}`1`{/orange}
- 可选值：{green}`1`{/green}、{green}`16`{/green}、{green}`64`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 奶桶可堆叠（{cyan}StackableMilkBucket{/cyan}）

设置奶桶的最大堆叠数量。

- 类型：{blue}`int`{/blue}
- 默认值：{orange}`1`{/orange}
- 可选值：{green}`1`{/green}、{green}`16`{/green}、{green}`64`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### 装备不消耗耐久（{cyan}EquipmentUnbreak{/cyan}）

让装备不消耗耐久。

- 类型：{blue}`boolean`{/blue}
- 默认值：{orange}`false`{/orange}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

### CarpetPlus网络协议处理总开关（{cyan}CarpetPlusNetwork{/cyan}）

CarpetPlus 网络协议处理总开关。

- 类型：{blue}`boolean`{/blue}
- 默认值：{orange}`true`{/orange}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`plus_network`{/purple}

关闭后，多人队列、频道状态、客户端模组清单和部分远程查询功能将不可用。

### 获取服务器玩家FPS（{cyan}GetPlayerFps{/cyan}）

控制 `/getPlayerFps` 命令的权限。

- 类型：{blue}`String`{/blue}
- 默认值：{orange}`false`{/orange}
- 可选值：{green}`0`{/green}、{green}`1`{/green}、{green}`2`{/green}、{green}`3`{/green}、{green}`4`{/green}、{green}`ops`{/green}、{green}`true`{/green}、{green}`false`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`plus_network`{/purple}、{purple}`COMMAND`{/purple}

### 获取玩家模组列表（{cyan}GetPlayerModList{/cyan}）

控制 `/getPlayerModList` 命令的权限。

- 类型：{blue}`String`{/blue}
- 默认值：{orange}`false`{/orange}
- 可选值：{green}`0`{/green}、{green}`1`{/green}、{green}`2`{/green}、{green}`3`{/green}、{green}`4`{/green}、{green}`ops`{/green}、{green}`true`{/green}、{green}`false`{/green}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`plus_network`{/purple}、{purple}`COMMAND`{/purple}

### 紫水晶碎片音乐频道（{cyan}AmethystShardMusicChannel{/cyan}）

控制紫水晶碎片音乐频道的总开关。

- 类型：{blue}`boolean`{/blue}
- 默认值：{orange}`false`{/orange}
- 分类：{purple}`OHHAPPLE`{/purple}、{purple}`FEATURE`{/purple}

开启后可使用 `++cp music`、紫水晶碎片快捷入口和多人音乐频道。
