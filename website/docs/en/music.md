---
title: Music player
sidebar_position: 5
---

# Music player

## Open

Enable the channel:

```text
/carpet AmethystShardMusicChannel true
```

Open the player with either action:

- Enter `++cp music` in chat.
- Right-click while holding an amethyst shard.

## Search

Results include songs, playlists, artists, and albums. Changing the category keeps the current query.

Discovery sections:

- Daily recommendations
- Private roaming
- Radar playlists
- Daily mixes
- Charts
- Scene radio
- Category playlists

## Lyrics

- Current-player lyrics
- Screen lyrics
- World-space 3D lyrics
- Mini-player HUD

World lyrics support:

- **Pointer follow**: follows the current view.
- **World 3D**: fixed at the left, center, or right world position.

Character-level timing is preferred. Line-only timing advances proportionally.

A gap of at least 1.5 seconds is shown as `♪ Interlude`.

## Favorites and playlists

- Favorites and playlists use an encrypted import/export format.

## Multiplayer channels

Enable both rules:

```text
/carpet CarpetPlusNetwork true
/carpet AmethystShardMusicChannel true
```

### Server authority

The server owns:

- Channel creation and membership
- Current track and progress
- Shared queue
- Permission checks
- Client capabilities
- Feature degradation

The server makes the final permission decision.

### Compatibility

- CarpetPlus negotiates supported features during the handshake.
- New clients use only features supported by an old server.
- New server features are not sent to clients that cannot decode them.

## Accounts and privacy

Platform login is optional. Public search, recommendations, local favorites, and playable content remain available without signing in.

### Local data

Only stored on the client:

- Cookies and `MUSIC_U`
- QR login keys
- Account profile
- Login credentials

Credentials use private AES-GCM encryption with a per-installation key. Windows uses DPAPI CurrentUser when available.

### Do not share

- Cookies or `MUSIC_U`
- QR login keys
- Login files or `data-key`
- Screenshots containing account or server details
- Logs containing private data

Credentials are not sent to Minecraft servers or CarpetPlus packets.

### Platform limits

CarpetPlus does not bypass login, membership, payment, copyright, or regional restrictions.
