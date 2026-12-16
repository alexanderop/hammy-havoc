# Terms that cross boundaries

| Term                  | Meaning                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Room / round          | A room can keep its code and members through voting and several arena rounds. The next round replaces the simulation.                   |
| Seat / ticket         | A seat identifies the player's slot. A private ticket lets that client reclaim a reserved seat. A public room code only locates a room. |
| Map ID / slot         | The ID survives links and releases. A slot indexes the current registry. Never save a slot as a durable map identity.                   |
| Definition / layout   | An authored definition describes possible configurations. Compilation makes one layout for a particular mode and roster.                |
| Tick / update / frame | A tick advances rules. A network update communicates state. A render frame displays a pose. These clocks run independently.             |
| Welcome / keyframe    | A welcome establishes the session and layout. A keyframe establishes the binary decoder baseline. A reconnect needs both.               |
| Ack                   | The input sequence the server acknowledges to one player. The rest of the binary update can be shared across the room.                  |
