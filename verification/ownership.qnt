module ownership {
  // Members 0, 1 and 2 transfer in source lobby order. Member 3 joins by invite.
  // Its seat can be a spare (3) or a released traveler's seat.
  var travelers: List[int]
  var race: bool
  var inviteSeat: int
  var clients: List[int]
  var reserved: Set[int]

  action init = {
    nondet order = Set([0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]).oneOf()
    nondet toRace = Bool.oneOf()
    nondet seat = 0.to(3).oneOf()
    all {
      travelers' = order,
      race' = toRace,
      inviteSeat' = seat,
      clients' = [],
      reserved' = Set(0, 1, 2),
    }
  }

  def seatOf(member) = if (member == 3) inviteSeat else member
  def rank(member) =
    travelers.indices().filter(i => travelers[i] == member)
      .fold(travelers.length(), (fallback, i) => i)
  def insert(xs, member) =
    xs.select(m => rank(m) <= rank(member)).append(member)
      .concat(xs.select(m => rank(m) > rank(member)))

  // LobbySession.arrive reorders the client map before clearing transfer order.
  def arrive(xs) = xs.foldl([], (sorted, member) => insert(sorted, member))
  val connected = clients.indices().map(i => clients[i])

  action resume = {
    nondet member = reserved.oneOf()
    all {
      clients' = arrive(clients.append(member)),
      reserved' = reserved.exclude(Set(member)),
    }
  }

  action join = all {
    not(connected.union(reserved).map(m => seatOf(m)).contains(inviteSeat)),
    // Slipstream calls arrive on every welcome. Arena appends fresh guests.
    clients' = if (race) arrive(clients.append(3)) else clients.append(3),
    reserved' = reserved,
  }

  action leave = {
    nondet member = connected.oneOf()
    nondet unexpected = Bool.oneOf()
    all {
      clients' = clients.select(m => m != member),
      reserved' = if (unexpected) reserved.union(Set(member)) else reserved,
    }
  }

  action expire = {
    nondet expired = reserved.powerset().oneOf()
    all {
      expired != Set(),
      clients' = arrive(clients),
      reserved' = reserved.exclude(expired),
    }
  }

  // Stop after the last reservation resolves. Later joins use connection order.
  action step = all {
    reserved != Set(),
    travelers' = travelers,
    race' = race,
    inviteSeat' = inviteSeat,
    any { resume, join, leave, expire },
  }

  // Map iteration determines both the host and the tie-break order.
  val hostOrder = clients == travelers.select(m => connected.contains(m))
    .concat(if (connected.contains(3)) [3] else [])
}
