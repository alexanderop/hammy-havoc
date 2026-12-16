# Measuring regressions

Separate the cost of advancing the game from the cost of delivering and drawing it. Hold the map, roster, machine and workload constant when comparing revisions.

| Suspected cost          | Evidence                                                         | What it leaves out                             |
| ----------------------- | ---------------------------------------------------------------- | ---------------------------------------------- |
| Simulation              | `pnpm test tests/performance.test.ts` and `pnpm maps:bench 1200` | Browser rendering and socket delivery          |
| Snapshot size and codec | `pnpm net:bench 1200`                                            | Network headers, client validation and latency |
| Rendering               | `pnpm test:fps` on an idle hardware GPU                          | Real display pacing with the frame cap enabled |
| Display pacing          | `FPS_DISPLAY=1 pnpm test:fps` or F3 in a match                   | Strict GPU pass/fail thresholds                |

Compare slow windows as well as mean throughput. A periodic allocation or shadow update can spoil one frame while the average still looks healthy. Keep [display targets](../../src/performance.ts), [the test workload](../../tests/performance.pw.ts) and [measurement procedure](../../README.md#running-the-120-fps-regression-test) aligned. Report the GPU and resolution with results. A software-rendered CI journey proves functionality only.
