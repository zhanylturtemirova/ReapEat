#!/usr/bin/env node
// Reads ReapEat/src/theme/tokens.ts and prints WCAG contrast ratios for the
// token pairs that carry text. Exit code 1 when a text pair is below 4.5:1.
// Usage (from anywhere): node .kiro/skills/reap-eat-design/scripts/contrast.js
const fs = require('fs');
const path = require('path');

const file = path.resolve(__dirname, '../../../../ReapEat/src/theme/tokens.ts');
const src = fs.readFileSync(file, 'utf8');

function grab(name) {
  const m = src.match(new RegExp('export const ' + name + '[^{]*\\{([\\s\\S]*?)\\n\\};'));
  if (!m) throw new Error('Cannot find ' + name + ' in ' + file);
  const out = {};
  m[1].replace(/(\w+):\s*'(#[0-9A-Fa-f]{6})'/g, (_, k, v) => { out[k] = v; });
  return out;
}
const lum = h => {
  const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const pairs = [
  ['primaryText', 'background'], ['primaryText', 'cardSurface'],
  ['secondaryText', 'background'], ['secondaryText', 'cardSurface'],
  ['primaryActionText', 'primaryAction'],
  ['datePillNearText', 'datePillNearBackground'],
  ['datePillNormalText', 'datePillNormalBackground'],
  ['datePillUnknownText', 'datePillNormalBackground'],
  ['tabActive', 'tabActiveBackground'], ['tabInactive', 'tabBarBackground'],
  ['primaryText', 'warningBackground'],
  ['warningText', 'warningBackground'],
  ['inputText', 'inputBackground'], ['inputPlaceholder', 'inputBackground'],
  ['errorText', 'background'], ['successText', 'background'],
];
let failed = 0;
for (const theme of ['dayTokens', 'nightTokens']) {
  const t = grab(theme);
  console.log('== ' + theme);
  for (const [f, b] of pairs) {
    if (!t[f] || !t[b]) continue;
    const r = ratio(t[f], t[b]);
    const ok = r >= 4.5;
    if (!ok) failed++;
    console.log((ok ? 'ok   ' : 'FAIL ') + r.toFixed(2).padStart(5) + '  ' + f + ' on ' + b + '  (' + t[f] + ' / ' + t[b] + ')');
  }
}
console.log(failed ? failed + ' text pair(s) below 4.5:1' : 'all text pairs pass 4.5:1');
process.exit(failed ? 1 : 0);
