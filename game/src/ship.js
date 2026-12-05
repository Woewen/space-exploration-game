// Starlight Salvage — the salvage ship. One job: hold the ship's state and
// fly it (thrust you can see, drift you have to plan around, fuel that
// always runs down).
import { FUEL, SHIP } from './config.js';

/** A fresh ship at the home corner, facing the first planet. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0.35, // nose direction, radians
    fuel: FUEL.start,
    thrusting: false,
    reserveLeft: 0, // seconds of grace drift once the tank is empty
    stranded: false,
  };
}

/**
 * Fly one step. `thrust` is {x, y} in screen space, length 0..1 (from the
 * keys); the ship burns fuel while it thrusts and a little just to live.
 * Returns nothing; the ship is mutated in place.
 */
export function stepShip(ship, thrust, dt) {
  const mag = Math.hypot(thrust.x, thrust.y);
  ship.thrusting = mag > 0.05 && ship.fuel > 0;
  if (ship.thrusting) {
    const nx = thrust.x / mag;
    const ny = thrust.y / mag;
    ship.vx += nx * SHIP.thrust * dt;
    ship.vy += ny * SHIP.thrust * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - FUEL.thrustPerSecond * dt);
  } else {
    ship.fuel = Math.max(0, ship.fuel - FUEL.idlePerSecond * dt);
  }
  // Light drag: the ship keeps gliding, so overshoot is a real mistake.
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map has edges: bounce softly back in rather than stopping dead.
  if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 3170) { ship.x = 3170; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 2170) { ship.y = 2170; ship.vy = -Math.abs(ship.vy) * 0.5; }
  // Empty tank: the reserve clock runs while the ship drifts.
  if (ship.fuel <= 0 && ship.reserveLeft <= 0 && !ship.stranded) {
    ship.reserveLeft = FUEL.reserveSeconds;
  }
  if (ship.reserveLeft > 0) {
    ship.reserveLeft = Math.max(0, ship.reserveLeft - dt);
    if (ship.reserveLeft <= 0 && ship.fuel <= 0) ship.stranded = true;
  }
}

/** Speed in px/s, for the dock check and the HUD. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Refuel the ship (docking at a fuel site); clears the reserve clock. */
export function refuel(ship, amount) {
  ship.fuel = Math.min(FUEL.max, ship.fuel + amount);
  ship.reserveLeft = 0;
  ship.stranded = false;
}
