# Local Oxlint rules

Vendored from [dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop/tree/63dbb09f73438e550a6991dc6d778f979ffbf183/src) under the [MIT license](LICENSE). The rule implementations and shared helpers are unchanged. The entry point registers only the 14 rules enabled in the root Oxlint configuration.

Keep Prettier in charge of spacing. Geometry code uses the word `shape`, and runtime boundaries use `unknown` parameters and `typeof` checks. The four generic rules covering those patterns are omitted. The server uses Effect for its runtime. Keep game-specific checks in the [local plugin](../hammy.ts) so this vendored code stays comparable to upstream.

When updating, review the selected files against the pinned revision, keep `oxlint` and `@oxlint/plugins` at matching versions and run `pnpm check`. The plugin is type-checked and excluded from linting itself.
