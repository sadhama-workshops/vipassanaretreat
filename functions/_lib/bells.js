// Which reminder or bell is due on a device now, in the device's own time zone, and how many minutes until the next one.
const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
export const WINDOW = 14;   // minutes: a slot may ring this late, never later
export function localNow(tz, at = Date.now()) {
  try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); } catch (e) { tz = 'Europe/London'; }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Europe/London', hour: '2-digit', minute: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(at)).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute };
}
const slotsOf = rec => { const slots = [];
  if (rec.reminder && rec.reminder.on) slots.push({ kind: 'reminder', slot: mins(rec.reminder.time) });
  if (rec.bell && rec.bell.on && rec.bell.every > 0) for (let s = mins(rec.bell.from); s <= mins(rec.bell.to); s += rec.bell.every) slots.push({ kind: 'bell', slot: s });
  return slots; };
// done: today's slots that already rang, as "bell-540"
export function plan(rec, now, done = []) {
  const slots = slotsOf(rec);
  const due = slots.filter(d => now.m >= d.slot && now.m - d.slot < WINDOW && !done.includes(`${d.kind}-${d.slot}`)).sort((a, b) => (a.kind === 'reminder' ? -1 : b.kind === 'reminder' ? 1 : b.slot - a.slot));
  const waits = slots.map(d => d.slot > now.m ? d.slot - now.m : d.slot + 1440 - now.m);
  return { due, hit: due[0] || null, wait: waits.length ? Math.min(...waits) : null };
}
// the message that just arrived: the newest slot of the last half hour (a push waits that long at most), the reminder before the bell
export function lastKind(rec, now) { const l = slotsOf(rec).filter(d => now.m >= d.slot && now.m - d.slot <= 45).sort((a, b) => b.slot - a.slot || (a.kind === 'reminder' ? -1 : 1)); return l.length ? l[0].kind : 'bell'; }
