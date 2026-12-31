'use strict';
{
const { LIMIT, build, nextRelease, scale, lastAt } = TrackerData;
const NAMES = {
  energy: ['Fuel and power', 'ईंधन और बिजली'], wpi: ['Wholesale prices', 'थोक दाम'], cpi: ['Shop prices', 'दुकान के दाम'],
  crude: ['Crude oil, one barrel', 'कच्चा तेल, एक बैरल'], fx: ['One US dollar', 'एक अमेरिकी डॉलर'], repo: ['RBI interest rate', 'RBI की ब्याज दर'] };
const SHORT = { energy: ['Fuel', 'ईंधन'], wpi: ['Wholesale', 'थोक'], cpi: ['Shops', 'दुकान'] };
const COSTS = {
  energy: ['Fuel and electricity', 'ईंधन और बिजली', 'Diesel, power bills', 'डीज़ल, बिजली का बिल'], primary: ['Raw materials', 'कच्चा माल', 'Farm goods, minerals', 'खेती का माल, खनिज'],
  manufactured: ['Factory-made goods', 'फ़ैक्टरी का सामान', 'Packaging, cloth, parts', 'पैकिंग, कपड़ा, पुर्ज़े'], food: ['Food', 'खाने का सामान', 'Ingredients', 'राशन'], transport: ['Transport', 'भाड़ा', 'Travel and delivery', 'आना-जाना और डिलीवरी'] };
const EFFECT = { crude: ['Moves petrol, diesel and transport', 'पेट्रोल, डीज़ल और भाड़े पर असर'], fx: ['Moves the price of imports', 'आयात के दाम पर असर'], repo: ['Moves loan interest and EMI', 'लोन के ब्याज और EMI पर असर'] };
const UNIT = { crude: v => '$' + Math.round(v), fx: v => '₹' + v.toFixed(2), repo: v => v.toFixed(2) + '%' };
const TICK = { crude: v => '$' + v, fx: v => '₹' + v, repo: v => v + '%' }, STEPS = { crude: [10, 20, 40, 50, 100], fx: [1, 2, 4, 5, 10], repo: [.5, 1, 2] };
const K = ['energy', 'wpi', 'cpi'], COLOUR = { energy: 'fuel', wpi: 'wpi', cpi: 'cpi' };

let D = null, failed = false, hi = false; try { hi = localStorage.getItem('cs-tracker') === 'hi'; } catch (e) {}
const $ = id => document.getElementById(id), L = (en, h) => hi ? h : en, nm = k => L(...NAMES[k]);
const mon = (m, o = { month: 'short' }) => { const [y, n] = m.split('-'); return new Date(y, n - 1, 1).toLocaleDateString(L('en-IN', 'hi-IN'), o); };
const LONG = { month: 'long', year: 'numeric' }, MY = { month: 'short', year: 'numeric' };
const pc = v => { const r = Math.round(v); return (r < 0 ? '−' : '') + Math.abs(r) + '%'; };
const moved = v => { const r = Math.round(v), a = Math.abs(r) + '%'; return r < 0 ? [`down ${a}`, `${a} घटे`] : r ? [`up ${a}`, `${a} बढ़े`] : ['the same as last year', 'पिछले साल जितने']; };
const line = (a, x, y) => { let d = '', pen = 'M'; a.forEach((v, i) => { if (v === null) pen = 'M'; else { d += `${pen}${x(i)} ${y(v)}`; pen = 'L'; } }); return d; };

function figures(i) {
  $('three').innerHTML = K.map(k => { const v = D.main[k][i], p = i ? D.main[k][i - 1] : null; return `<div><span><i style="background:var(--${COLOUR[k]})"></i>${nm(k)}</span><b>${v === null ? '–' : pc(v)}</b><small>${p === null ? '&nbsp;' : `${mon(D.months[i - 1])}: ${pc(p)}`}</small></div>`; }).join('');
  $('when').textContent = L(`Change in one year, ${mon(D.months[i], LONG)}. Touch the chart to see other months.`, `एक साल में बदलाव, ${mon(D.months[i], LONG)}। दूसरे महीने देखने के लिए चार्ट छुएँ।`);
}
function big() {
  const s = $('big'), W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const n = D.months.length - 1, phone = W < 600, l = 40, r = 10, t = 52, b = 26, ax = scale([...K.flatMap(k => D.main[k]), LIMIT]);
  const x = i => l + i * (W - l - r) / n, y = v => t + (ax.hi - v) / (ax.hi - ax.lo) * (H - t - b); let g = '';
  for (let v = ax.lo; v <= ax.hi; v += ax.step) g += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--${v === 0 && ax.lo < 0 ? 'soft' : 'rule'})"/><text x="${l - 7}" y="${y(v) + 4}" text-anchor="end">${pc(v)}</text>`;
  D.months.forEach((m, i) => { if (!phone || (n - i) % 2 === 0) g += `<text x="${x(i)}" y="${H - 5}" text-anchor="${i === n ? 'end' : 'middle'}">${mon(m)}</text>`; });
  const mark = (i, yy, txt) => { const right = i > n / 2; return `<line x1="${x(i)}" x2="${x(i)}" y1="${yy + 5}" y2="${H - b}" stroke="var(--ink)" stroke-dasharray="2 4"/><text x="${x(i) + (right ? 4 : -4)}" y="${yy}" text-anchor="${right ? 'end' : 'start'}" class="note">${txt}</text>`; };
  if (D.passed > 0) { const m = mon(D.months[D.passed]); g += mark(D.passed, 16, phone ? L(`${m}: wholesale passes shops`, `${m}: थोक दाम आगे निकले`) : L(`${m}: wholesale passes shop prices`, `${m}: थोक दाम आगे निकले`)); }
  if (D.crossed > 0) { const m = mon(D.months[D.crossed]); g += mark(D.crossed, 38, L(`${m}: ${phone ? 'shops cross 6%' : 'shop prices cross the limit'}`, `${m}: दुकान के दाम सीमा के पार`)); }
  g += `<line x1="${l}" x2="${W - r}" y1="${y(LIMIT)}" y2="${y(LIMIT)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="7 5"/><text x="${l + 4}" y="${y(LIMIT) - 7}" style="fill:var(--ink)">${phone ? 'RBI 6%' : L('RBI limit 6%', 'RBI की सीमा 6%')}</text>`;
  for (const k of K) {
    const a = D.main[k], e = lastAt(a); if (e < 0) continue; const at = Math.max(0, e - 2);
    g += `<path d="${line(a, x, y)}" fill="none" stroke="var(--${COLOUR[k]})" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(e)}" cy="${y(a[e])}" r="5" fill="var(--${COLOUR[k]})" stroke="var(--bg)" stroke-width="2"/>`;
    // The coloured key above the chart always names the lines; label them here too where there is a figure to sit beside.
    if (a[at] !== null) g += `<text x="${x(at)}" y="${y(a[at]) + (k === 'cpi' && a[at] <= (D.main.wpi[at] ?? Infinity) ? 24 : -14)}" text-anchor="end" class="note">${phone ? L(...SHORT[k]) : nm(k)}</text>`;
  }
  s.innerHTML = g + '<g id="tip"></g>'; s.setAttribute('aria-label', K.map(k => { const v = D.main[k].at(-1); return `${nm(k)} ${v === null ? '–' : pc(v)}`; }).join(', '));
  let was = -1;
  s.onpointermove = s.onpointerdown = e => {
    const i = Math.max(0, Math.min(n, Math.round((e.clientX - s.getBoundingClientRect().left - l) / (W - l - r) * n))); if (i === was) return; was = i; figures(i);
    $('tip').innerHTML = `<line x1="${x(i)}" x2="${x(i)}" y1="${t}" y2="${H - b}" stroke="var(--soft)"/>` + K.map(k => D.main[k][i] === null ? '' : `<circle cx="${x(i)}" cy="${y(D.main[k][i])}" r="6.5" fill="var(--${COLOUR[k]})" stroke="var(--bg)" stroke-width="2"/>`).join('');
  };
  s.onpointerleave = () => { was = -1; $('tip').innerHTML = ''; figures(n); };
}
function small(s) {
  const k = s.dataset.k, a = D.small.find(d => d.id === k).values, W = s.clientWidth; if (!W) return;
  const seen = a.filter(v => v !== null), n = a.length - 1, min = Math.min(...seen), max = Math.max(...seen), st = STEPS[k].find(q => Math.ceil(max / q) - Math.floor(min / q) <= 3) || STEPS[k].at(-1);
  let lo = Math.floor(min / st) * st, top = Math.ceil(max / st) * st; if (top === lo) { lo -= st; top += st; }
  const H = 150, l = 42, r = 8, t = 20, b = 22, x = i => l + i * (W - l - r) / n, y = v => t + (top - v) / (top - lo) * (H - t - b), e = lastAt(a); let g = '';
  for (let v = lo; v <= top + 1e-9; v += st) g += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rule)"/><text x="${l - 7}" y="${y(v) + 4}" text-anchor="end">${TICK[k](v)}</text>`;
  [0, 5, n].forEach(i => g += `<text x="${x(i)}" y="${H - 3}" text-anchor="${i === n ? 'end' : 'middle'}">${mon(D.smallMonths[i])}</text>`);
  s.innerHTML = g + `<path d="${line(a, x, y)}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(e)}" cy="${y(a[e])}" r="5" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/><g class="tip"></g>`;
  const tip = s.querySelector('.tip');
  s.onpointermove = s.onpointerdown = ev => { const i = Math.max(0, Math.min(e, Math.round((ev.clientX - s.getBoundingClientRect().left - l) / (W - l - r) * n))); if (a[i] === null) return; tip.innerHTML = `<circle cx="${x(i)}" cy="${y(a[i])}" r="6" fill="var(--fuel)" stroke="var(--bg)" stroke-width="2"/><text x="${Math.max(l + 40, Math.min(W - 60, x(i)))}" y="12" text-anchor="middle" class="note">${mon(D.smallMonths[i])}: ${UNIT[k](a[i])}</text>`; };
  s.onpointerleave = () => tip.innerHTML = '';
}
const ro = new ResizeObserver(es => es.forEach(e => e.target.id === 'big' ? big() : small(e.target)));

