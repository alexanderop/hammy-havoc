# Local development

Use Node 26 and the pnpm version in [CI](../../.github/workflows/maps.yml) to reproduce PR checks. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm dev
```

Open the URL Vite prints in a WebGL 2 browser. Vite attaches the room handlers to its own server. To exercise production serving, run `pnpm build` then `pnpm start`. The Node host uses `PORT` or 3000. Rebuild after changing browser code.

[Playwright](../../playwright.config.ts) starts its own production server on port 3912. Leave that port free. Unset `MULTIPLAYER_ORIGIN` for local tests. Use an explicit origin only for a server intended for those sessions. The component suite launches headless Chromium independently of the game host.

## Before handoff

Start with [focused tests](../internals/06_testing.md) and `pnpm check:changed`. For a full local check use `pnpm check && pnpm test:browser`. The [package scripts](../../package.json) are the command source of truth.

- Map changes need `pnpm maps:check` and a traversal check from the [map guide](../../MAPS.md).
- For a binary protocol change use `pnpm protocol:check`. It regenerates bindings and reports a diff against the index. Review the generated changes with the schema before staging them together.
- For flight changes use [the pinned Rust toolchain](../../rust/README.md). Routine game builds use the checked-in bytes.
- For timing or bandwidth changes follow the [measurement guide](../internals/07_performance.md).
