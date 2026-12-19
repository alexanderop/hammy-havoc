#!/bin/sh
# Check each property separately so the first violation cannot hide the others.
set -eu
result=0
check() {
  printf '\nChecking %s in %s\n' "$2" "$1"
  sh verification/check.sh "$1" "$2" || result=1
}
check cupTiming deadlineKept
check cupTiming noBotDeadline
check cupTiming onceByTimeout
check cupTiming personalBest
check cupTicks frozenOrder
check cupResults hostCanAdvance
check cupResults frozenResults
exit "$result"
