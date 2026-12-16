# Simulation and prediction

[Local play](../../src/Match.vue) accumulates elapsed time and advances fixed steps. The [room host](../../matchmaker.ts) advances multiple steps per broadcast. An input may span several steps or arrive between them.

- Model continuous movement as held state. Retain one-shot presses until consumed, then clear them. Check both a short tap and a held control when changing an input.
- Use tick time for game rules. Pass timestamps into room lifecycle decisions so a test can cross a timeout boundary with two explicit calls.
- [Prediction](../../src/prediction.ts) replays unacknowledged movement through the [shared movement code](../../src/prediction/movePilot.ts). Never feed a smoothing offset back into physics. Reset history at discontinuities such as respawn or entering a vehicle.
- Flight changes must agree across browser, host and prediction. Follow the [Rust verification procedure](../../rust/README.md) and keep the independent reference test useful.

For an issue that appears only under jitter, first replay the input and acknowledgement sequence in [the prediction suite](../../tests/prediction.test.ts). Use a two-client journey if the defect needs a real socket or browser input.
