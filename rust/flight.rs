//! Shared flight rules. Native servers can call these functions directly.
//! The Node server and browser use the same WebAssembly artifact.
pub const THRUST_SECONDS: f64 = 1.5;
pub const REFILL_SECONDS: f64 = 2.0;
pub const JET_CEILING: f64 = 13.0;
pub const LEDGE_GRACE: f64 = 0.095;
const BUFFER_SECONDS: f64 = 0.12;

#[derive(Default)]
pub struct Jump {
    pub time: f64,
    pub grace: f64,
    pub buffer: f64,
    pub speed: f64,
}

impl Jump {
    pub fn step(&mut self, height: f64, pressed: bool, held: bool, dt: f64) -> bool {
        self.time = (self.time - dt).max(0.0);
        if pressed {
            // Queue a jump only when a landing is within reach. A tap high
            // above the ground must start thrust immediately, even in a fall.
            let near_landing = height <= (-self.speed).max(0.0) * BUFFER_SECONDS + 0.18;
            self.buffer = if self.grace != 0.0 || near_landing {
                BUFFER_SECONDS
            } else {
                0.0
            };
            self.time = 0.0;
        }
        if height <= 0.0 && self.speed == 0.0 {
            self.grace = LEDGE_GRACE;
        }
        if self.buffer > 0.0 && self.grace > 0.0 && self.speed <= 0.0 {
            self.speed = 10.1;
            self.time = 0.17;
            self.grace = 0.0;
            self.buffer = 0.0;
        } else {
            self.grace = (self.grace - dt).max(0.0);
            self.buffer = (self.buffer - dt).max(0.0);
        }
        held && self.time == 0.0 && !(self.buffer != 0.0 && self.speed < 0.0)
    }
}

pub struct Pack {
    pub fuel: f64,
    pub locked: bool,
    pub active: bool,
}

impl Pack {
    pub fn thrust(&mut self, y: f64, speed: f64, held: bool, dt: f64, low_gravity: bool) -> f64 {
        if self.fuel == 100.0 && !held {
            self.locked = false;
        }
        self.active = held && !self.locked && self.fuel > 0.0 && y <= JET_CEILING;
        if !self.active {
            let gravity = if low_gravity { 10.0 } else { 26.0 };
            return (speed - gravity * dt).max(-24.0);
        }
        self.fuel -= (100.0 * dt) / THRUST_SECONDS;
        if self.fuel < 1e-8 {
            self.fuel = 0.0;
            self.active = false;
            self.locked = true;
        }
        // Airborne bursts have to arrest the fall first.
        if speed == 0.0 {
            8.0
        } else {
            (speed + 47.0 * dt).min(9.0)
        }
    }

    pub fn refuel(&mut self, held: bool, dt: f64) {
        if self.active || self.fuel == 100.0 {
            return;
        }
        self.fuel += (100.0 * dt) / REFILL_SECONDS;
        if self.fuel >= 100.0 - 1e-8 {
            self.fuel = 100.0;
            self.locked = held;
        }
    }
}

#[cfg(target_arch = "wasm32")]
mod wasm {
    use super::*;
    use std::cell::Cell;

    // Fixed, allocation-free output slots, scoped to this instance. Each
    // synchronous call writes its whole result. No pilot state lives here.
    thread_local! {
        static RESULT: Cell<[f64; 4]> = const { Cell::new([0.0; 4]) };
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn init() -> *const [f64; 4] {
        RESULT.set([THRUST_SECONDS, REFILL_SECONDS, JET_CEILING, LEDGE_GRACE]);
        RESULT.with(|cell| cell.as_ptr())
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn jump(
        time: f64,
        grace: f64,
        buffer: f64,
        speed: f64,
        height: f64,
        pressed: bool,
        held: bool,
        dt: f64,
    ) -> bool {
        let mut state = Jump {
            time,
            grace,
            buffer,
            speed,
        };
        let thrust = state.step(height, pressed, held, dt);
        RESULT.set([state.time, state.grace, state.buffer, state.speed]);
        thrust
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn thrust(
        fuel: f64,
        locked: bool,
        y: f64,
        speed: f64,
        held: bool,
        dt: f64,
        low_gravity: bool,
    ) -> bool {
        let mut pack = Pack {
            fuel,
            locked,
            active: false,
        };
        let speed = pack.thrust(y, speed, held, dt, low_gravity);
        RESULT.set([pack.fuel, speed, pack.locked as u8 as f64, 0.0]);
        pack.active
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn refuel(fuel: f64, locked: bool, active: bool, held: bool, dt: f64) -> bool {
        let mut pack = Pack {
            fuel,
            locked,
            active,
        };
        pack.refuel(held, dt);
        RESULT.set([pack.fuel, 0.0, 0.0, 0.0]);
        pack.locked
    }
}
