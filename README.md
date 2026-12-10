# CarpetPlus website framework

This directory is intended for the dedicated `website` branch.

The framework scans branches in `ohhapple/CarpetPlus`. A branch is included when
its `website/metadata.json` contains:

```json
{
  "publish": true
}
```

Version branches provide their Markdown files under `website/docs/`. The website
does not read mod build properties; publication and labels are controlled only
by `website/metadata.json`.

Production build:

```powershell
npm install
npm run collect
npm run build
```

Preview the exact generated production files:

```powershell
npm run serve -- --open
```

`npm run collect` reads only the current repository's `origin` branches.
