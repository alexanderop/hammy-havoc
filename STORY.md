# The campaign story

This is the plan. Missions are built from it, one row at a time. Lines marked **open** still need a decision.

## In one sentence

A ranger defends a hamster city from aliens who steal its light, and slowly learns that they are freezing to death.

## The idea

- Every hamster city runs on a **Sunseed**, a small sun that fits in a greenhouse.
- The aliens' own sun is dying. Their world is ice. They follow warmth, and they take it.
- Squeakers are cold and scared. They are brave only while an Alpha stands behind them.
- **Krag** led the raid on Glow City. He believes there is only enough warmth for one side.
- The first mission ends with a Squeaker mourning the warmth. The player should start to wonder whose side is right.

## Where it could go

1. **They steal our light.** The raids look like plain evil.
2. **We follow them.** The player sees the ice, the nests and the sleeping young.
3. **A choice.** A Sunseed can be planted. It could save their world, if somebody trusts them with one.

## Open questions

1. Is Krag dead, or does he come back?
2. Who is above him?
3. Which Squeaker becomes a friend, and when?
4. What does it cost to give a Sunseed away?

## Cast

Voices and colours are in [cast.ts](src/campaign/cast.ts).

| Who      | Role            | Wants                          | Sounds like              |
| -------- | --------------- | ------------------------------ | ------------------------ |
| Player   | Ranger          | To protect Glow City           | Never speaks             |
| Mochi    | Mission control | Everyone home alive            | Calm and short           |
| Pip      | Scout           | To understand what is going on | Excited, notices details |
| Krag     | Raid leader     | Warmth for his people          | Slow, proud, final       |
| Squeaker | Foot soldier    | To be warm                     | Panics                   |
| Infected | A lost Squeaker | Nothing of its own any more    | A torn, low Squeaker     |

## Missions

| #   | Mission       | What happens                                          | New for the player             | State     |
| --- | ------------- | ----------------------------------------------------- | ------------------------------ | --------- |
| 1   | Lights Out    | The city goes dark. Restart the Sunseed and beat Krag | The basics, stealth and a boss | Built     |
| 2   | First Contact | Clear the canyon landing and light the beacon         | The Crusher                    | Prototype |
| 3   | Dust Road     | Fight along the road and keep a relay alive           | A second siege                 | Sample    |
| 4   | Shipwreck     | One of their ships is down. Something else is inside  | A choice, a buggy, the dark    | Built     |
| 5   | Salvage       | A depot with one thing worth taking                   | Nothing, it reuses rooms       | Sample    |
| 6   | **open**      | What were they running from?                          |                                |           |

First Contact and Dust Road came before this story. Their radio lines still need to fit it.

### Shipwreck

- **Goal:** get the flight core out of a crashed ship on Cinder Cay.
- **Turn:** taking the core kills the lights, and the rooms behind the player are not empty any more.
- **New:** the Infected. A Nibbler rides on its back and is in charge.
- **Biggest moment:** the way back through the same corridor, with a torch.
- **Last line:** "So what did they bring here… and what were they running from?"

Nibblers are not their pets, then. Something uses them. Whether it is the cold, a parasite or both is **open**.

## Card for a new mission

Copy this, answer it in a few words, then build it with [the mission kit](CAMPAIGN.md).

- **Goal:** what the player is here to do.
- **Turn:** what goes wrong.
- **New:** the one new alien, weapon or trick.
- **Biggest moment:** the scene people will talk about.
- **Last line:** what makes them press Next.
