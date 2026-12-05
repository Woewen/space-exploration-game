// Starlight Salvage — the game itself. One job: own the state, run the
// loop, and wire input, physics, scanning and rendering together.
import { DOCK, RELICS_TO_WIN, STEP, VIEW } from './config.js';
import { generateWorld, siteWithin } from './world.js';
import { createShip, shipSpeed, stepShip } from './ship.js';
import { addLog, createLog } from './log.js';
import { canDock, createScan, startScan, stepBanner, stepScan } from './scan.js';
import { createCamera, draw, snapCamera, updateCamera } from './render.js';
import { clearPresses, createInput, thrustVector } from './input.js';
import { stageShot } from './shots.js';

/** Build a fresh game bound to `canvas`. Call boot() to start it. */
export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('status');
  const game = {
    world: null,
    ship: null,
    scan: null,
    log: null,
    camera: createCamera(),
    input: createInput(canvas),
    screen: 'title',
    scrap: 0,
    relics: 0,
    time: 0,
    dockSite: null,
    dockTooFast: false,
    seed: 1,
    shot: null,
  };

  /** Fresh world and crew for `seed`; back to the title screen. */
  game.reset = (seed) => {
    game.seed = seed;
    game.world = generateWorld(seed);
    game.ship = createShip(game.world.home.x, game.world.home.y);
    game.scan = createScan();
    game.log = createLog();
    game.scrap = 0;
    game.relics = 0;
    game.time = 0;
    game.screen = 'title';
    game.dockSite = null;
    game.dockTooFast = false;
    addLog(game.log, 'info', 'Mission start — salvage run begins at home beacon', 0);
    snapCamera(game.camera, game.ship);
    announce('Starlight Salvage. Press Enter to launch.');
  };

  /** One fixed step of play, driven by a thrust vector (keys or autopilot). */
  game.step = (dt, thrust) => {
    if (game.screen !== 'play') return;
    game.time += dt;
    if (game.scan.state === 'running') {
      // Docked: the ship holds still while the scan runs.
      game.ship.vx *= 0.9;
      game.ship.vy *= 0.9;
      game.ship.thrusting = false;
      stepScan(game.scan, dt, game);
    } else {
      stepShip(game.ship, thrust, dt);
    }
    stepBanner(game.scan, dt);
    game.dockSite = siteWithin(game.world, game.ship.x, game.ship.y, DOCK.range);
    game.dockTooFast = Boolean(game.dockSite) && shipSpeed(game.ship) > DOCK.maxDockSpeed;
    updateCamera(game.camera, game.ship);
    if (game.ship.stranded) {
      game.screen = 'fail';
      announce('Out of fuel. The run ends adrift.');
    } else if (game.relics >= RELICS_TO_WIN) {
      game.screen = 'win';
      announce('Salvage complete. All five relics recovered.');
    }
  };

  /** Advance only the scan ring (used to freeze a mid-scan screenshot). */
  game.stepScanOnly = (dt) => {
    stepScan(game.scan, dt, game);
    stepBanner(game.scan, dt);
  };

  /** Put the camera straight onto the ship. */
  game.snapCameraToShip = () => snapCamera(game.camera, game.ship);

  /** Try to dock at the site under the ship (E key or a click on it). */
  game.tryDock = () => {
    if (game.screen !== 'play' || game.scan.state === 'running') return false;
    const site = game.dockSite;
    if (site && canDock(game.ship, site, shipSpeed(game.ship))) {
      startScan(game.scan, site);
      return true;
    }
    return false;
  };

  /** Click handling on the play screen: a click on a nearby site docks. */
  game.handleClick = (point) => {
    if (game.screen !== 'play') return;
    const wx = point.x + game.camera.x;
    const wy = point.y + game.camera.y;
    const site = siteWithin(game.world, wx, wy, 90);
    if (site && site === game.dockSite) game.tryDock();
  };

  function announce(text) {
    if (status) status.textContent = text;
  }

  /** Start the live loop, or stage one screenshot scene and stop. */
  game.boot = () => {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
    game.reset(seed);
    if (shot) {
      game.shot = shot;
      game.screen = stageShot(shot, game);
      draw(ctx, game, 0);
      window.__shotReady = true;
      return;
    }
    let last = performance.now();
    let acc = 0;
    const frame = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const input = game.input;
      if (input.pressedPause && (game.screen === 'play' || game.screen === 'paused')) {
        game.screen = game.screen === 'play' ? 'paused' : 'play';
      }
      if (game.screen === 'title' && (input.pressedEnter || input.clicked)) {
        game.screen = 'play';
      } else if ((game.screen === 'win' || game.screen === 'fail') && (input.pressedEnter || input.clicked)) {
        game.reset((Date.now() % 100000) + 1);
      } else if (game.screen === 'play') {
        if (input.pressedDock) game.tryDock();
        if (input.clicked) game.handleClick(input.clicked);
        acc += dt;
        while (acc >= STEP) {
          game.step(STEP, thrustVector(input));
          acc -= STEP;
          if (game.screen !== 'play') break;
        }
      }
      clearPresses(input);
      draw(ctx, game, now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  // Debug hook for the play-test and screenshot scripts: a plain snapshot.
  window.__salvage = {
    state: () => ({
      screen: game.screen,
      fuel: Math.ceil(game.ship.fuel),
      scrap: game.scrap,
      relics: game.relics,
      time: Math.round(game.time),
      x: Math.round(game.ship.x),
      y: Math.round(game.ship.y),
      speed: Math.round(shipSpeed(game.ship)),
      scanned: game.world.sites.filter((s) => s.scanned).length,
      stranded: game.ship.stranded,
      reserveLeft: Math.round(game.ship.reserveLeft * 10) / 10,
      log: game.log.entries.map((e) => e.text),
    }),
    game,
  };
  return game;
}

// The page's own boot: canvas sized to the design viewport, game starts.
const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
createGame(canvas).boot();
