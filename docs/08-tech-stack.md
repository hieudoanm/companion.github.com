# 08 — Tech Stack

| Layer        | Technology                                       |
| ------------ | ------------------------------------------------ |
| Extension    | TypeScript, webpack, WebExtension MV2 + MV3      |
| DOM          | Content script on `<all_urls>`                   |
| APIs         | `storage.sync`, tabs/navigation                  |
| Testing      | Vitest + jsdom                                   |
| Lint         | ESLint, `web-ext lint`                           |
| Monorepo     | pnpm workspaces + Turborepo                      |
| Assets       | SVG sources → `svg-to-png.sh`/`sync-assets.sh`   |
| CI           | GitHub Actions → `latest` release artifacts      |
