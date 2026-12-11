---
title: Commands
sidebar_position: 3
---

# {red}Commands{/red}

## {red}`/getPlayerFps`{/red}

Requests the render frame rate from an online client.

```red
/getPlayerFps <player>
/getPlayerFps help
```

Requirements:

- The {cyan}`GetPlayerFps`{/cyan} rule allows the sender.
- The target client {green}supports{/green} CarpetPlus FPS queries.
- CarpetPlus networking is {green}enabled{/green}.

## {red}`/getPlayerModList`{/red}

Returns an online player's mod list.

```red
/getPlayerModList <player>
/getPlayerModList help
```

Requirements:

- {cyan}`CarpetPlusNetwork`{/cyan} is {green}enabled{/green}.
- The {cyan}`GetPlayerModList`{/cyan} rule allows the sender.
- The target client {green}completed{/green} the CarpetPlus handshake.

The result includes mod IDs, versions, types, and parent mod IDs.

## Rule GUI key

The default key is {yellow}`V`{/yellow}. Change it under {purple}**CarpetPlus**{/purple} in vanilla controls.

Requirements:

- {cyan}`CarpetPlusNetwork`{/cyan} is {green}enabled{/green}.
- The player has permission to view or edit rules.
