# Multiplayer boundaries

The Node and Vite hosts use [the same upgrade handler](../../rooms.ts). Keep the browser on the page's origin so LAN and HTTPS clients connect to their own host. [Arena](../../src/arenaConnection.ts) and [race](../../src/race/connection.ts) share [RoomSocket](../../src/roomSocket.ts) for connection timeouts, retries and seat recovery. Each adapter validates its own messages.

## Recovering a seat

An unexpected close may reserve a seat while a bot takes over. Reclaiming it rotates the ticket. An explicit leave should release resources immediately. Treat callbacks from an old socket as stale, even if the room code is unchanged.

A reconnect must establish a fresh validated session. In an arena, rebuild static layout data from the welcome, then start the binary stream from a keyframe. The room also needs a fresh baseline after skipping a slow client. See the [wire format](../../protocol/README.md) and [lifecycle examples](../../tests/matchmaker.test.ts).

## Changing a message

Check the sender, Valibot decoder, restored state and late-join behavior together. A valid Protobuf envelope can carry incompatible game data. Review [roomVersion](../../src/roomProtocol.ts) for incompatible semantics, the map version for changed layouts, and the [schema](../../protocol/) for binary changes. Exercise malformed input as well as a round trip.

Slipstream validates complete JSON frames and transfers hosting when a host leaves. Keep its actions typed from [its own schemas](../../src/race/protocol.ts). When a driver returns after the finish, send the final standings before the rematch lobby. A player already voting can ignore the repeated standings.

The [race host](../../raceRooms.ts) runs up to two simulation ticks per broadcast. It checks for a finished race before stepping and after each tick. A disconnect can leave only finished drivers, and a pass on the next tick must never change settled points. It keeps short item presses and drift taps that arrive between updates. The browser [projects display poses](../../src/race/motion.ts) for at most two broadcast intervals. Only the renderer uses those copies for motion, rescue and the finish roll. Standings, item targets, lap times and contacts use the shared simulation state. When the driver schema changes, bump the race protocol and ship the client and host together.

### Party rooms

Arena and race adapters supply the [shared lobby](../../src/PartyRoom.vue) with their own vote choices and player art. [LobbySession](../../lobbySession.ts) owns the bounded chat history, message throttling and ready countdown. Validate actions at the protocol boundary, derive sender names on the host and clear history when the game starts. Only lobby updates carry chat. Slipstream prefixes lobby JSON with `!` and keeps the running race snapshots separate. When an open seat becomes a bot, the bot takes a unique name so connected players and returning seat owners keep theirs. The first connected player still in the room hosts and wins tied votes among the tied choices.

Arena lobbies hold the next setup separately from the finished simulation. Only the current private host can change it. Seat count must cover every occupied or reserved index. Mode changes select a compatible map and roster and restore that mode’s rules and pin. The setup revision prevents an in-flight ready click from confirming a changed setup. Each new seat notice resets the arena decoder and session before the next welcome.

[Matchmaker](../../matchmaker.ts) and [race rooms](../../raceRooms.ts) share a code namespace. When the host switches games in a private lobby, the destination reserves the group’s seats and takes the lobby session before the source releases its sockets. [RoomSocket](../../src/roomSocket.ts) follows the switch close code using the existing private ticket. An old invite follows the same route without a ticket and still needs an unlocked room with space. A transfer waits for prior reservations to resolve. The destination restores the original host order and waits for arrivals or reservation expiry before starting a countdown. Ship both protocols with their clients.

### Checking host succession

During a switch, connected travelers keep their original order ahead of new arrivals. If the host leaves and a newcomer takes that seat before the last traveler connects, the next traveler still hosts. Otherwise the newcomer could lock the room or break a tied vote. [LobbySession](../../lobbySession.ts) records the destination member objects in reservation order. Reclaiming a seat keeps the same object across ticket changes. A new player gets a fresh object.

Run `pnpm verify:ownership` with JDK 21 on the path or set `JAVA_HOME`. The first run downloads Apalache into the Quint cache. The [Quint model](../../verification/ownership.qnt) uses TLC to explore all reachable states for one transfer, both destinations, all six orders of three travelers and one invitee using a spare or released seat. It checks the full connected order after every step through the last reservation. Disconnects, returns and departures can repeat. Any subset of reservations may expire together, so some traces need a timing check.

The model assumes valid membership events and exclusive seat allocation. It omits network delivery, ticket validation, countdown timing and later rounds. The same command runs the [matchmaker tests](../../tests/matchmaker.test.ts) against the TypeScript implementation. For a transfer change, also run the [two-way browser journey](../../tests/multiplayer.pw.ts) after building.

### Slipstream championships

The [join schema](../../src/race/protocol.ts) checks the catalogue of circuit IDs and versioned layout fingerprints. The event chosen in the garage supplies the default vote. The server starts the winning event when all human drivers are ready. Each frame identifies the course and includes one timer per coin and one per item box in layout order. A stacked pair shares a timer. Frames also carry the position and gap recorded for each pending roll and the next eligible race time for each limited item. Only the [room host process](../../raceRooms.ts) awards points online.

[Grand Prix](../../src/race/grandPrix.ts) stores points by seat. The [simulation](../../src/race/simulation.ts) records each crossing as a time and the controller at the line. An unfinished driver has a null finish. The earliest human crossing sets the grace period. Only a human crossing can set a personal best. Departures cannot erase that time and a reconnect cannot convert a bot finish into a human finish. The remaining human drivers determine whether everyone has finished. The [cup guide](../user/gameplay.md#golden-paw-cup) describes the deadlines.

The [race host](../../raceRooms.ts) takes the first connected member in lobby order as host. Its phase determines which actions are legal and which data is sent.

| Phase     | Allowed activity and transition                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lobby     | Members vote and change their entries. The countdown launches a fresh race or cup.                                                                                 |
| Racing    | Only this phase consumes controls and steps the simulation. The host can skip routine frames for slow sockets.                                                     |
| Standings | The room saves one copy of the results. Membership changes send those results with the current host even to a slow socket. Only the host can start the next round. |
| Rematch   | The last round or single race immediately opens voting. Returning participants get the saved finish before the live roster. New members only see the roster.       |

Run `pnpm verify:cup` with JDK 21. The [timing model](../../verification/cupTiming.qnt) checks one finisher, one unfinished human, a possible controller change, personal records and the two deadlines. The [tick model](../../verification/cupTicks.qnt) checks that a race ending before or during a batch of two or six ticks freezes the order before a later pass. The [results model](../../verification/cupResults.qnt) checks a slow successor and both orders of seat reuse and recovery. The [room regression](../../tests/raceRooms.test.ts) drives a full four-race cup with in-memory peers and simulated time. Run the Slipstream browser journeys for UI and real WebSocket changes.
