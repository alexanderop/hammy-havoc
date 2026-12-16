//! Run with rust/benchmark.sh. Keep the replay in sync with tools/flightBenchmark.ts.
mod flight;
use flight::{Jump, Pack};
use std::hint::black_box;
use std::time::Instant;

fn replay(ticks: usize) -> f64 {
    let dt = 1.0 / 60.0;
    let mut y = 0.0;
    let mut jump = Jump::default();
    let mut pack = Pack {
        fuel: 100.0,
        locked: false,
        active: false,
    };
    let mut sum = 0.0;
    for i in 0..ticks {
        let phase = i % 480;
        let thrust = jump.step(y, phase == 0 || phase == 400, phase < 220, dt);
        jump.speed = pack.thrust(y, jump.speed, thrust, dt, i % 997 < 140);
        y += jump.speed * dt;
        if y <= 0.0 {
            y = 0.0;
            jump.speed = 0.0;
            pack.refuel(thrust, dt);
        }
        sum += y + jump.speed + pack.fuel + jump.time + jump.grace + jump.buffer;
    }
    sum
}

fn main() {
    black_box(replay(100_000));
    let now = Instant::now();
    let sum = replay(black_box(1_000_000));
    let elapsed = now.elapsed();
    eprintln!("Rust native  {:.2} ms", elapsed.as_secs_f64() * 1000.0);
    println!("{sum}");
}
