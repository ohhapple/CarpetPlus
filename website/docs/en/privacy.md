---
title: Accounts and privacy
sidebar_position: 7
---

# Accounts and privacy

Platform login is optional. Public search, recommendations, local favorites, and playable content remain available without signing in.

## Local data

Only stored on the client:

- Cookies and `MUSIC_U`
- QR login keys
- Account profile
- Login credentials

Credentials use private AES-GCM encryption with a per-installation key. Windows uses DPAPI CurrentUser when available.

## Do not share

- Cookies or `MUSIC_U`
- QR login keys
- Login files or `data-key`
- Screenshots containing account or server details
- Logs containing private data

Credentials are not sent to Minecraft servers or CarpetPlus packets.

## Platform limits

CarpetPlus does not bypass login, membership, payment, copyright, or regional restrictions.
