# Move this framework to the website branch

1. Create an orphan `website` branch.
2. Copy the contents of this directory to the repository root on that branch.
3. Do not copy generated `docs-branches/`, `dist/`, or `versions.generated.json`.
4. Commit the framework. Dependencies are limited to the pinned Markdown renderer
   in `package.json`.
5. Push the `website` branch.
6. In GitHub repository settings, set Pages to deploy with GitHub Actions.
7. Run the `Build and deploy website` workflow once.

The workflow scans branches from this repository only. A version branch is
published when it contains `website/metadata.json` with `"publish": true`. The
website does not read `gradle.properties` or any other mod build metadata.

The local preview uses the same collector, static generator, Markdown files,
CSS, and JavaScript as the GitHub Pages workflow. It does not start a
development-mode approximation of the site.

From the current 26.4 workspace, run:

```powershell
.\build\start-website-preview.cmd
```

The preview script uses Codex's bundled Node.js when Node.js is not installed
system-wide. A separate Node.js installation is not required on this machine.

Version branch changes request a new website build through
`.github/workflows/request-docs.yml`. The website workflow accepts no external
repository URL or third-party content source.
