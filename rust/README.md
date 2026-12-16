# Flight simulation

The arena server, local matches and client prediction use the same Rust jump,
gravity, thrust and fuel rules through `src/jetpack.ts`. Terrain, horizontal
movement and the rest of the game still run in TypeScript. The browser and
Node instantiate the checked-in WebAssembly bytes once per JS context. A
regular game build needs no Rust toolchain or separate asset request.

## Regenerate and verify

From the repository root, use the same compiler as the generated artifact.
The Rust sources have no crate dependencies.

```sh
rustup toolchain install 1.95.0 --profile minimal --target wasm32-unknown-unknown
export RUSTUP_TOOLCHAIN=1.95.0
rust/build.sh
rust/build.sh check
pnpm exec vitest run tests/jetpack.test.ts tests/footwork.test.ts
rust/benchmark.sh
```

For CI run only the check, tests and benchmark after installing the toolchain.
The check regenerates into a temporary directory and compares bytes. The
benchmark builds a native Rust executable and runs the same one-million-tick
flight sequence in native Rust, WebAssembly under Node, and the previous
TypeScript implementation in `tests/jetpackReference.ts`. It fails on different
checksums. Timings include the JS-to-WASM calls for the WebAssembly run.
They measure only the flight subsystem. Keep the tests as an independent
reference when changing either side of the interface.
