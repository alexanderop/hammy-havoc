module cupTiming {
  // Seat 0 crosses at race time 100. Seat 1 remains connected and unfinished.
  // Distinguish the controller at the crossing from the current driver.bot flag.
  var humanFinish: bool
  var humanNow: bool
  var previous: int
  var record: int
  var elapsed: int
  var awards: int

  action init = {
    nondet human = Bool.oneOf()
    nondet best = Set(0, 90, 110).oneOf()
    all {
      humanFinish' = human,
      humanNow' = human,
      previous' = best,
      record' = best,
      elapsed' = 0,
      awards' = 0,
    }
  }

  // At +1s the driver can leave or reclaim the seat from a replacement bot.
  // After that, no controller changes. Check just before and at both deadlines.
  action step = {
    nondet change = Bool.oneOf()
    val seconds = if (elapsed == 0) 1 else if (elapsed == 1) 44
      else if (elapsed == 44) 45 else if (elapsed == 45) 499 else 500
    val current = if (elapsed == 0 and change) not(humanNow) else humanNow
    // Each connected driver receives the result with its original controller.
    // drive records the first human crossing. Later control changes cannot move the deadline.
    val due = seconds >= 500 or (humanFinish and seconds >= 45)
    all {
      humanFinish' = humanFinish,
      humanNow' = current,
      previous' = previous,
      record' = if (current and humanFinish and (record == 0 or record > 100)) 100 else record,
      elapsed' = seconds,
      awards' = if (awards == 0 and due) awards + 1 else awards,
    }
  }

  val personalBest = elapsed > 0 implies
    record == (if (humanFinish and humanNow and previous != 90) 100 else previous)
  val deadlineKept = (humanFinish and elapsed >= 45) implies awards == 1
  val noBotDeadline = (not(humanFinish) and elapsed < 500) implies awards == 0
  val onceByTimeout = awards <= 1 and (elapsed == 500 implies awards == 1)
}
