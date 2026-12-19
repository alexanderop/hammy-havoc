# Hammy Havoc combat balance

## Live rules

Local and online pilots spawn with **90 shield and 60 health**. The shield absorbs damage first. Starting weapons, Striker rounds, mounted primary fire, Aurora pulses and Flux bolts spend the whole hit on any remaining shield. Other attacks can carry excess damage into health. Every damaging hit resets both recovery timers, including a hit absorbed entirely by the shield.

- With full health and more than 45 shield remaining after a hit, recharge starts after three seconds without damage. Otherwise the delay is five seconds. The shield recovers 45 points per second. An empty shield is full at seven seconds.
- At ten seconds, health starts recovering 12 points per second. Any surviving pilot can fully recover within 15 seconds of the last hit.
- A hit interrupts zoom for 0.38 seconds. The hit flash and shield break have their own short timers. A low pulse warns of exposure. A rising tone signals recharge and a chime signals a full shield. The HUD shows health separately because a pilot can have a full shield while injured.

These are Hammy Havoc tuning choices. The reference games below informed the recovery rhythm and how much of a duel takes place with shields up.

## Measured duels

The [duel tests](tests/combat.test.ts) run the shared simulation at 60 Hz. Both pilots start at full strength without spawn protection. Times run from the first hit to the knockout at the fastest supported cadence with every hit landing. Movement, misses, latency and reaction time can lengthen real duels.

| Attack | Shield breaks on hit | Knockout on hit | Elapsed |
| --- | ---: | ---: | ---: |
| Pulse Carbine | 10 | 15 | 2.10 s |
| Pip Pistol, body | 6 | 9 | 2.40 s |
| Pip Pistol, precision finish | 6 | 7 | 1.80 s |
| Striker Burst Rifle, body | 8 | 12 | 1.58 s |
| Striker Burst Rifle, precision finish | 8 | 9 | 1.10 s |
| Comet Sniper, body | 1 | 2 | 0.88 s |
| Comet Sniper, head | 1 | 1 | First hit |
| Popcorn Shotgun, close and centered | 1 | 1 | First blast |
| Starbloom, continuous hits | 8 | 8 | 0.70 s |
| Nova Sword, connected | 1 | 1 | First hit |
| Quick melee | 2 | 2 | 0.83 s |

A Striker trigger press starts up to three rounds four ticks apart. Each checks the current aim. The final round starts a 21-tick recovery. A hit takes 12 shield or 18 health. A helmet hit on an unshielded pilot finishes the duel. The Comet takes 53 ticks to cycle. Switching slots lets the other weapon fire as soon as its draw finishes and preserves the first weapon’s remaining cooldown.

Flux taps take 24 shield or 10 health. Four taps break a full shield. Any remaining shield absorbs the whole hit. A charged bolt strips the shield, or takes 18 health if the target has no shield. Charging takes 0.85 seconds. The 1.25-second vent after firing a full charge continues during a weapon swap. A charged hit disables a vehicle for 1.8 seconds.

Starbloom fires every six simulation ticks. Its crystals travel at 30 arena units per second and can acquire a target within 26 units. Each hit deals seven damage. Eight crystals attached to the same target within 1.15 seconds add 110 damage and consume the cluster. The final hit earns the knockout. Other players can contribute to the cluster. Vehicles and scenery cannot store crystals.

The Nova Sword takes 0.20 seconds from press to contact. Its approach covers up to 3.85 arena units, with the same wall collisions as running. It checks reach again at contact. Two opposing swings in the final 0.09 seconds before contact clash without applying damage or spending charges. A miss or clash still incurs the normal cooldown.

At 60 Hz the Pip accepts a fresh tap every 18 ticks (0.30 seconds). A quick melee strike checks contact nine ticks after the press and recovers after half a second. Its 0.82-second repeat delay applies across weapon changes.

The carbine takes nine shield or 14 health per hit. Hit ten breaks the shield at 1.35 seconds. The pistol takes 15 shield or 23 health per body hit. Hit six breaks the shield at 1.50 seconds. Its precision bonus requires the shield to be down **before** the hit. Seven carbine hits followed by quick melee leave nine health. Eight plus melee give a knockout.

Mounted primary fire takes nine shield per hit from the Riptide and 15 from the Manta or Kestrel. Damage to exposed pilots, vehicles, saucers and Major Chomp is unchanged.

## Heat and cooling

