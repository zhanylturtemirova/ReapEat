/**
 * Records REAL TheMealDB responses as Jest fixtures. Run from ReapEat/:
 *   node scripts/recordThemealdbFixtures.js
 * Not part of the app bundle. Needs network access. Overwrites the fixture files.
 */
const fs = require('fs');
const path = require('path');

const BASE = 'https://www.themealdb.com/api/json/v1/1';
const OUT = path.join(
  __dirname,
  '..',
  'src',
  'integrations',
  'recipes',
  '__tests__',
  'fixtures',
);

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const save = (name, json) =>
    fs.writeFileSync(
      path.join(OUT, name),
      JSON.stringify(json, null, 2) + '\n',
    );

  const spinach = await get(`${BASE}/filter.php?i=spinach`);
  const chicken = await get(`${BASE}/filter.php?i=chicken_breast`);
  const none = await get(`${BASE}/filter.php?i=zzzznotfood`);
  save('filter-spinach.json', spinach);
  save('filter-chicken_breast.json', chicken);
  save('filter-none.json', none);
  console.log(
    'spinach',
    (spinach.meals || []).length,
    'chicken_breast',
    (chicken.meals || []).length,
    'none',
    none.meals,
  );

  // 52849 = Spinach & Ricotta Cannelloni (already in themealdb-result.md).
  const ids = ['52849'];
  const spinachIds = (spinach.meals || []).map(m => m.idMeal);
  const chickenIds = (chicken.meals || []).map(m => m.idMeal);
  const both = spinachIds.find(id => chickenIds.includes(id));
  if (both) {
    ids.push(both);
  }
  for (const id of [chickenIds[0], spinachIds[1]]) {
    if (id && !ids.includes(id)) {
      ids.push(id);
    }
  }
  for (const id of ids.slice(0, 3)) {
    const detail = await get(`${BASE}/lookup.php?i=${id}`);
    save(`lookup-${id}.json`, detail);
    const m = detail.meals[0];
    console.log(
      'lookup',
      id,
      m.strMeal,
      '| strSource:',
      JSON.stringify(m.strSource),
    );
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
