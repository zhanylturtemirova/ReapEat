// Summarises themealdb-check-output.json and fetches provider pages (text only, keyword lines).
const fs = require('fs');
const path = require('path');
const o = JSON.parse(fs.readFileSync(path.join(__dirname, 'themealdb-check-output.json'), 'utf8'));
console.log('date', o.date);
for (const f of o.filters) console.log('filter', f.name, f.status, f.ms + 'ms', 'count=' + f.count, JSON.stringify(f.rateHeaders));
console.log('response header names:', o.filters[0].headerNames.join(','));
for (const l of o.lookups) {
  console.log('lookup', l.id, l.status, l.ms + 'ms', JSON.stringify(l.rateHeaders));
  console.log(' keys:', l.keys && l.keys.join(','));
  const m = l.meal;
  console.log(' title:', m.strMeal, '| measures:', Object.keys(m).filter(k => /^strMeasure/.test(k)).map(k => m[k]).filter(v => v && v.trim()).join(' | '));
}
console.log('burst parallel total', o.burstTotalMs + 'ms', o.burst.map(b => b.status + '/' + b.ms).join(' '));
console.log('burst sequential', o.sequentialBurst.map(b => b.status + '/' + b.ms).join(' '));
const ids = new Set();
let withR = 0;
for (const f of o.filters) if (f.count) { withR++; f.ids.forEach(i => ids.add(i)); }
console.log('names returning recipes', withR, 'of', o.filters.length, 'distinct meal ids', ids.size);

(async () => {
  for (const u of ['https://www.themealdb.com/api.php', 'https://www.themealdb.com/pricing.php', 'https://www.themealdb.com/terms_of_use.php']) {
    try {
      const r = await fetch(u);
      const t = await r.text();
      console.log('\n== PAGE', u, r.status, t.length + ' chars');
      const text = t.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, '\n').replace(/&nbsp;/g, ' ');
      const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
      const re = /test key|api key|educat|production|public|app store|supporter|patreon|premium|\$|per month|rate|limit|commercial|licen|terms|free|developer|v2|v1|release/i;
      lines.filter(l => re.test(l)).slice(0, 45).forEach(l => console.log('  ' + l.slice(0, 220)));
    } catch (e) {
      console.log('PAGE', u, 'ERR', String(e));
    }
  }
})();
