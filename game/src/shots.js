// Starlight Salvage — the staged scenes behind ?shot=start|play|scan|end.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (seek the next place, slow down, dock and scan), so the
// frame is what real play looks like and the same seed always gives the
// same frame.
import { DOCK, RELICS_TO_WIN, STEP } from './config.js';
import { siteWithin } from './world.js';
import { shipSpeed } from './ship.js';
import { canDock, startScan } from './scan.js';

const PLAY_SECONDS = 42;
const END_LIMIT_SECONDS = 600;
const SAMPLE_DT = STEP;

/** Nearest unscanned fuel site — the autopilot's lifeline. */
function nearestUnscannedFuel(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.scanned || !site.fuel) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** Nearest unscanned relic site. */
function nearestRelic(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.scanned || !site.relic) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** Nearest unscanned site of any kind. */
function nearestUnscanned(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/**
 * One autopilot decision: a thrust vector and whether to dock now.
 * Low fuel → head for an unscanned fuel site; otherwise chase relics,
 * then whatever is left. A PD seek keeps the approach slow enough to dock.
 */
export function autopilot(game) {
  const ship = game.ship;
  let target = null;
  if (ship.fuel < 45) target = nearestUnscannedFuel(game.world, ship.x, ship.y);
  if (!target) target = nearestRelic(game.world, ship.x, ship.y);
  if (!target) target = nearestUnscanned(game.world, ship.x, ship.y);
  if (!target) target = { x: game.world.home.x, y: game.world.home.y };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = shipSpeed(ship);
  // Dock when close and slow.
  if (dist <= DOCK.range && speed <= DOCK.maxDockSpeed * 0.85) {
    return { thrust: { x: 0, y: 0 }, dock: target, target };
  }
  // PD seek: desired velocity toward the target, capped, scaled down close in.
  const cruise = 250;
  const desired = Math.min(cruise, dist * 0.9);
  const dvx = (dx / dist) * desired - ship.vx;
  const dvy = (dy / dist) * desired - ship.vy;
  let tx = (dvx * 2.0) / 300;
  let ty = (dvy * 2.0) / 300;
  const mag = Math.hypot(tx, ty);
  if (mag > 1) {
    tx /= mag;
    ty /= mag;
  }
  return { thrust: { x: tx, y: ty }, dock: null, target };
}

/** Run the game forward under the autopilot for `seconds` of game time, or
 * until `stopWhen(game)` is true. */
function runAutopilot(game, seconds, stopWhen) {
  const steps = Math.floor(seconds / SAMPLE_DT);
  for (let i = 0; i < steps; i += 1) {
    if (game.screen !== 'play') break;
    if (stopWhen && stopWhen(game)) break;
    const cmd = autopilot(game);
    if (cmd.dock && game.scan.state !== 'running') {
      const site = siteWithin(game.world, game.ship.x, game.ship.y, DOCK.range);
      if (site && canDock(game.ship, site, shipSpeed(game.ship))) startScan(game.scan, site);
    }
    game.step(SAMPLE_DT, cmd.thrust);
    if (game.screen === 'win' || game.screen === 'fail') break;
  }
  // Guarantee a moving ship for the frame: keep flying until it is
  // properly under way (a scan finishing on the way is fine).
  if (game.screen === 'play' && stopWhen) {
    for (let i = 0; i < 600 && shipSpeed(game.ship) < 60; i += 1) {
      const cmd = autopilot(game);
      if (cmd.dock && game.scan.state !== 'running') {
        const site = siteWithin(game.world, game.ship.x, game.ship.y, DOCK.range);
        if (site && canDock(game.ship, site, shipSpeed(game.ship))) startScan(game.scan, site);
      }
      game.step(SAMPLE_DT, cmd.thrust);
      if (game.screen !== 'play' || game.relics >= RELICS_TO_WIN) break;
    }
  }
}

/**
 * Stage the named scene on a fresh game and return the screen to show.
 * start: title over the home corner. play: mid-flight after real
 * discoveries. scan: frozen mid-scan at a station. end: the win screen
 * after a full autopilot run.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'play') {
    game.screen = 'play';
    // Stop mid-run — three relics in, still flying at the next one — so
    // the frame is a game in progress, not a finished one.
    runAutopilot(game, PLAY_SECONDS, (g) => g.relics >= 3 && g.scan.state !== 'running');
    game.snapCameraToShip();
    return 'play';
  }
  if (name === 'scan') {
    game.screen = 'play';
    // Fly until a scan starts, then freeze it half done.
    for (let i = 0; i < 600 / SAMPLE_DT; i += 1) {
      const cmd = autopilot(game);
      if (cmd.dock && game.scan.state !== 'running') {
        const site = siteWithin(game.world, game.ship.x, game.ship.y, DOCK.range);
        if (site && canDock(game.ship, site, shipSpeed(game.ship))) startScan(game.scan, site);
      }
      game.step(SAMPLE_DT, cmd.thrust);
      if (game.scan.state === 'running') {
        // Advance the scan to a photogenic halfway, then freeze.
        while (game.scan.progress < 0.55) game.stepScanOnly(SAMPLE_DT);
        game.snapCameraToShip();
        return 'play';
      }
      if (game.screen !== 'play') break;
    }
    game.snapCameraToShip();
    return 'play';
  }
  if (name === 'end') {
    game.screen = 'play';
    runAutopilot(game, END_LIMIT_SECONDS);
    if (game.screen !== 'win') {
      // The autopilot should win; if it did not, the staging still shows
      // the best honest state it reached rather than inventing one.
      game.snapCameraToShip();
      return game.screen === 'fail' ? 'fail' : 'play';
    }
    game.snapCameraToShip();
    return 'win';
  }
  // start (and anything else): the title screen over home.
  game.snapCameraToShip();
  return 'title';
}
