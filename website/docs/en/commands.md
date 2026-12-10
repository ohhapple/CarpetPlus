---
title: Commands
sidebar_position: 4
---

# Commands

## `/getPlayerFps`

Requests the render frame rate from an online client.

```text
/getPlayerFps <player>
/getPlayerFps help
```

Requirements:

- The `GetPlayerFps` rule allows the sender.
- The target client supports CarpetPlus FPS queries.
- CarpetPlus networking is enabled.

## `/getPlayerModList`

Returns an online player's mod list.

```text
/getPlayerModList <player>
/getPlayerModList help
```

Requirements:

- `CarpetPlusNetwork` is enabled.
- The `GetPlayerModList` rule allows the sender.
- The target client completed the CarpetPlus handshake.

The result includes mod IDs, versions, types, and parent mod IDs.

## Rule GUI key

The default key is `V`. Change it under **CarpetPlus** in vanilla controls.

Requirements:

- `CarpetPlusNetwork` is enabled.
- The player has permission to view or edit rules.
