# 09 — Testing Strategy

- **Browser-extension unit tests** — colocated `__tests__/` suites cover URL
  classification, CI state mapping, storage helpers, the floating widget, and
  content-script integration under vitest/jsdom with 80% v8 coverage thresholds.
  Desktop app React components, routes, GitHub API cache, and Wrapped statistics
  are covered by Vitest with 80% coverage thresholds; the Tauri shell's testable
  construction path is covered by Rust unit tests and `cargo llvm-cov`.
- **Lint** — `pnpm lint:check` (eslint) + `web-ext lint` on
  `typescript/dist/v2`/`typescript/dist/v3` (v2 at 0 errors).
- **Build** — `pnpm build` (webpack dual) + `make package` (six artifacts).
- **Acceptance:** typecheck/lint/test/build green; `web-ext lint` clean;
  packaged artifacts install and intercept GitHub links.
