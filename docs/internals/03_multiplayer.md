# Multiplayer boundaries

The Node and Vite hosts use [the same upgrade handler](../../rooms.ts). Keep the browser on the page's origin so LAN and HTTPS clients connect to their own host. [Arena](../../src/arenaConnection.ts) and [race](../../src/race/connection.ts) share [RoomSocket](../../src/roomSocket.ts) for connection timeouts, retries and seat recovery. Each adapter validates its own messages.

## Recovering a seat

An unexpected close may reserve a seat while a bot takes over. Reclaiming it rotates the ticket. An explicit leave should release resources immediately. Treat callbacks from an old socket as stale, even if the room code is unchanged.

A reconnect must establish a fresh validated session. In an arena, rebuild static layout data from the welcome, then start the binary stream from a keyframe. The room also needs a fresh baseline after skipping a slow client. See the [wire format](../../protocol/README.md) and [lifecycle examples](../../tests/matchmaker.test.ts).

## Changing a message

Check the sender, Valibot decoder, restored state and late-join behavior together. A valid Protobuf envelope can carry incompatible game data. Review [roomVersion](../../src/roomProtocol.ts) for incompatible semantics, the map version for changed layouts, and the [schema](../../protocol/) for binary changes. Exercise malformed input as well as a round trip.

Slipstream validates complete JSON frames and transfers hosting when a host leaves. Keep its actions typed from [its own schemas](../../src/race/protocol.ts). When a driver returns after the finish, send the final standings before the rematch lobby. A player already voting can ignore the repeated standings.

The [race host](../../raceRooms.ts) steps twice per broadcast. It keeps short item presses and drift taps that arrive between updates. The browser [projects display poses](../../src/race/motion.ts) for at most two broadcast intervals. Only the renderer uses those copies for motion, rescue and the finish roll. Standings, item targets, lap times and contacts use the shared simulation state. When the driver schema changes, bump the race protocol and ship the client and host together.

### Party rooms

Arena and race adapters supply the [shared lobby](../../src/PartyRoom.vue) with their own vote choices and player art. [LobbySession](../../lobbySession.ts) owns the bounded chat history, message throttling and ready countdown. Validate actions at the protocol boundary, derive sender names on the host and clear history when the game starts. Only lobby updates carry chat. Slipstream prefixes lobby JSON with `!` and keeps the running race snapshots separate. The first connected player still in the room hosts and wins tied votes among the tied choices.

Arena lobbies hold the next setup separately from the finished simulation. Only the current private host can change it. Seat count must cover every occupied or reserved index. Mode changes select a compatible map and roster and restore that mode’s rules and pin. The setup revision prevents an in-flight ready click from confirming a changed setup. Each new seat notice resets the arena decoder and session before the next welcome.

[Matchmaker](../../matchmaker.ts) and [race rooms](../../raceRooms.ts) share a code namespace. When the host switches games in a private lobby, the destination reserves the group’s seats and takes the lobby session before the source releases its sockets. [RoomSocket](../../src/roomSocket.ts) follows the switch close code using the existing private ticket. An old invite follows the same route without a ticket and still needs an unlocked room with space. A transfer waits for prior reservations to resolve. The destination restores the original host order and waits for arrivals or reservation expiry before starting a countdown. Ship both protocols with their clients.

### Slipstream championships

The [join schema](../../src/race/protocol.ts) checks the catalogue of circuit IDs and versioned layout fingerprints. The event chosen in the garage supplies the default vote. The server starts the winning event when all human drivers are ready. Each frame identifies the course and includes one timer per coin and one per item box in layout order. A stacked pair shares a timer. Frames also carry the position and gap recorded for each pending roll and the next eligible race time for each limited item. Only the [room host process](../../raceRooms.ts) awards points online.

[Grand Prix](../../src/race/grandPrix.ts) stores points by seat. Between rounds the room freezes the results and keeps the socket open. The host can advance once scores are final. A completed cup or single race opens a fresh lobby for the same group. Each player can leave results independently. Each round creates fresh drivers, item timers and inputs. Replacement bots retain their seat. Local play uses the same scoring functions.
