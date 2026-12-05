// Starlight Salvage — everything the eye sees. One job: draw the world,
// the ship, the HUD and the screens on the canvas, from the game state.
import { VIEW, WORLD, RELICS_TO_WIN, SCORE } from './config.js';
import { KIND_BELT, KIND_PLANET, KIND_STATION } from './world.js';
import { formatClock } from './log.js';
import { kindLabel } from './scan.js';

const GOLD = '#ffd97a';
const CYAN = '#7ee0d2';
const PANEL = 'rgba(8, 16, 32, 0.78)';
const PANEL_EDGE = 'rgba(126, 224, 210, 0.35)';

/** A fresh camera, looking at the home corner. */
export function createCamera() {
  return { x: 0, y: 0 };
}

/** Keep the ship centred, clamped so the camera never leaves the map. */
export function updateCamera(camera, ship) {
  const tx = ship.x - VIEW.width / 2;
  const ty = ship.y - VIEW.height / 2;
  camera.x += (tx - camera.x) * 0.08;
  camera.y += (ty - camera.y) * 0.08;
  camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, camera.x));
  camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, camera.y));
}

/** Snap the camera straight onto the ship (used by the staged shots). */
export function snapCamera(camera, ship) {
  camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
  camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
}

/** Draw one frame of the game. */
export function draw(ctx, game, now) {
  const { world, ship, camera } = game;
  drawSpace(ctx, world, camera, now);
  for (const site of world.sites) drawSite(ctx, site, camera, now);
  drawShip(ctx, ship, camera, now);
  drawScanFx(ctx, game, camera);
  if (game.screen === 'play' || game.screen === 'paused') drawHud(ctx, game, now);
  if (game.screen === 'title') drawTitle(ctx, game, now);
  if (game.screen === 'win') drawEnd(ctx, game, true);
  if (game.screen === 'fail') drawEnd(ctx, game, false);
  if (game.screen === 'paused') drawPaused(ctx);
}

/* ---------------- the map ---------------- */

