---
title: Rules
sidebar_position: 2
---

# Rules

```red
/carpet <rule> <value>
```

Most rules are also available in the client rule GUI.

### Wind Bullet Rasengan Shuriken（SuperWindCharge）

Enables the special wind-charge behavior.

- Type: `boolean`
- Default: `false`
- Values: `false`, `true`
- Categories: `OHHAPPLE`, `FEATURE`

### The villagers have been breeding（VillageAlwaysBreed）

Keeps villagers able to breed.

- Type: `boolean`
- Default: `false`
- Values: `false`, `true`
- Categories: `OHHAPPLE`, `FEATURE`

### Super Sponge Mode（SuperSponge）

Enables extended sponge behavior.

- Type: `String`
- Default: `false`
- Values: `false`, `water`, `lava`, `both`
- Categories: `OHHAPPLE`, `FEATURE`

### Super Sponge Effective Radius (Super Sponge Required)（SuperSpongeRadius）

Sets the super sponge radius.

- Type: `int`
- Default: `6`
- Common values: `0`, `6`, `10`, `20`, `100`
- Must be non-negative
- Categories: `OHHAPPLE`, `FEATURE`

### concretePowderBurnsGlass（concreteBurnedIntoglass）

Enables recipes that turn concrete powder into matching stained glass.

- Type: `boolean`
- Default: `false`
- Categories: `OHHAPPLE`, `FEATURE`

### shulkerBoxNesting（ShulkerBoxNested）

Controls shulker box nesting.

- Type: `String`
- Default: `false`
- Values:
  - `false`: no nesting
  - `player`: player actions only
  - `redstone`: hoppers and dispensers only
  - `both`: all actions
- Categories: `OHHAPPLE`, `FEATURE`

### thePotionsAreStackable（StackablePotion）

Potion stack size.

- Type: `int`
- Default: `1`
- Values: `1`, `16`, `64`
- Categories: `OHHAPPLE`, `FEATURE`

### enchantedBooksAreStackable（StackableEnchantedBook）

Enchanted book stack size.

- Type: `int`
- Default: `1`
- Values: `1`, `16`, `64`
- Categories: `OHHAPPLE`, `FEATURE`

### theTotemOfImmortalityCanBeStacked（StackableTotemOfUndying）

Totem of Undying stack size.

- Type: `int`
- Default: `1`
- Values: `1`, `16`, `64`
- Categories: `OHHAPPLE`, `FEATURE`

### StackableMilkBucket（StackableMilkBucket）

Milk bucket stack size.

- Type: `int`
- Default: `1`
- Values: `1`, `16`, `64`
- Categories: `OHHAPPLE`, `FEATURE`

### equipmentDoesNotConsumeDurability（EquipmentUnbreak）

Prevents equipment durability loss.

- Type: `boolean`
- Default: `false`
- Categories: `OHHAPPLE`, `FEATURE`

### CarpetPlus network protocol handles the master switch（CarpetPlusNetwork）

Master switch for CarpetPlus networking.

- Type: `boolean`
- Default: `true`
- Categories: `OHHAPPLE`, `plus_network`

When disabled, multiplayer queues, channel state, mod lists, and remote queries are unavailable.

### getServerPlayerFPS（GetPlayerFps）

Permission for `/getPlayerFps`.

- Type: `String`
- Default: `false`
- Values: `0`, `1`, `2`, `3`, `4`, `ops`, `true`, `false`
- Categories: `OHHAPPLE`, `plus_network`, `COMMAND`

### getPlayerModList（GetPlayerModList）

Permission for `/getPlayerModList`.

- Type: `String`
- Default: `false`
- Values: `0`, `1`, `2`, `3`, `4`, `ops`, `true`, `false`
- Categories: `OHHAPPLE`, `plus_network`, `COMMAND`

### amethystFragmentMusicChannel（AmethystShardMusicChannel）

Master switch for the amethyst shard music channel.

- Type: `boolean`
- Default: `false`
- Categories: `OHHAPPLE`, `FEATURE`

Enables `++cp music`, the amethyst shard shortcut, and multiplayer channels.
