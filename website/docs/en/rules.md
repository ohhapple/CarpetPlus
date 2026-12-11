---
title: Rules
sidebar_position: 2
---

# {red}Rules{/red}

```red
/carpet <rule> <value>
```

Most rules are also available in the client rule GUI.

### Wind Bullet Rasengan Shuriken（{cyan}SuperWindCharge{/cyan}）

Enables the special wind-charge behavior.

- Type: {blue}`boolean`{/blue}
- Default: {orange}`false`{/orange}
- Values: {green}`false`{/green}, {green}`true`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### The villagers have been breeding（{cyan}VillageAlwaysBreed{/cyan}）

Keeps villagers able to breed.

- Type: {blue}`boolean`{/blue}
- Default: {orange}`false`{/orange}
- Values: {green}`false`{/green}, {green}`true`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### Super Sponge Mode（{cyan}SuperSponge{/cyan}）

Enables extended sponge behavior.

- Type: {blue}`String`{/blue}
- Default: {orange}`false`{/orange}
- Values: {green}`false`{/green}, {green}`water`{/green}, {green}`lava`{/green}, {green}`both`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### Super Sponge Effective Radius (Super Sponge Required)（{cyan}SuperSpongeRadius{/cyan}）

Sets the super sponge radius.

- Type: {blue}`int`{/blue}
- Default: {orange}`6`{/orange}
- Common values: {green}`0`{/green}, {green}`6`{/green}, {green}`10`{/green}, {green}`20`{/green}, {green}`100`{/green}
- Must be {yellow}non-negative{/yellow}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### concretePowderBurnsGlass（{cyan}concreteBurnedIntoglass{/cyan}）

Enables recipes that turn concrete powder into matching stained glass.

- Type: {blue}`boolean`{/blue}
- Default: {orange}`false`{/orange}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### shulkerBoxNesting（{cyan}ShulkerBoxNested{/cyan}）

Controls shulker box nesting.

- Type: {blue}`String`{/blue}
- Default: {orange}`false`{/orange}
- Values:
  - {green}`false`{/green}: no nesting
  - {green}`player`{/green}: player actions only
  - {green}`redstone`{/green}: hoppers and dispensers only
  - {green}`both`{/green}: all actions
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### thePotionsAreStackable（{cyan}StackablePotion{/cyan}）

Potion stack size.

- Type: {blue}`int`{/blue}
- Default: {orange}`1`{/orange}
- Values: {green}`1`{/green}, {green}`16`{/green}, {green}`64`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### enchantedBooksAreStackable（{cyan}StackableEnchantedBook{/cyan}）

Enchanted book stack size.

- Type: {blue}`int`{/blue}
- Default: {orange}`1`{/orange}
- Values: {green}`1`{/green}, {green}`16`{/green}, {green}`64`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### theTotemOfImmortalityCanBeStacked（{cyan}StackableTotemOfUndying{/cyan}）

Totem of Undying stack size.

- Type: {blue}`int`{/blue}
- Default: {orange}`1`{/orange}
- Values: {green}`1`{/green}, {green}`16`{/green}, {green}`64`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### StackableMilkBucket（{cyan}StackableMilkBucket{/cyan}）

Milk bucket stack size.

- Type: {blue}`int`{/blue}
- Default: {orange}`1`{/orange}
- Values: {green}`1`{/green}, {green}`16`{/green}, {green}`64`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### equipmentDoesNotConsumeDurability（{cyan}EquipmentUnbreak{/cyan}）

Prevents equipment durability loss.

- Type: {blue}`boolean`{/blue}
- Default: {orange}`false`{/orange}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

### CarpetPlus network protocol handles the master switch（{cyan}CarpetPlusNetwork{/cyan}）

Master switch for CarpetPlus networking.

- Type: {blue}`boolean`{/blue}
- Default: {orange}`true`{/orange}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`plus_network`{/purple}

When disabled, multiplayer queues, channel state, mod lists, and remote queries are unavailable.

### getServerPlayerFPS（{cyan}GetPlayerFps{/cyan}）

Permission for `/getPlayerFps`.

- Type: {blue}`String`{/blue}
- Default: {orange}`false`{/orange}
- Values: {green}`0`{/green}, {green}`1`{/green}, {green}`2`{/green}, {green}`3`{/green}, {green}`4`{/green}, {green}`ops`{/green}, {green}`true`{/green}, {green}`false`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`plus_network`{/purple}, {purple}`COMMAND`{/purple}

### getPlayerModList（{cyan}GetPlayerModList{/cyan}）

Permission for `/getPlayerModList`.

- Type: {blue}`String`{/blue}
- Default: {orange}`false`{/orange}
- Values: {green}`0`{/green}, {green}`1`{/green}, {green}`2`{/green}, {green}`3`{/green}, {green}`4`{/green}, {green}`ops`{/green}, {green}`true`{/green}, {green}`false`{/green}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`plus_network`{/purple}, {purple}`COMMAND`{/purple}

### amethystFragmentMusicChannel（{cyan}AmethystShardMusicChannel{/cyan}）

Master switch for the amethyst shard music channel.

- Type: {blue}`boolean`{/blue}
- Default: {orange}`false`{/orange}
- Categories: {purple}`OHHAPPLE`{/purple}, {purple}`FEATURE`{/purple}

Enables `++cp music`, the amethyst shard shortcut, and multiplayer channels.
