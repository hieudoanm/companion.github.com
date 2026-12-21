# 09 — Testing Strategy

- **Unit tests** — `lib/links.ts` URL classification under vitest/jsdom;
  settings helpers. Desktop app React components, routes, GitHub API cache,
  and Wrapped statistics are covered by Vitest with 80% coverage thresholds;
  the Tauri shell's testable construction path is covered by Rust unit tests
  and `cargo llvm-cov`.
- **Lint** — `pnpm lint:check` (eslint) + `make lint` (`web-ext lint`
  on `dist/v2`/`dist/v3`, 0 errors).
- **Build** — `pnpm build` (webpack dual) + `make package` (six
  artifacts).
- **Acceptance:** typecheck/lint/test/build green; `web-ext lint` clean;
  packaged artifacts install and intercept GitHub links.
