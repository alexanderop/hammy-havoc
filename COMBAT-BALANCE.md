# Hammy Havoc combat balance

## Live rules

Solo and online pilots spawn with **90 shield and 60 health**. The shield absorbs damage first. Any excess carries into health. Every damaging hit resets both recovery timers, including a hit absorbed entirely by the shield.

- With full health and more than 45 shield remaining after a hit, recharge starts after three seconds without damage. Otherwise the delay is five seconds. The shield recovers 45 points per second. An empty shield is full at seven seconds.
- At ten seconds, health starts recovering 12 points per second. Any surviving pilot can fully recover within 15 seconds of the last hit.
- A hit interrupts zoom for 0.38 seconds. The hit flash and shield break have their own short timers. A low pulse warns of exposure. A rising tone signals recharge and a chime signals a full shield. The HUD shows health separately because a pilot can have a full shield while injured.

These are Hammy Havoc tuning choices. The reference games below informed the recovery rhythm and how much of a duel takes place with shields up.

## Measured duels

The [duel tests](tests/combat.test.ts) run the shared simulation at 60 Hz. Both pilots start at full strength without spawn protection. Times run from the first hit to the knockout at the fastest supported cadence with every hit landing. Movement, misses, latency and reaction time can lengthen real duels.

| Attack | Shield breaks on hit | Knockout on hit | Elapsed |
| --- | ---: | ---: | ---: |
| Pulse Carbine | 7 | 11 | 1.50 s |
| Pip Pistol, body | 4 | 7 | 1.20 s |
| Pip Pistol, precision finish | 4 | 5 | 0.80 s |
| Comet Sniper, body | 1 | 2 | 1.13 s |
| Comet Sniper, head | 1 | 1 | First hit |
| Popcorn Shotgun, close and centered | 1 | 1 | First blast |
| Starbloom, continuous hits | 7 | 7 | 0.60 s |
| Nova Sword, connected | 1 | 1 | First hit |
| Quick melee | 2 | 2 | 0.83 s |

Flux taps take 30 shield or 10 health. Any remaining shield absorbs the whole hit. A charged bolt strips the shield, or takes 18 health if the target has no shield. Charging takes 0.85 seconds. The 1.25-second vent after firing a full charge continues during a weapon swap. A charged hit disables a vehicle for 1.8 seconds.

Starbloom fires every six simulation ticks. Its crystals travel at 30 arena units per second and can acquire a target within 26 units. Each hit deals seven damage. Seven crystals attached to the same target within 1.15 seconds add 110 damage and consume the cluster. The final hit earns the knockout. Other players can contribute to the cluster. Vehicles and scenery cannot store crystals.

The Nova Sword takes 0.20 seconds from press to contact. Its approach covers up to 3.85 arena units, with the same wall collisions as running. It checks reach again at contact. Two opposing swings in the final 0.09 seconds before contact clash without applying damage or spending charges. A miss or clash still incurs the normal cooldown.

At 60 Hz the Pip accepts a fresh tap every 12 ticks. A quick melee strike checks contact nine ticks after the press and recovers after half a second. Its 0.82-second repeat delay applies across weapon changes.

The carbine deals 14 per hit. Six hits leave six shield. Hit seven breaks it at 0.90 seconds and leaves 52 health. The pistol deals 23 per body hit. Its precision bonus requires the shield to be down **before** the hit. Four hits leave 58 health, so a precision finish works on the next hit. The existing special equipment keeps its damage values. Five carbine hits followed by quick melee leave two health, and six plus melee give a knockout.

## Bots and match checks

Humans and bots use the same damage and cooldowns. Easy, Normal and Hard bots differ in reaction time, tracking, aim and strafing. After a shield break, bots look for cover and may wait for half a shield before rejoining a fight. Capturing the objective takes priority.

- All 56 Normal bot matches finished across four maps, two modes and two through eight pilots. Each combination ran once.
- In the eight four-pilot matches, pilots survived long enough to begin recovery after 26 of 215 shield breaks. In 136 of 239 encounters, more than one opponent hit the same pilot. An encounter ends on knockout or after five seconds without damage. These counts describe the bot simulation only.
- In a local room with two WebSocket clients, nine carbine hits left the defender at zero shield and 24 health. The shield was full at seven seconds while health remained at 24. Health reached 60 after another six seconds.

[Survivability](src/vitals.ts) defines damage absorption, recovery and effect timing. [Combat](src/combat.ts) and [equipment](src/equipment.ts) define damage and cadence. The [simulation](src/game.ts) applies recovery after attacks, so a new hit cancels recharge on that frame regardless of player order. The [room server](rooms.ts) uses the same simulation as solo play.

## Classic multiplayer references

Use **Halo 3 standard multiplayer** as the main reference. Its shield and hidden health have different recovery clocks. Custom settings, special pickups, campaign modifiers and other games in the series can change these results.

- **Shield and health.** Microsoft’s [Halo 3 damage section documentation](https://learn.microsoft.com/en-us/halo-master-chief-collection/h3/art/instanceobjects/damagesections) gives 70 shield and 45 body vitality, with separate delays and recharge durations. Shields account for about 61% of total durability.
- **Recovery.** [HaloRuns](https://github.com/HaloRuns/HaloRunsWiki/blob/main/site/content/Halo_3.md#shields-and-health) reports a five-second shield delay followed by 40 points per second. An empty shield fills in 1.75 seconds at that rate. [Halopedia](https://www.halopedia.org/Energy_shields) reports a two-second fill time. Health recovery starts ten seconds after the last damage at nine points per second. Another hit resets both delays. [Health across the series](https://www.halopedia.org/Health) also describes the hidden health pool in Halo 3.
- **Assault Rifle.** A full opponent survives 15 hits and falls on hit 16 with standard damage. This agrees with the [multiplayer shot counts](https://www.rampancy.net/game_guides/weapons). At the [game data rate of 10 rounds per second and 7.5 damage per round](https://www.halopedia.org/H3:Assault_Rifle), the ideal first-to-last hit interval is about 1.5 seconds, assuming every round lands. The shield breaks on hit ten. The older multiplayer guide estimates a different firing rate, so use the timing as a calculated benchmark.
- **Battle Rifle.** Four three-round bursts can finish a duel if all 12 rounds land and the last hits the head. All-body hits take about seven bursts. A burst and a single round are different units. [Halopedia’s headshot mechanics](https://www.halopedia.org/Head_shot) and [contemporary multiplayer testing](https://rampancy.net/page/halo_3/08102007/battle_rifle_br55hb_sr) explain this distinction. In Halo 3, precision hits normally remove the same shield energy anywhere. Excess damage on the shield-breaking round can reach health and trigger a precision finish.
- **Sniper.** A fully protected target survives one body hit, with a second required to finish. A head hit can finish on the first round because enough damage gets through the shield. See [Halopedia’s damage example](https://www.halopedia.org/Head_shot).
- **Other versions.** [Combat Evolved’s pistol](https://www.halopedia.org/CE:Pistol) can finish in three head hits or five body hits. Reach uses [partial health regeneration](https://www.halopedia.org/Health) and health packs. [Halo Support’s Infinite guide](https://support.halowaypoint.com/hc/en-us/articles/24284987877524-Shields-in-Halo-Infinite) describes recovery after roughly five seconds, a low warning tone when shields break, a rising tone at recovery and sparks on exposed opponents.
