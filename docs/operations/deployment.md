# Verifying a release

## Static build

`pnpm build:pages` uses relative asset URLs and disables room entry. Check that the locker, bot matches and solo racing work from a subpath. The [Pages workflow](../../.github/workflows/pages.yml) adds the showcase video and publishes the artifact. A local build proves compilation. Verify the published site separately.

## Hosted multiplayer

Build the web bundle and server from the same revision. [The container](../../Dockerfile) packages the client and the live TypeScript host. The server stores rooms in memory, so use one replica and expect a restart to end active sessions. A proxy must forward WebSocket upgrades for both `/arena` and `/race` on the page origin.

1. Run `pnpm build` and `pnpm start`. Check that `GET /health` reports readiness.
2. In another terminal run `pnpm exec tsx tools/roomSmoke.ts http://localhost:3000` to exercise reconnects. Adjust the port if necessary.
3. For an intended test host, run the [multiplayer journeys](../../tests/multiplayer.pw.ts) and [race journeys](../../tests/slipstream.pw.ts) with `MULTIPLAYER_ORIGIN` set to its origin. These create real rooms.
4. If the lobby loads but a join fails, check socket routing and matching client, protocol and layout versions. Reload an old tab after deploying an incompatible update.

A successful push or build does not verify the deployed WebSocket paths.

## Trailer

The lobby links to [the multiplayer trailer](https://hammy-havoc-production.up.railway.app/trailer/). Both builds use the independent [HTML entry](../../trailer/index.html). If the public domain changes, update the canonical and social preview URLs there.

Keep the web copy, English WebVTT track and cover together in `public/trailer/`. The page loads the video on demand. After a release, run `MULTIPLAYER_ORIGIN=https://hammy-havoc-production.up.railway.app pnpm exec playwright test tests/trailer.pw.ts` to check the lobby link, playback, sharing, captions and HTTP byte ranges.