The [simulation tests](tests/thermal.test.ts) hold fire from a cold start at 60 Hz. Times run from the first shot to the shot that forces a vent. Each slot keeps cooling during swaps. Reloading replenishes ammunition independently of heat.

| Pickup | Shots before vent | Time to vent | Cooling break |
| --- | ---: | ---: | ---: |
| Aurora Blaster | 28 | 2.90 s | 2.80 s |
| Meteor Lobber | 5 | 1.93 s | 3.80 s |
| Dragonfruit | 54 | 3.53 s | 1.50 s |

Aurora pulses take 18 shield or eight health. Meteor orbs can skip once in the first 0.34 seconds. The burst reaches 4.8 arena units and takes up to 112 points. Dragonfruit’s flame travels about 7.8 units. Each contact takes ten points and renews a single ember. After the last contact it can tick four times for four points each. Both impact and delayed knockout credit go to the last contributor.

## Bots and match checks

Humans and bots use the same damage and cooldowns. Easy, Normal and Hard bots differ in reaction time, tracking, aim and strafing. After a shield break, bots look for cover and may wait for half a shield before rejoining a fight. Capturing the objective takes priority.

Run `pnpm exec tsx tests/survival.ts` to simulate 56 Normal bot matches across seven maps in Free for All and Zone Control. Each count below covers 14 matches with all pickups available. The clock starts on the first hit and resets on knockout or after more than five seconds without damage. Shield breaks and knockouts are sampled separately.

| Pilots | Median time to shield break | Median time to knockout |
| ---: | ---: | ---: |
| 2 | 1.71 s | 3.27 s |
| 4 | 2.91 s | 5.02 s |
| 6 | 3.04 s | 4.83 s |
| 8 | 2.82 s | 4.85 s |

In the four-pilot sample, 278 of 395 knockouts involved multiple attackers. These measurements reflect bot decisions, equipment choices and map traffic. The controlled duels above isolate weapon balance.

[Survivability](src/vitals.ts) defines damage absorption, recovery and effect timing. [Combat](src/combat.ts) and [equipment](src/equipment.ts) define damage and cadence. The [simulation](src/game.ts) applies recovery after attacks, so a new hit cancels recharge on that frame regardless of player order. The [room server](rooms.ts) uses the same simulation as local bot matches.

## Reading the HUD