function release(day) { // "around 12 January", or "any day now" once that date has gone by
  const d = nextRelease(D.end, day); if (d < new Date()) return L('due any day now', 'अब किसी भी दिन');
  const t = d.toLocaleDateString(L('en-IN', 'hi-IN'), { day: 'numeric', month: 'long' }); return L(`around ${t}`, `लगभग ${t}`);
}
function draw() {
  document.documentElement.lang = L('en', 'hi'); $('lang').textContent = L('हिंदी', 'English'); $('lang').lang = L('hi', 'en');
  $('page').hidden = !D; $('msg').hidden = !!D;
  const more = `<p><a href="details.html">${L('Cost simulator and detailed data', 'खर्च का कैलकुलेटर और पूरे आँकड़े')}</a> ${L('(English)', '(अंग्रेज़ी में)')}</p>`;
  if (!D) {
    $('h').textContent = L('India price tracker', 'भारत के दाम'); $('sub').textContent = '';
    $('msg').textContent = failed ? L('The prices could not be loaded. Please reload the page.', 'दाम नहीं खुल पाए। कृपया पेज फिर से खोलें।') : L('Loading prices…', 'दाम आ रहे हैं…'); $('foot').innerHTML = more; return;
  }
  const w = D.main.wpi.at(-1), c = D.main.cpi.at(-1), mw = moved(w), mc = moved(c), ahead = w > c;
  $('h').textContent = L(`Wholesale prices are ${mw[0]}. Shop prices are ${mc[0]}.`, `थोक दाम ${mw[1]}। दुकान के दाम ${mc[1]}।`);
  $('sub').textContent = (ahead ? L('What businesses pay is rising faster than what customers pay.', 'व्यापारी का खर्च ग्राहक के दाम से तेज़ बढ़ रहा है।') : L('What businesses pay is not rising faster than what customers pay.', 'व्यापारी का खर्च ग्राहक के दाम से तेज़ नहीं बढ़ रहा।')) + (w > 0 && ahead || c > LIMIT ? ' ' + L('Check your supplier rates and stock now.', 'अपने सप्लायर के रेट और स्टॉक अभी जाँचें।') : '');
  figures(D.months.length - 1);
  const top = Math.max(1, ...D.costs.map(d => Math.abs(d.value)));
  $('bars').innerHTML = `<h2>${L('Which of your costs went up most?', 'आपका कौन सा खर्च सबसे ज़्यादा बढ़ा?')}</h2><p>${L(`Change in one year, ${mon(D.end, MY)}`, `एक साल में बदलाव, ${mon(D.end, MY)}`)}</p>` + D.costs.map(d => { const n = COSTS[d.id]; return `<div class="r ${d.id === 'energy' ? 'f' : ''}"><span>${L(n[0], n[1])}<small>${L(n[2], n[3])}${d.month === D.end ? '' : ` · ${mon(d.month, MY)}`}</small></span><div><i style="width:${Math.max(0, d.value) / top * 84}%"></i><b>${pc(d.value)}</b></div></div>`; }).join('');
  $('also').hidden = !D.small.length;
  $('also').innerHTML = `<h2>${L('Also worth watching', 'इन पर भी नज़र रखें')}</h2><div id="grid">${D.small.map(({ id, values }) => { const i = lastAt(values); return `<div><h3>${nm(id)}</h3><div class="v">${UNIT[id](values[i])}</div><small>${L(...EFFECT[id])} · ${mon(D.smallMonths[i], MY)}</small><svg class="sm" data-k="${id}" role="img" aria-label="${nm(id)}: ${UNIT[id](values[i])}"></svg></div>`; }).join('')}</div>`;
  $('why').innerHTML = `<h2>${L('Why watch early? 9% more cost can cut profit almost in half', 'पहले से क्यों देखें? खर्च 9% बढ़े तो मुनाफ़ा लगभग आधा')}</h2><p>${L('Example from the research paper: a small snack maker with ₹12 lakh sales and ₹10 lakh costs a month, who does not change prices.', 'रिसर्च पेपर का उदाहरण: नमकीन बनाने वाला छोटा कारखाना, महीने की बिक्री ₹12 लाख, खर्च ₹10 लाख, दाम नहीं बदले।')}</p><div class="r"><span>${L('Profit before', 'पहले मुनाफ़ा')}</span><div><i style="width:64%"></i><b>₹2,00,000</b></div></div><div class="r f"><span>${L('Profit after', 'बाद में मुनाफ़ा')}</span><div><i style="width:34.4%"></i><b>₹1,07,600</b></div></div>`;
  const cell = v => v === null ? '–' : v.toFixed(2).replace('-', '−') + '%';
  $('foot').innerHTML = `<p class="next"><b>${L('Next numbers:', 'अगले आँकड़े:')}</b> ${L(`shop prices ${release(12)}, wholesale prices ${release(14)}. A look once a month is enough.`, `दुकान के दाम ${release(12)}, थोक दाम ${release(14)}। महीने में एक बार देखना काफ़ी है।`)}</p><p>${L('This is a warning sign, not a forecast. These are India averages, so compare them with your own bills. A falling line above zero means prices are rising more slowly, not getting cheaper.', 'यह चेतावनी है, भविष्यवाणी नहीं। ये भारत के औसत हैं, इन्हें अपने बिलों से मिलाएँ। शून्य के ऊपर नीचे जाती लाइन का मतलब है कि दाम धीरे बढ़ रहे हैं, सस्ते नहीं हो रहे।')}</p>
  <details><summary>${L('Numbers and sources', 'आँकड़े और स्रोत')}</summary><div class="s"><table><tr><th>${L('Month', 'महीना')}</th>${K.map(k => `<th>${nm(k)}</th>`).join('')}</tr>${D.months.map((m, i) => `<tr><td>${mon(m, MY)}</td>${K.map(k => `<td>${cell(D.main[k][i])}</td>`).join('')}</tr>`).reverse().join('')}</table></div><p>${L('Wholesale prices are the Wholesale Price Index (WPI), shop prices the Consumer Price Index (CPI), both from MoSPI. Fuel and power is part of the WPI. The RBI rate comes via BIS; crude oil and the dollar via FRED.', 'थोक दाम यानी Wholesale Price Index (WPI), दुकान के दाम यानी Consumer Price Index (CPI), दोनों MoSPI से। ईंधन और बिजली WPI का हिस्सा है। RBI की दर BIS से; कच्चा तेल और डॉलर FRED से।')}</p></details>${more}<p>${L('Built around “Beyond the Inflation Numbers”, a research paper from Brihan Maharashtra College of Commerce, Pune, 2026–27.', '“Beyond the Inflation Numbers” पर आधारित, बृहन् महाराष्ट्र कॉलेज ऑफ़ कॉमर्स, पुणे का रिसर्च पेपर, 2026–27।')}</p>`;
  ro.disconnect(); document.querySelectorAll('svg').forEach(s => ro.observe(s));
}
$('lang').onclick = () => { hi = !hi; try { localStorage.setItem('cs-tracker', L('en', 'hi')); } catch (e) {} draw(); };
draw();
fetch('data/indicators.json').then(r => { if (!r.ok) throw Error(`HTTP ${r.status}`); return r.json(); }).then(j => { D = build(j.observations); failed = !D; }).catch(e => { console.warn('Price data unavailable', e); failed = true; }).then(draw);
}
