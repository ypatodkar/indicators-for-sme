// Turns data/indicators.json into what the tracker page draws. No page code here, so it can be tested in Node.
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.TrackerData = factory(); })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
'use strict';
const LIMIT = 6;   // RBI upper limit for retail inflation, %
const MONTHS = 12; // months shown in every chart
const COSTS = ['energy', 'primary', 'manufactured', 'food', 'transport'];
const toIndex = m => { const [y, n] = m.split('-').map(Number); return y * 12 + n - 1; };
const toMonth = i => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
const lastAt = a => a.findLastIndex(v => v !== null);

// First month of the unbroken run, up to the end, in which test() is true. -1 if it is not true at the end,
// or if the run was already under way when the chart starts (then we did not see it begin).
function runStart(length, test) {
  if (!test(length - 1)) return -1;
  let i = length - 1; while (i > 0 && test(i - 1)) i--;
  return i === 0 ? -1 : i;
}

function build(observations) {
  const values = {};
  for (const o of Array.isArray(observations) ? observations : [])
    if (o && typeof o.indicator === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(o.month) && Number.isFinite(o.value)) (values[o.indicator] ??= {})[o.month] = o.value;
  const monthsOf = id => Object.keys(values[id] || {}).sort();
  // Retail figures come out about two days before wholesale ones: the headline uses the latest month that has both.
  const end = monthsOf('cpi').filter(m => values.wpi && m in values.wpi).at(-1);
  if (!end) return null;
  const windowTo = last => Array.from({ length: MONTHS }, (_, i) => toMonth(toIndex(last) - MONTHS + 1 + i));
  const series = (id, months) => months.map(m => values[id]?.[m] ?? null);
  const months = windowTo(end), main = { energy: series('energy', months), wpi: series('wpi', months), cpi: series('cpi', months) };
  const both = i => main.wpi[i] !== null && main.cpi[i] !== null;
  const small = ['crude', 'fx', 'repo'].filter(id => monthsOf(id).length);
  const smallEnd = small.map(id => monthsOf(id).at(-1)).sort().at(-1);
  const smallMonths = smallEnd ? windowTo(smallEnd) : [];
  return {
    end, months, main,
    passed: runStart(MONTHS, i => both(i) && main.wpi[i] > main.cpi[i]),
    crossed: runStart(MONTHS, i => main.cpi[i] !== null && main.cpi[i] > LIMIT),
    costs: COSTS.filter(id => monthsOf(id).length).map(id => { const month = monthsOf(id).at(-1); return { id, month, value: values[id][month] }; }).sort((a, b) => b.value - a.value),
    smallMonths, small: small.map(id => ({ id, values: series(id, smallMonths) })).filter(s => lastAt(s.values) >= 0)
  };
}
// Figures for a month come out about the 12th (retail) and 14th (wholesale) of the next month.
const nextRelease = (end, day) => { const i = toIndex(end) + 2; return new Date(Math.floor(i / 12), i % 12, day); };
// Round steps that cover every value, always including zero.
function scale(values, steps = [1, 2, 5, 10, 20, 50, 100]) {
  const v = values.filter(x => x !== null), lo = Math.min(0, ...v), hi = Math.max(1, ...v), step = steps.find(s => Math.ceil(hi / s) - Math.floor(lo / s) <= 5) || steps.at(-1);
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}
return { LIMIT, build, nextRelease, scale, lastAt };
});
