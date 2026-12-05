// Starlight Salvage — tuning constants. One place for every number the
// rest of the game reads, so balancing is a one-file job.
export const WORLD = {
  width: 3200,
  height: 2200,
};

export const VIEW = {
  width: 1280,
  height: 800,
};

// Ship flight model: thrust you can see, drift you have to plan around.
export const SHIP = {
  radius: 14,
  thrust: 300, // px/s^2 while a thrust key is held
  drag: 0.45, // 1/s velocity damping — light, so the ship keeps gliding
  maxSpeed: 360,
  turnRate: 0, // the ship faces its velocity; no separate turning
};

// Fuel: the clock that makes every route a decision.
export const FUEL = {
  max: 100,
  start: 100,
  thrustPerSecond: 9, // burn while thrusting
  idlePerSecond: 0.5, // slow burn just for staying alive out here
  reserveSeconds: 8, // grace drift after the tank hits zero
  dockRefuel: 25, // fuel back from docking at a fuel site while on reserve
};

// Docking and scanning.
export const DOCK = {
  range: 86, // px from a site centre inside which docking is offered
  maxDockSpeed: 150, // must be slower than this to dock
  scanSeconds: 1.4, // the scan ring fills for this long
  revisitScrap: 5, // scrap for re-scanning a surveyed site
};

// The win: five relics, one at each of five far-flung sites.
export const RELICS_TO_WIN = 5;

// Scoring on the win screen.
export const SCORE = {
  perRelic: 100,
  perScrap: 1,
  timeBonusPerSecond: 2, // under the par time
  parSeconds: 240,
};

// Fixed step used by the simulation and by the screenshot staging.
export const STEP = 1 / 60;