function drawSpace(ctx, world, camera, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#0a1024');
  grad.addColorStop(1, '#120a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Nebulae, slow and far away.
  for (const neb of world.nebulae) {
    const sx = neb.x - camera.x * 0.55;
    const sy = neb.y - camera.y * 0.55;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, hexA(neb.color, 0.16));
    g.addColorStop(1, hexA(neb.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }
  // Parallax stars, three depths.
  for (const star of world.stars) {
    const f = 0.25 + star.layer * 0.22;
    let sx = (star.x - camera.x * f) % VIEW.width;
    let sy = (star.y - camera.y * f) % VIEW.height;
    if (sx < 0) sx += VIEW.width;
    if (sy < 0) sy += VIEW.height;
    const tw = 0.55 + 0.45 * Math.sin(now / 700 + star.twinkle);
    ctx.globalAlpha = tw * (0.45 + star.layer * 0.25);
    ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSite(ctx, site, camera, now) {
  const sx = site.x - camera.x;
  const sy = site.y - camera.y;
  if (sx < -120 || sx > VIEW.width + 120 || sy < -120 || sy > VIEW.height + 120) return;
  if (site.kind === KIND_PLANET) drawPlanet(ctx, site, sx, sy, now);
  else if (site.kind === KIND_STATION) drawStation(ctx, site, sx, sy, now);
  else drawBelt(ctx, site, sx, sy, now);
  // Name tag under every place, so the map reads as places, not dots.
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = site.scanned ? 'rgba(200, 215, 235, 0.55)' : '#e8f0ff';
  ctx.fillText(site.name, sx, sy + site.r + 18);
  if (site.relic && !site.scanned) {
    ctx.fillStyle = GOLD;
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('◆ relic signal', sx, sy + site.r + 34);
  }
  if (site.scanned) {
    ctx.fillStyle = 'rgba(126, 224, 210, 0.8)';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('✓ surveyed', sx, sy + site.r + 34);
  }
}

function drawPlanet(ctx, site, sx, sy) {
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, site.r * 0.6, sx, sy, site.r * 1.6);
  glow.addColorStop(0, hexA(site.color, 0.28));
  glow.addColorStop(1, hexA(site.color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, site.r * 1.6, 0, Math.PI * 2);
  ctx.fill();
  if (site.ring) {
    ctx.strokeStyle = hexA(site.color, 0.55);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(sx, sy, site.r * 1.7, site.r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const body = ctx.createRadialGradient(sx - site.r * 0.35, sy - site.r * 0.4, site.r * 0.1, sx, sy, site.r);
  body.addColorStop(0, lighten(site.color, 0.55));
  body.addColorStop(0.55, site.color);
  body.addColorStop(1, darken(site.color, 0.45));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, site.r, 0, Math.PI * 2);
  ctx.fill();
  // Surface detail: bands or craters, seeded per planet.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, site.r, 0, Math.PI * 2);
  ctx.clip();
  if (site.detail === 'bands') {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(sx - site.r, sy + i * site.r * 0.32, site.r * 2, site.r * 0.13);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(sx - site.r, sy + i * site.r * 0.32 + site.r * 0.16, site.r * 2, site.r * 0.1);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const c of site.craters) {
      ctx.beginPath();
      ctx.arc(sx + Math.cos(c.a) * c.d, sy + Math.sin(c.a) * c.d, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawStation(ctx, site, sx, sy, now) {
  ctx.strokeStyle = '#d8c98a';
  ctx.lineWidth = 3;
  ctx.fillStyle = '#3a3423';
  ctx.beginPath();
  ctx.arc(sx, sy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Arms and docking spars.
  ctx.beginPath();
  ctx.moveTo(sx - 30, sy);
  ctx.lineTo(sx + 30, sy);
  ctx.moveTo(sx, sy - 24);
  ctx.lineTo(sx, sy + 24);
  ctx.stroke();
  ctx.fillStyle = '#d8c98a';
  ctx.fillRect(sx - 34, sy - 4, 8, 8);
  ctx.fillRect(sx + 26, sy - 4, 8, 8);
  ctx.fillRect(sx - 4, sy - 28, 8, 8);
  // Blinking beacon.
  const blink = (Math.sin(now / 350) + 1) / 2;
  ctx.fillStyle = `rgba(255, 90, 90, ${0.35 + blink * 0.65})`;
  ctx.beginPath();
  ctx.arc(sx, sy - 30, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hexA(site.color, 0.4);
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, site.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBelt(ctx, site, sx, sy, now) {
  ctx.strokeStyle = 'rgba(201, 184, 163, 0.35)';
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(sx, sy, site.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const rock of site.rocks) {
    const a = rock.a + now / 1000 * rock.spin * 0.1;
    const rx = sx + Math.cos(a) * rock.d;
    const ry = sy + Math.sin(a) * rock.d;
    ctx.fillStyle = '#8d8272';
    ctx.beginPath();
    ctx.arc(rx, ry, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(rx - rock.r * 0.3, ry - rock.r * 0.3, rock.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------------- the ship ---------------- */

function drawShip(ctx, ship, camera, now) {
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting — flicker makes the thrust visible.
  if (ship.thrusting) {
    const flick = 16 + Math.sin(now / 40) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Salvage tug: angular hull, cockpit, cargo claw.
  ctx.fillStyle = '#e8ecf4';
  ctx.strokeStyle = '#2b3446';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-6, -11);
  ctx.lineTo(-14, -7);
  ctx.lineTo(-14, 7);
  ctx.lineTo(-6, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8f2';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -7);
  ctx.lineTo(-20, -11);
  ctx.moveTo(-14, 7);
  ctx.lineTo(-20, 11);
  ctx.stroke();
  ctx.restore();
  // Soft engine glow under the ship.
  if (ship.thrusting) {
    ctx.fillStyle = 'rgba(255, 180, 80, 0.12)';
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------------- scan effects ---------------- */

function drawScanFx(ctx, game, camera) {
  const { scan } = game;
  if (scan.state === 'running' && scan.site) {
    const sx = scan.site.x - camera.x;
    const sy = scan.site.y - camera.y;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, scan.site.r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, scan.site.r + 14, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = CYAN;
    ctx.fillText(`SCANNING ${scan.site.name.toUpperCase()}…`, sx, sy - scan.site.r - 26);
  }
  if (scan.banner) {
    const alpha = Math.min(1, scan.bannerLeft / 0.8);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = scan.banner.kind === 'relic' ? GOLD : '#eaf4ff';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.fillText(scan.banner.title, VIEW.width / 2, 120);
    ctx.shadowBlur = 0;
    ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe0f5';
    ctx.fillText(scan.banner.sub, VIEW.width / 2, 148);
    ctx.globalAlpha = 1;
  }
}

/* ---------------- HUD ---------------- */

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, game, now) {
  const { ship, log } = game;
  // Top-left: resources. Always visible, always readable.
  panel(ctx, 16, 14, 268, 132);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('★ STARLIGHT SALVAGE', 30, 36);
  // Fuel bar.
  ctx.fillStyle = '#cfe0f5';
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('燃料 FUEL', 30, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(110, 50, 150, 14);
  const fuelFrac = Math.max(0, ship.fuel / 100);
  ctx.fillStyle = fuelFrac > 0.35 ? '#57c98a' : fuelFrac > 0.15 ? '#f2b04a' : '#f25e5e';
  ctx.fillRect(110, 50, 150 * fuelFrac, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(ship.fuel)), 264, 62);
  // Scrap, relics, time.
  ctx.fillStyle = '#cfe0f5';
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('废料 SCRAP', 30, 90);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(game.scrap), 110, 90);
  ctx.fillStyle = '#cfe0f5';
  ctx.fillText('遗迹 RELICS', 30, 116);
  ctx.fillStyle = GOLD;
  ctx.fillText(`${game.relics} / ${RELICS_TO_WIN}`, 110, 116);
  for (let i = 0; i < RELICS_TO_WIN; i += 1) {
    ctx.fillStyle = i < game.relics ? GOLD : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(178 + i * 18, 111, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#cfe0f5';
  ctx.fillText('时间 TIME', 30, 140);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(formatClock(game.time), 110, 140);
  // Top-right: minimap of the whole star map.
  drawMinimap(ctx, game);
  // Bottom-right: discovery log.
  panel(ctx, VIEW.width - 396, VIEW.height - 34 - log.entries.length * 24 - 34, 380, log.entries.length * 24 + 34);
  const lx = VIEW.width - 396;
  const ly = VIEW.height - 34 - log.entries.length * 24 - 34;
  ctx.fillStyle = CYAN;
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG  发现日志', lx + 14, ly + 20);
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  log.entries.forEach((entry, i) => {
    const ey = ly + 42 + i * 24;
    ctx.fillStyle = entry.kind === 'relic' ? GOLD : entry.kind === 'fuel' ? '#57c98a' : '#cfe0f5';
    ctx.fillText('●', lx + 14, ey);
    ctx.fillStyle = '#e8f0ff';
    ctx.fillText(entry.text, lx + 30, ey);
    ctx.fillStyle = 'rgba(207, 224, 245, 0.55)';
    ctx.textAlign = 'right';
    ctx.fillText(entry.stamp, lx + 366, ey);
    ctx.textAlign = 'left';
  });
  // Bottom-left: controls.
  ctx.fillStyle = 'rgba(207, 224, 245, 0.75)';
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / ←↑→↓ thrust  ·  click a site or press E to dock & scan  ·  P pause', 16, VIEW.height - 16);
  // Dock prompt.
  if (game.dockSite && game.scan.state !== 'running') {
    const site = game.dockSite;
    ctx.textAlign = 'center';
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#0a1024';
    const label = game.dockTooFast
      ? `TOO FAST — slow down to dock at ${site.name}`
      : `DOCK AT ${site.name.toUpperCase()} — ${kindLabel(site.kind)} · click the site or press E`;
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = 'rgba(255, 217, 122, 0.95)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - w / 2, VIEW.height - 84, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#0a1024';
    ctx.fillText(label, VIEW.width / 2, VIEW.height - 61);
    ctx.textAlign = 'left';
  }
  // Reserve countdown — the last chance after the tank runs dry.
  if (ship.fuel <= 0 && ship.reserveLeft > 0 && !ship.stranded) {
    const blink = Math.sin(now / 120) > 0;
    ctx.textAlign = 'center';
    ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = blink ? '#ff6a6a' : '#ffb0b0';
    ctx.fillText(`⚠ FUEL EMPTY — RESERVE ${Math.ceil(ship.reserveLeft)}s — reach a fuel site!`, VIEW.width / 2, 178);
    ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, game) {
  const mw = 230;
  const mh = 158;
  const mx = VIEW.width - mw - 16;
  const my = 14;
  panel(ctx, mx, my, mw, mh);
  ctx.fillStyle = CYAN;
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAR MAP  星图', mx + 10, my + 17);
  const sx = (x) => mx + 10 + (x / WORLD.width) * (mw - 20);
  const sy = (y) => my + 26 + (y / WORLD.height) * (mh - 36);
  for (const site of game.world.sites) {
    ctx.fillStyle = site.scanned ? 'rgba(160,175,195,0.6)' : site.color;
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.relic && !site.scanned ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (site.relic && !site.scanned) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx(site.x), sy(site.y), 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The ship, and the camera's view box.
  const shipX = sx(game.ship.x);
  const shipY = sy(game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(shipX + 6, shipY);
  ctx.lineTo(shipX - 5, shipY - 4.5);
  ctx.lineTo(shipX - 5, shipY + 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(
    sx(game.camera.x), sy(game.camera.y),
    (VIEW.width / WORLD.width) * (mw - 20), (VIEW.height / WORLD.height) * (mh - 36),
  );
}

/* ---------------- screens ---------------- */

function dim(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, game) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT SALVAGE', VIEW.width / 2, 220);
  ctx.fillStyle = '#cfe0f5';
  ctx.font = '600 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('星 海 拾 荒', VIEW.width / 2, 262);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Fly the salvage tug across a forgotten star map. Dock at planets, stations', VIEW.width / 2, 330);
  ctx.fillText('and asteroid belts, scan them, and bring home all 5 ancient relics.', VIEW.width / 2, 356);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Fuel burns while you fly — plan your route, or drift home on empty.', VIEW.width / 2, 396);
  ctx.fillStyle = '#cfe0f5';
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / arrow keys — thrust    ·    click a site or press E — dock & scan    ·    P — pause', VIEW.width / 2, 452);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 400);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW.width / 2, 540);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game, won) {
  dim(ctx);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = GOLD;
    ctx.font = '800 48px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SALVAGE COMPLETE', VIEW.width / 2, 230);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('All 5 ancient relics recovered — the run is a legend back home.', VIEW.width / 2, 272);
  } else {
    ctx.fillStyle = '#ff6a6a';
    ctx.font = '800 48px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('OUT OF FUEL', VIEW.width / 2, 230);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('The tug drifts silent between the stars. The run ends here.', VIEW.width / 2, 272);
  }
  const score = game.scrap * SCORE.perScrap + game.relics * SCORE.perRelic
    + (won ? Math.max(0, SCORE.parSeconds - Math.floor(game.time)) * SCORE.timeBonusPerSecond : 0);
  ctx.fillStyle = '#cfe0f5';
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`RELICS  ${game.relics} / ${RELICS_TO_WIN}      SCRAP  ${game.scrap}      TIME  ${formatClock(game.time)}      SCORE  ${score}`, VIEW.width / 2, 350);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 400);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, 440);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cfe0f5';
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 28);
  ctx.textAlign = 'left';
}

/* ---------------- colour helpers ---------------- */

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lighten(hex, amount) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (c) => Math.min(255, Math.round(c + (255 - c) * amount));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function darken(hex, amount) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (c) => Math.max(0, Math.round(c * (1 - amount)));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}
