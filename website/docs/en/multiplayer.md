---
title: Multiplayer channels
sidebar_position: 6
---

# Multiplayer channels

Enable both rules:

```text
/carpet CarpetPlusNetwork true
/carpet AmethystShardMusicChannel true
```

## Server authority

The server owns:

- Channel creation and membership
- Current track and progress
- Shared queue
- Permission checks
- Client capabilities
- Feature degradation

The server makes the final permission decision.

## Compatibility

- CarpetPlus negotiates supported features during the handshake.
- New clients use only features supported by an old server.
- New server features are not sent to clients that cannot decode them.
