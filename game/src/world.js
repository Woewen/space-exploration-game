// Starlight Salvage — the star map. One job: build the world for a seed
// (stars, nebulae, and the twelve places worth reaching) and answer
// questions about it (what is near a point, what is left to find).
import { WORLD } from './config.js';
import { int, mulberry32, pick, range, shuffle } from './random.js';

export const KIND_PLANET = 'planet';
export const KIND_STATION = 'station';
export const KIND_BELT = 'belt';

// The twelve places. Positions are fixed by hand so the map always reads:
// a safe home corner, fuel stops on the way out, and the relics far away.
const SITE_DEFS = [
  // Planets — the fuel stops. The first two are close to home.
  { kind: KIND_PLANET, name: 'Ashara', cn: '阿莎拉', x: 620, y: 480, r: 44, color: '#58c98a', fuel: true, scrap: 20, detail: 'bands' },
  { kind: KIND_PLANET, name: 'Brumal', cn: '布鲁玛', x: 1150, y: 900, r: 36, color: '#7ec8f2', fuel: true, scrap: 25, detail: 'ice' },
  { kind: KIND_PLANET, name: 'Cindral', cn: '辛德拉', x: 1980, y: 620, r: 40, color: '#f2a35e', fuel: false, scrap: 60, detail: 'craters' },
  { kind: KIND_PLANET, name: 'Duskhaven', cn: '暮港', x: 2650, y: 1450, r: 48, color: '#b78af2', fuel: false, scrap: 45, detail: 'bands', relic: true },
  { kind: KIND_PLANET, name: 'Emberdeep', cn: '烬渊', x: 2900, y: 520, r: 42, color: '#f25e5e', fuel: false, scrap: 50, detail: 'craters', relic: true },
  // Abandoned stations — quiet, and two of them hide a relic.
  { kind: KIND_STATION, name: 'Hollow Anchorage', cn: '空锚站', x: 900, y: 1650, r: 30, color: '#e8d27a', fuel: true, scrap: 35, detail: 'hub', relic: true },
  { kind: KIND_STATION, name: 'Waystation Kestrel', cn: '红隼中继站', x: 2050, y: 1300, r: 28, color: '#e8d27a', fuel: true, scrap: 30, detail: 'hub' },
  { kind: KIND_STATION, name: 'Derelict Meridian', cn: '子午残骸', x: 2450, y: 1950, r: 32, color: '#e8d27a', fuel: false, scrap: 55, detail: 'hub', relic: true },
  // Asteroid belts — rich in scrap, no fuel, and one hides the last relic.
  { kind: KIND_BELT, name: 'Shatterfield', cn: '碎星带', x: 1500, y: 1750, r: 58, color: '#c9b8a3', fuel: false, scrap: 70, detail: 'rocks' },
  { kind: KIND_BELT, name: 'Pale Drift', cn: '苍白漂流带', x: 1750, y: 300, r: 52, color: '#c9b8a3', fuel: false, scrap: 55, detail: 'rocks' },
  { kind: KIND_BELT, name: "The Long Scar", cn: '长痕带', x: 2850, y: 1050, r: 60, color: '#c9b8a3', fuel: false, scrap: 65, detail: 'rocks', relic: true },
  { kind: KIND_BELT, name: "Widow's Belt", cn: '寡妇带', x: 1150, y: 2050, r: 50, color: '#c9b8a3', fuel: false, scrap: 50, detail: 'rocks' },
];

const NEBULA_COLORS = ['#5b3a8c', '#1f6f7a', '#8c4a2b', '#2b4a8c'];

/** Build the whole map for `seed`: stars, nebulae and the twelve sites. */
export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      r: range(rng, 0.5, 2.1),
      layer: int(rng, 0, 2),
      twinkle: range(rng, 0, Math.PI * 2),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: range(rng, 200, WORLD.width - 200),
      y: range(rng, 200, WORLD.height - 200),
      r: range(rng, 260, 520),
      color: pick(rng, NEBULA_COLORS),
    });
  }
  const sites = SITE_DEFS.map((def, index) => {
    const site = { ...def, id: index, scanned: false, scanAngle: range(rng, 0, Math.PI * 2) };
    if (def.kind === KIND_BELT) {
      site.rocks = [];
      for (let i = 0; i < 26; i += 1) {
        site.rocks.push({
          a: range(rng, 0, Math.PI * 2),
          d: range(rng, def.r * 0.25, def.r),
          r: range(rng, 2.5, 8),
          spin: range(rng, -0.4, 0.4),
        });
      }
    }
    if (def.kind === KIND_PLANET) {
      site.craters = [];
      const n = def.detail === 'craters' ? 7 : 3;
      for (let i = 0; i < n; i += 1) {
        site.craters.push({
          a: range(rng, 0, Math.PI * 2),
          d: range(rng, 0, def.r * 0.6),
          r: range(rng, 3, 8),
        });
      }
      site.ring = def.name === 'Duskhaven' || def.name === 'Cindral';
    }
    return site;
  });
  return { seed, stars, nebulae, sites, home: { x: 240, y: 320 } };
}

/** The nearest unscanned site to a point, or null when all are surveyed. */
export function nearestUnscanned(world, x, y) {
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

/** The nearest unscanned relic site, or null when all relics are found. */
export function nearestRelic(world, x, y) {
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

/** The nearest fuel site to a point (scanned or not). */
export function nearestFuelSite(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (!site.fuel) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** The site whose centre is within `range` of a point, nearest first. */
export function siteWithin(world, x, y, rangePx) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    const d = Math.hypot(site.x - x, site.y - y);
    if (d <= rangePx && d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** How many relics the map holds (fixed by the site list). */
export function relicTotal(world) {
  return world.sites.filter((s) => s.relic).length;
}

/** A shuffled visiting order for the autopilot's first sweep (deterministic per seed). */
export function sweepOrder(world) {
  return shuffle(mulberry32(world.seed + 77), world.sites.map((s) => s.id));
}
