module cupTicks {
  // A broadcast can cover two physics ticks. A render frame can cover six.
  // Tick zero covers a departure before the next broadcast.
  // A trailing kart passes on the tick immediately after the round should end.
  var batch: int
  var endTick: int
  var elapsed: int
  var awarded: bool
  var passed: bool

  action init = {
    nondet count = Set(2, 6).oneOf()
    nondet last = 0.to(count).oneOf()
    all {
      batch' = count,
      endTick' = last,
      elapsed' = 0,
      awarded' = (last == 0),
      passed' = false,
    }
  }

  action step = all {
    elapsed < batch,
    batch' = batch,
    endTick' = endTick,
    elapsed' = elapsed + 1,
    passed' = (passed or (not(awarded) and elapsed == endTick)),
    awarded' = (awarded or (elapsed + 1 >= endTick)),
  }

  val frozenOrder = awarded == (elapsed >= endTick) and not(passed)
}
