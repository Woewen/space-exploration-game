// Starlight Salvage — docking and scanning. One job: turn "the ship is at
// a place" into a discovery — a scan that answers, fuel and scrap that
// land, and a relic when the place hides one.
import { DOCK, FUEL } from './config.js';
import { KIND_BELT, KIND_PLANET, KIND_STATION } from './world.js';
import { addLog } from './log.js';
import { refuel } from './ship.js';

export const SCAN_IDLE = 'idle';
export const SCAN_RUNNING = 'running';
export const SCAN_DONE = 'done';

/** A fresh scan state: nothing being scanned. */
export function createScan() {
  return { state: SCAN_IDLE, site: null, progress: 0, banner: null, bannerLeft: 0 };
}

/** Can the ship dock at this site right now (in range and slow enough)? */
export function canDock(ship, site, speed) {
  if (!site) return false;
  const d = Math.hypot(site.x - ship.x, site.y - ship.y);
  return d <= DOCK.range && speed <= DOCK.maxDockSpeed;
}

/** Begin the scan ring on a site. */
export function startScan(scan, site) {
  scan.state = SCAN_RUNNING;
  scan.site = site;
  scan.progress = 0;
}

/**
 * Advance an in-progress scan. When it fills, the discovery resolves into
 * the log, the resources and (sometimes) a relic. Returns the discovery
 * object on the step it completes, else null.
 */
export function stepScan(scan, dt, game) {
  if (scan.state !== SCAN_RUNNING || !scan.site) return null;
  scan.progress += dt / DOCK.scanSeconds;
  if (scan.progress < 1) return null;
  scan.progress = 1;
  scan.state = SCAN_DONE;
  return resolveDiscovery(scan, game);
}

/** What a site gives up when its scan completes. */
function resolveDiscovery(scan, game) {
  const site = scan.site;
  const wasScanned = site.scanned;
  site.scanned = true;
  const found = { site, relic: false, fuel: 0, scrap: 0, first: !wasScanned };
  if (wasScanned) {
    // A surveyed place still has loose scrap worth picking up.
    found.scrap = DOCK.revisitScrap;
    game.scrap += found.scrap;
    addLog(game.log, 'find', `Re-survey ${site.name} · +${found.scrap} scrap`, game.time);
    scan.banner = { title: `RE-SURVEYED ${site.name.toUpperCase()}`, sub: `+${found.scrap} scrap recovered`, kind: 'find' };
  } else {
    found.scrap = site.scrap;
    game.scrap += found.scrap;
    if (site.fuel) {
      found.fuel = site.kind === KIND_PLANET ? FUEL.max : 60;
      refuel(game.ship, found.fuel);
      addLog(game.log, 'fuel', `发现：${site.name} · 燃料 +${found.fuel} · 废料 +${found.scrap}`, game.time);
    } else {
      addLog(game.log, 'find', `发现：${site.name} · 废料 +${found.scrap}`, game.time);
    }
    if (site.relic) {
      found.relic = true;
      game.relics += 1;
      addLog(game.log, 'relic', `★ 遗迹回收：${site.name} · ${game.relics}/5`, game.time);
      scan.banner = { title: `RELIC RECOVERED — ${site.name.toUpperCase()}`, sub: `Ancient relic ${game.relics} of 5 · +${found.scrap} scrap`, kind: 'relic' };
    } else if (site.fuel) {
      scan.banner = { title: `DISCOVERED ${site.name.toUpperCase()}`, sub: `Fuel +${found.fuel} · Scrap +${found.scrap}`, kind: 'fuel' };
    } else {
      scan.banner = { title: `DISCOVERED ${site.name.toUpperCase()}`, sub: `Scrap +${found.scrap}`, kind: 'find' };
    }
  }
  scan.bannerLeft = 2.6;
  return found;
}

/** Fade the discovery banner out over time. */
export function stepBanner(scan, dt) {
  if (scan.bannerLeft > 0) {
    scan.bannerLeft = Math.max(0, scan.bannerLeft - dt);
    if (scan.bannerLeft <= 0) scan.banner = null;
  }
  if (scan.state === SCAN_DONE && scan.bannerLeft <= 0) {
    scan.state = SCAN_IDLE;
    scan.site = null;
    scan.progress = 0;
  }
}

/** Human words for a site's kind, for the log and the HUD. */
export function kindLabel(kind) {
  if (kind === KIND_PLANET) return 'Planet 行星';
  if (kind === KIND_STATION) return 'Station 空间站';
  if (kind === KIND_BELT) return 'Asteroid Belt 陨石带';
  return 'Site';
}
