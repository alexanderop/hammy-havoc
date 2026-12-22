/**
 * What a pilot can do, in metres. Measured from the simulation and checked by
 * tests/reach.test.ts, so a change to movement fails there first. Walk through every
 * value at `/?map=zoo`.
 */
export const reach = {
  /** Highest edge a pilot walks up without jumping. */
  step: 0.24,
  /** Highest ledge a jump reaches without the jetpack. */
  jump: 2.1,
  /** Highest deck a full tank reaches. */
  fly: 12.9,
  /** Widest gap at equal height: at a run, at a sprint, and with a dash in the air. */
  run: 7,
  sprint: 9.25,
  dash: 14.75,
  /** Lowest ceiling a pilot fits under. */
  stand: 2.74,
  duck: 1.96,
  /** Narrowest doorway. Fights need at least twice this. */
  door: 1.05,
  /** Eye height. Anything lower can be seen and shot over. */
  eyes: 2.04,
} as const
