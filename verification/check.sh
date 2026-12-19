#!/bin/sh
set -eu

# Homebrew's JDK may be installed without being registered with macOS.
if [ -n "${JAVA_HOME:-}" ]; then
  PATH="$JAVA_HOME/bin:$PATH"
elif [ "$(uname -s)" = Darwin ] && command -v brew >/dev/null; then
  PATH="$(brew --prefix)/opt/openjdk@21/bin:$PATH"
fi

# Apalache writes compiler logs in its working directory.
model="$PWD/verification/$1.qnt"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
quint verify "$model" --backend=tlc --invariant="$2" --verbosity=3