The top-center shield and smaller health strip follow the hierarchy described in [Halo Support’s shield guide](https://support.halowaypoint.com/hc/en-us/articles/24284987877524-Shields-in-Halo-Infinite). The [lower-left tracker](https://www.halowaypoint.com/en-us/news/technical-preview-outcomes) and [directional edge warnings](https://www.halowaypoint.com/news/season-1-outcomes-report) use Hammy Havoc distances. Moving opponents appear within 24 m. Loud activity between 24 and 36 m shows a direction only. The tracker rotates with the local camera.

## Comparison with Halo 3 multiplayer

This table covers the eight earlier designs. The three additions above use Combat Evolved as their reference. Our Pulse Carbine is a continuous automatic starter, so its counterpart is the Halo 3 Assault Rifle. The [Halo Infinite Pulse Carbine](https://support.halowaypoint.com/hc/en-us/articles/6882880281364-Halo-Infinite-Weapon-Equipment-and-Vehicle-Inventory) fires tracking bursts.

The Halo column uses estimates from published game data, with standard damage, a single weapon and [70 shield plus 45 health](https://learn.microsoft.com/en-us/halo-master-chief-collection/h3/art/instanceobjects/damagesections). Shields make up 61% of total durability there and 60% here. For consecutive hits at a fixed rate, divide the number of intervals between hits by the rate. First-hit knockouts still have aiming, travel or wind-up time.

| Hammy Havoc | Halo 3 counterpart | Difference at full protection |
| --- | --- | --- |
| Pulse Carbine | [Assault Rifle](https://www.halopedia.org/H3:Assault_Rifle) | Both break shields on hit 10. Our carbine takes 1.35 s to break and 2.10 s to finish on hit 15. Halo takes about 0.90 s and 1.50 s respectively, finishing on hit 16. |
| Pip Pistol | [Single Magnum](https://www.halopedia.org/H3:Magnum) | Our pistol fires every 0.30 s at full speed. It breaks shields on hit six at 1.50 s. The Magnum fires 2.5 times per second and breaks on hit five at 1.60 s. A precision finish takes seven hits here versus five there, or 1.80 s versus 1.60 s. Body hits take nine versus eight, or 2.40 s versus 2.80 s. |
| Comet Sniper | [Sniper Rifle](https://www.halopedia.org/Head_shot) | Both take one head hit or two body hits. Our second body hit comes after 0.88 s versus about 0.70 s in the [Halo 3 weapon data](https://steamcommunity.com/sharedfiles/filedetails/?id=3522848989). |
| Popcorn Shotgun | [Shotgun](https://primagames.com/eguides/halo-3-eguide/multiplayer/online-play/multiplayer-tactics) | Both can finish in one close blast. Our spread needs eight of nine pellets. Equal maximum lethality does not imply equal effective range. |
| Firefly Launcher | [Rocket Launcher](https://www.halopedia.org/Forge_Objects/Weapons) | Both can finish in one direct hit. Our maximum blast damage is 190 against 150 total durability. Splash weakens with distance. |
| Starbloom | [Needler](https://steamcommunity.com/sharedfiles/filedetails/?id=3522848989) | Our detonation needs eight embedded crystals within 1.15 s. Both the Halo 3 weapon data and [HaloRuns](https://github.com/HaloRuns/HaloRunsWiki/blob/main/site/content/Halo_3.md#weapon-damage-per-hit-ordered-from-most-damage-to-least-damage) list eight for Halo 3. The [series medal page](https://www.halopedia.org/Needle_Combine_Kill) gives seven without separating versions. |
| Flux Pistol | [Plasma Pistol](https://www.halopedia.org/Forge_Objects/Weapons) | Both strip a shield with one charged hit. Our ordinary bolts take four hits to break it. The [archived Halo 3 figures](https://github.com/HaloRuns/HaloRunsWiki/blob/main/site/content/Halo_3.md#weapon-damage-per-hit-ordered-from-most-damage-to-least-damage) imply about seven. This compares hits, not firing speed. |
| Nova Sword | [Energy Sword](https://steamcommunity.com/sharedfiles/filedetails/?id=3522848989) | Both finish in one clean powered strike. Our swing takes 0.20 s to connect and can clash with another sword. |

The carbine wins a body-only duel by 0.30 s. The Pip wins by 0.30 s with a precision finish. The Halo 3 Magnum takes about 1.30 s longer than its automatic counterpart for a body-only knockout. The [Halo 3 shield rule](https://www.halopedia.org/Head_shot) lets leftover damage from a precision hit finish a target on the same hit that breaks the shield. Our Pip requires another hit.

### Other timing references

- **Recovery.** [HaloRuns](https://github.com/HaloRuns/HaloRunsWiki/blob/main/site/content/Halo_3.md#shields-and-health) reports a five-second shield delay followed by 40 points per second. An empty shield fills in 1.75 seconds at that rate. [Halopedia](https://www.halopedia.org/Energy_shields) reports a two-second fill time. Health recovery starts ten seconds after the last damage at nine points per second. Another hit resets both delays. [Health across the series](https://www.halopedia.org/Health) also describes the hidden health pool in Halo 3.
- **Battle Rifle.** Four three-round bursts can finish a duel if all 12 rounds land and the last hits the head. All-body hits take about seven bursts. A burst and a single round are different units. [Halopedia’s headshot mechanics](https://www.halopedia.org/Head_shot) and [contemporary multiplayer testing](https://rampancy.net/page/halo_3/08102007/battle_rifle_br55hb_sr) explain this distinction. In Halo 3, precision hits normally remove the same shield energy anywhere. Excess damage on the shield-breaking round can reach health and trigger a precision finish.
- **Other versions.** [Combat Evolved’s pistol](https://www.halopedia.org/CE:Pistol) can finish in three head hits or five body hits. Reach uses [partial health regeneration](https://www.halopedia.org/Health) and health packs. [Halo Support’s Infinite guide](https://support.halowaypoint.com/hc/en-us/articles/24284987877524-Shields-in-Halo-Infinite) describes recovery after roughly five seconds, a low warning tone when shields break, a rising tone at recovery and sparks on exposed opponents.

## Dual wield

Paired weapons keep their normal damage, capacity, heat and reload duration. Each hand waits 35% longer between shots. For two identical automatic weapons, the theoretical combined rate is about 1.48 times the solo rate before simulation tick rounding. The Pip still needs a fresh tap per shot. Stowing never cancels a firing delay. The two slots are the entire inventory, including when a matching pickup replaces the backup.
