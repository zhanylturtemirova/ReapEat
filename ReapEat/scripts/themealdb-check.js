// Live check of TheMealDB free key "1". Node built-in fetch, no dependencies.
// Usage: node themealdb-check.js  (prints JSON to stdout)
const BASE = 'https://www.themealdb.com/api/json/v1/1';
const RATE_RE = /rate|limit|retry|quota|throttle|remaining/i;

async function call(path) {
  const url = `${BASE}/${path}`;
  const t0 = Date.now();
  try {
    const res = await fetch(url);
    const text = await res.text();
    const ms = Date.now() - t0;
    const headers = {};
    res.headers.forEach((v, k) => {
      if (RATE_RE.test(k)) headers[k] = v;
    });
    let json = null;
    try {
      json = JSON.parse(text);
    } catch (e) {}
    return {
      path,
      status: res.status,
      ms,
      bytes: text.length,
      rateHeaders: headers,
      json,
      allHeaderNames: [...res.headers.keys()],
    };
  } catch (e) {
    return {
      path,
      status: 'ERR',
      ms: Date.now() - t0,
      error: String(e),
      json: null,
    };
  }
}

(async () => {
  const out = {
    date: new Date().toISOString(),
    filters: [],
    lookups: [],
    burst: [],
  };
  const names = [
    'spinach',
    'tomato',
    'egg',
    'milk',
    'chicken_breast',
    'chicken%20breast',
    'olive_oil',
    'rice',
    'zzzznotfood',
  ];
  for (const n of names) {
    const r = await call(`filter.php?i=${n}`);
    const meals = r.json && r.json.meals;
    out.filters.push({
      name: n,
      status: r.status,
      ms: r.ms,
      count: Array.isArray(meals) ? meals.length : null,
      ids: Array.isArray(meals) ? meals.map(m => m.idMeal) : [],
      rateHeaders: r.rateHeaders,
      headerNames: r.allHeaderNames,
    });
  }
  for (const id of ['52849', '52772']) {
    const r = await call(`lookup.php?i=${id}`);
    const m = r.json && r.json.meals && r.json.meals[0];
    out.lookups.push({
      id,
      status: r.status,
      ms: r.ms,
      rateHeaders: r.rateHeaders,
      keys: m ? Object.keys(m) : null,
      meal: m,
    });
  }
  const t0 = Date.now();
  const burst = await Promise.all(
    Array.from({ length: 10 }, () => call('filter.php?i=spinach')),
  );
  out.burstTotalMs = Date.now() - t0;
  out.burst = burst.map(r => ({
    status: r.status,
    ms: r.ms,
    rateHeaders: r.rateHeaders,
  }));
  // sequential quick row too
  const seq = [];
  for (let i = 0; i < 10; i++) {
    const r = await call('filter.php?i=tomato');
    seq.push({ status: r.status, ms: r.ms, rateHeaders: r.rateHeaders });
  }
  out.sequentialBurst = seq;
  console.log(JSON.stringify(out, null, 1));
})();
