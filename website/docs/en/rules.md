---
title: Rules
sidebar_position: 3
---

# Rules

```text
/carpet <rule> <value>
```

Most rules are also available in the client rule GUI.

## Player and mobs

### SuperWindCharge

Enables the special wind-charge behavior.

- Type: `boolean`
- Default: `false`
- Values: `false`, `true`

### VillageAlwaysBreed

Keeps villagers able to breed.

- Type: `boolean`
- Default: `false`
- Values: `false`, `true`

## Super sponge

### SuperSponge

Enables extended sponge behavior.

- Type: `String`
- Default: `false`
- Values: `false`, `water`, `lava`, `both`

### SuperSpongeRadius

Sets the super sponge radius.

- Type: `int`
- Default: `6`
- Common values: `0`, `6`, `10`, `20`, `100`
- Must be non-negative

## Recipes and blocks

### concreteBurnedIntoglass

Enables recipes that turn concrete powder into matching stained glass.

- Type: `boolean`
- Default: `false`

### ShulkerBoxNested

Controls shulker box nesting.

- Type: `String`
- Default: `false`
- Values:
  - `false`: no nesting
  - `player`: player actions only
  - `redstone`: hoppers and dispensers only
  - `both`: all actions

## Stackable items

Values are `1`, `16`, or `64`. Default: `1`.

### StackablePotion

Potion stack size.

### StackableEnchantedBook

Enchanted book stack size.

### StackableTotemOfUndying

Totem of Undying stack size.

### StackableMilkBucket

Milk bucket stack size.

## Equipment

### EquipmentUnbreak

Prevents equipment durability loss.

- Type: `boolean`
- Default: `false`

## Network and commands

### CarpetPlusNetwork

Master switch for CarpetPlus networking.

- Type: `boolean`
- Default: `true`

When disabled, multiplayer queues, channel state, mod lists, and remote queries are unavailable.

### GetPlayerFps

Permission for `/getPlayerFps`.

- Type: `String`
- Default: `false`
- Values: `0`, `1`, `2`, `3`, `4`, `ops`, `true`, `false`

### GetPlayerModList

Permission for `/getPlayerModList`.

- Type: `String`
- Default: `false`
- Values: `0`, `1`, `2`, `3`, `4`, `ops`, `true`, `false`

## Music

### AmethystShardMusicChannel

Master switch for the amethyst shard music channel.

- Type: `boolean`
- Default: `false`

Enables `++cp music`, the amethyst shard shortcut, and multiplayer channels.
