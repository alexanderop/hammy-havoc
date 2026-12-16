#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
rustc --edition 2024 -D warnings -O rust/benchmark.rs -o "$tmp/benchmark"
checksum=$("$tmp/benchmark")
node --import tsx tools/flightBenchmark.ts "$checksum"
