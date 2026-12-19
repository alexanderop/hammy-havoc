module snapshots {
  // One shared encoder. Each peer's baseline is the last sequence it decoded.
  // -1 means disconnected, 0 means welcomed but still waiting for a keyframe.
  pure val peers = Set(0, 1)
  pure val limit = 5
  var sequence: int
  var baseline: int -> int
  var forceKeyframe: bool
  var ended: bool

  // Observations of the last send. A keyframe has no dependency.
  var delivered: Set[int]
  var independent: bool

  val connected = peers.filter(p => baseline.get(p) != -1)

  action init = all {
    sequence' = 0,
    baseline' = peers.mapBy(p => -1),
    forceKeyframe' = true,
    ended' = false,
    delivered' = Set(),
    independent' = false,
  }

  // ArenaRoom.welcome also covers a replacement socket taking an active seat.
  // ArenaConnection.receive resets the decoder on the new seat notice.
  action membership = {
    nondet peer = peers.oneOf()
    nondet welcome = Bool.oneOf()
    all {
      not(ended),
      welcome or connected.contains(peer),
      baseline' = baseline.set(peer, if (welcome) 0 else -1),
      forceKeyframe' = (forceKeyframe or welcome),
      sequence' = sequence,
      ended' = ended,
      delivered' = Set(),
      independent' = false,
    }
  }

  // FrameDecoder.decode rejects a patch without its exact predecessor.
  pure def acceptsPatch(last, base, incoming) =
    last > 0 and base == last and incoming == last + 1

  // Include malformed headers that a correct host would never send.
  pure val numbers = 0.to(limit)
  pure val validPatches = 1.to(limit - 1).map(n => (n, n, n + 1))
  pure val exactPatches = tuples(numbers, numbers, numbers).forall(header =>
    acceptsPatch(header._1, header._2, header._3) iff validPatches.contains(header))

  action broadcast = {
    nondet slow = connected.powerset().oneOf()
    nondet finalFrame = Bool.oneOf()
    // Allow an extra keyframe at any tick (periodic or cheaper than a patch).
    nondet fallback = Bool.oneOf()
    val keyframe = sequence == 0 or forceKeyframe or finalFrame or fallback
    val skipped = if (finalFrame) Set() else slow
    val recipients = connected.exclude(skipped)
    all {
      not(ended),
      connected != Set(),
      sequence < limit,
      sequence' = sequence + 1,
      baseline' = peers.mapBy(p => {
        val last = baseline.get(p)
        val accepted = keyframe or acceptsPatch(last, sequence, sequence + 1)
        if (recipients.contains(p) and accepted) sequence + 1 else last
      }),
      forceKeyframe' = skipped != Set(),
      ended' = finalFrame,
      delivered' = recipients,
      independent' = keyframe,
    }
  }

  // A rematch starts a new encoder and welcomes every remaining peer.
  action rematch = all {
    ended,
    sequence' = 0,
    baseline' = peers.mapBy(p => if (connected.contains(p)) 0 else -1),
    forceKeyframe' = true,
    ended' = false,
    delivered' = Set(),
    independent' = false,
  }

  action step = any { membership, broadcast, rematch }

  val snapshotSafety = and {
    exactPatches,
    delivered.forall(p => baseline.get(p) == sequence),
    ended implies (independent and delivered == connected),
  }
}
