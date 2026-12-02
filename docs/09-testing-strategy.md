# 09 — Testing Strategy

- **Unit tests** — `lib/links.ts` URL classification under vitest/jsdom;
  settings helpers.
- **Lint** — `pnpm lint:check` (eslint) + `make lint` (`web-ext lint`
  on `dist/v2`/`dist/v3`, 0 errors).
- **Build** — `pnpm build` (webpack dual) + `make package` (six
  artifacts).
- **Acceptance:** typecheck/lint/test/build green; `web-ext lint` clean;
  packaged artifacts install and intercept GitHub links.
