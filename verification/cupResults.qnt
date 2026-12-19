module cupResults {
  // Start on the last tick of a cup race. On an intermediate round, seats
  // 0 and 1 are connected. In the finale, seat 0 is a finished bot,
  // seat 1 hosts, and seat 2 is reserved after missing the last frame.
  var phase: str
  var finale: bool
  var host: int
  var hostSeenByOne: int
  var slow: bool
  var seatReused: bool
  var recovered: bool
  var seatZeroFinished: bool
  var frozenFinish: bool
  var receivedFinish: bool

  action init = {
    nondet lastRace = Bool.oneOf()
    nondet queued = Bool.oneOf()
    all {
      phase' = "racing",
      finale' = lastRace,
      host' = if (lastRace) 1 else 0,
      hostSeenByOne' = if (lastRace) 1 else 0,
      slow' = queued,
      seatReused' = false,
      recovered' = false,
      seatZeroFinished' = true,
      frozenFinish' = false,
      receivedFinish' = false,
    }
  }

  // finishRace publishes a snapshot before a new lobby can mutate the roster.
  action finish = all {
    phase == "racing",
    phase' = if (finale) "rematch" else "standings",
    frozenFinish' = seatZeroFinished,
    finale' = finale,
    host' = host,
    hostSeenByOne' = hostSeenByOne,
    slow' = slow,
    seatReused' = seatReused,
    recovered' = recovered,
    seatZeroFinished' = seatZeroFinished,
    receivedFinish' = receivedFinish,
  }

  val skipUpdate = phase == "racing" and slow

  // Between rounds the close handler elects seat 1 and calls broadcast(room).
  // After the queue drains, awarded rooms skip ordinary timer broadcasts.
  action handoff = all {
    phase == "standings",
    phase' = phase,
    frozenFinish' = frozenFinish,
    // First step closes seat 0. The next step lets seat 1's queue drain.
    host' = 1,
    hostSeenByOne' = if (host == 0 and not(skipUpdate)) 1 else hostSeenByOne,
    slow' = (host == 0 and slow),
    finale' = finale,
    seatReused' = seatReused,
    recovered' = recovered,
    seatZeroFinished' = seatZeroFinished,
    receivedFinish' = receivedFinish,
  }

  // During rematch voting a fresh join resets the first available bot.
  // A recovering player gets sendFrame(room, ...) from the saved results.
  action lobby = {
    nondet join = Bool.oneOf()
    all {
      phase == "rematch",
      phase' = phase,
      frozenFinish' = frozenFinish,
      if (join) not(seatReused) else not(recovered),
      seatReused' = (seatReused or join),
      recovered' = (recovered or not(join)),
      seatZeroFinished' = if (join) false else seatZeroFinished,
      receivedFinish' = if (join) receivedFinish else frozenFinish,
      finale' = finale,
      host' = host,
      hostSeenByOne' = hostSeenByOne,
      slow' = slow,
    }
  }

  action step = any { finish, handoff, lobby }
  val hostCanAdvance = (not(finale) and not(slow)) implies hostSeenByOne == host
  val frozenResults = recovered implies receivedFinish
}
