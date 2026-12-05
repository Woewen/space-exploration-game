// Starlight Salvage — the discovery log. One job: keep the last few
// things the crew found, newest last, in the words the HUD shows.
export const LOG_MAX = 5;

/** An empty log. */
export function createLog() {
  return { entries: [] };
}

/** Add a line. `kind` is 'find', 'fuel', 'relic' or 'info' (drives the colour). */
export function addLog(log, kind, text, timeSeconds) {
  const stamp = formatClock(timeSeconds);
  log.entries.push({ kind, text, stamp });
  while (log.entries.length > LOG_MAX) log.entries.shift();
}

/** Mission clock as mm:ss. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}
