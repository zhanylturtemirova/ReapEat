/**
 * Name and quantity extraction from recognised label lines (task 10.1, rules revised 2026-12-01
 * after the first physical-iPhone finding). Pure: no React, no native module. The rules were chosen
 * by reading the recorded Apple Vision lines of the author photos
 * (`__tests__/fixtures/ocr-recognition-lines.json`, language correction OFF; the `dev-` photos
 * were taken by the app camera on a physical iPhone 17 and recognised on the Mac).
 * They are heuristics for a SUGGESTION. The user edits the result, and nothing here is certain.
 *
 * NAME CANDIDATES. A line is a candidate when all of these hold (decorative dashes at both ends,
 * as in "- Lebkuchen -", are removed first):
 *  - confidence >= 0.5 (0.3 was garbage on every recorded photo),
 *  - 4 to 40 characters, at least 4 letters, letters are 70% of the text, no digit,
 *  - at most 3 words, and the last word is not a connector (und, mit, and, with ...),
 *  - none of the characters : % / = ; ( ) * (nutrition rows, sentences, ingredient text, footnote
 *    marks such as "Zuckerzusatz**"),
 *  - not ending in "." or ",", and no word from NOISE_WORDS (nutrition table, claims, badges),
 *  - the first letter is not lower case (recorded lower-case starts were ingredient prose and
 *    fragments; a store brand such as "clever" is the one exception and is a chip only).
 * TEXT SIZE is the smaller side of the box (so text turned by 90 degrees still counts by its
 * letter height). Candidates are de-duplicated (case and spacing ignored).
 *
 * JOINED TITLE BLOCK. A title often stands on 2 to 4 lines ("Herzen" / "Sterne" / "Brezeln").
 * Starting from the largest unused qualifying line, lines are added above and below while
 *  - the box height is within 1.4x of the seed line (JOIN_SIZE_TOLERANCE),
 *  - the vertical gap to the neighbour is at most one line height (JOIN_GAP_FACTOR); boxes of
 *    slightly tilted lines may overlap by up to half a line height (JOIN_MAX_OVERLAP),
 *  - no other recognised line, of any kind, sits between the two (so a title and a subtitle
 *    with an ingredient sentence between them are not joined),
 *  - the left edges are within 0.05 or the centres are within 0.05 (JOIN_ALIGN_TOLERANCE).
 * Brand-only lines, lines with an unreliable box (below) and lines with no box never join. A
 * block needs at least 2 lines and at most 40 characters. The block is offered as ONE extra chip
 * (the first one); the single lines stay chips. Its size is the size of its largest line.
 *
 * UNRELIABLE BOX ("distorted"). The box of slanted, script or turned text is much taller than the
 * letters, so its size says nothing. Test (needs no image size, the page aspect cancels): the ratio
 * width / (height x number of characters) of a line is compared with the median of that ratio over
 * all lines of the photo with at least 4 characters and confidence >= 0.5 (at least 3 such lines
 * are needed, otherwise nothing is judged). A line below 0.5 x the median is distorted. A
 * distorted line is never suggested, but it still counts as a competitor when dominance is checked.
 *
 * SUGGESTED NAME (prefill). Only when ONE unit clearly dominates. The units are the joined blocks
 * and the single lines that are in no block. The leading unit is the largest one that is not
 * brand-only and not distorted. It is suggested only if all of these hold:
 *  - its size is at least MIN_PREFILL_SIZE (a lone small word is never a name),
 *  - its size is at least NAME_DOMINANCE_RATIO (1.2) x the size of EVERY other qualifying unit,
 *    distorted ones included (a bigger or similar line next to it means "not clear"). Brand-only
 *    lines do not compete: they are never suggested, so a big store brand does not hide a name.
 *    Why 1.2 and not 1.3: on the recorded photos the correct tomato-front name is 1.23x its
 *    subtitle line; 1.3 would drop that prefill and 1.2 keeps it. The margin is thin and rests
 *    on 18 photos; it is a calibration, not a proof,
 *  - the photo shows no nutrition table (two or more distinct words from NUTRITION_WORDS: a
 *    back-of-pack photo),
 *  - it has a box (without sizes nothing can dominate).
 * Otherwise there is no suggestion and the candidates stay as chips.
 * Chip order: the joined block first, then up to 4 single lines: lines made only of a store-brand
 * word (BRAND_WORDS) last; otherwise larger text first, in steps of 10% so near-equal sizes are
 * ties; ties go to the higher confidence, then to the line nearer the top, then to the
 * recognition order. Lines without a box have no size and keep their recognition order.
 * NOISE_WORDS and BRAND_WORDS are lists taken from the recorded photos. They are not exhaustive
 * and other packaging will need more entries.
 *
 * QUANTITIES. A line counts only when, after removing quantity expressions ("250 g", "9,9g",
 * "0,33 l"; units kg g ml cl dl l), a net-weight prefix ("NET WT", "NET WEIGHT", "Inhalt",
 * "Nettofüllmenge", "Füllmenge", "Gewicht", optional "." or ":") and a secondary imperial amount in
 * parentheses ("(1 LB 1.66 OZ)"), nothing is left except "e", "℮", "/" and spaces. So
 * "e 250 g", "330 ml", "350 g e/330 ml" and "NET WT 500g (1 LB 1.66 OZ)" count, while
 * "100 g enthalten durchschnittlich:" does not. Barcodes, nutrition numbers in kJ, times
 * ("14:30") and "800W" have no such unit. If the photo contains a nutrition table (Energie, kJ,
 * kcal, Kohlenhydrate, davon, ...), the "25 g" and "16 g" rows are per-100-g nutrition values, so
 * only lines with the e-mark or a net-weight prefix are accepted there. Distinct quantities are
 * all returned as candidates; two different metric quantities leave the quantity unset.
 */

export interface LabelLine {
  text: string;
  confidence: number;
  /** Normalised 0..1, origin top-left, like the native module. */
  box?: { x: number; y: number; width: number; height: number };
}

export interface NameCandidateLine {
  text: string;
  confidence: number;
}

export interface NameExtraction {
  /** Chips: the joined block first (if any), then up to MAX_NAME_CANDIDATES single lines. */
  candidates: NameCandidateLine[];
  /** The prefill, or null when no unit clearly dominates. Always one of `candidates`. */
  suggestion: NameCandidateLine | null;
}

export interface QuantityCandidateLine {
  quantity: number;
  unit: string;
  rawText: string;
  confidence: number;
}

/** Single-line chips. A joined block is one more chip on top of these. */
export const MAX_NAME_CANDIDATES = 4;
export const MIN_NAME_LINE_CONFIDENCE = 0.5;
/** Prefill only if the leading unit is at least this many times larger than every other line. */
export const NAME_DOMINANCE_RATIO = 1.2;
/** Prefill only if the leading unit's size (smaller box side, normalised) is at least this. */
export const MIN_PREFILL_SIZE = 0.02;
export const JOIN_SIZE_TOLERANCE = 1.4;
export const JOIN_GAP_FACTOR = 1.0;
export const JOIN_ALIGN_TOLERANCE = 0.05;
/** Boxes of slightly tilted lines overlap; up to this share of a line height is accepted. */
export const JOIN_MAX_OVERLAP = 0.5;
export const MAX_JOIN_LINES = 4;
export const MAX_JOINED_LENGTH = 40;
/** A line whose shape ratio is below this share of the photo median has an unreliable box. */
export const DISTORTED_SHAPE_RATIO = 0.5;
export const MIN_SHAPE_REFERENCE_LINES = 3;

/** Words that mark a line as nutrition, claim, badge or instruction text. Folded lower case. */
export const NOISE_WORDS: readonly string[] = [
  'energie',
  'fett',
  'eiweiss',
  'salz',
  'zucker',
  'kohlenhydrate',
  'davon',
  'kj',
  'kcal',
  'enthalten',
  'durchschnittlich',
  'referenzmenge',
  'zutaten',
  'ingredients',
  'nahrwert',
  'nutrition',
  'serviervorschlag',
  'symbolfoto',
  'ohne',
  'technik',
  'geprufte',
  'qualitat',
  'diskont',
  'preis',
  'deckel',
  'tonne',
  'tierhaltung',
  'siehe',
  'verzehren',
  'mindestens',
  'haltbar',
  'hergestellt',
  'ballaststoffe',
  'spuren',
];

/** Store brands seen on the recorded photos. A line made only of these is ranked last. */
export const BRAND_WORDS: readonly string[] = [
  'clever',
  'deluxe',
  'lidl',
  'billa',
  'spar',
  'hofer',
  'aldi',
  'budget',
];

const CONNECTOR_WORDS = [
  'und',
  'mit',
  'and',
  'with',
  'von',
  'of',
  'in',
  'fur',
  'für',
  'an',
  'im',
  'zu',
  'the',
];

const FOLD: Record<string, string> = {
  ä: 'a',
  ö: 'o',
  ü: 'u',
  ß: 'ss',
};

function fold(text: string): string {
  return text.toLowerCase().replace(/[äöüß]/g, ch => FOLD[ch] ?? ch);
}

function words(text: string): string[] {
  return fold(text)
    .split(/[^a-z]+/)
    .filter(w => w.length > 0);
}

function startsLowerCase(text: string): boolean {
  const first = text.charAt(0);
  return first !== first.toUpperCase() && first === first.toLowerCase();
}

/** Trim and remove decorative dashes or bullets at both ends ("- Lebkuchen -"). */
function cleanText(text: string): string {
  return text.replace(/^[\s\-–—_•·]+|[\s\-–—_•·]+$/g, '');
}

function isNameLike(line: LabelLine): boolean {
  const text = cleanText(line.text);
  if (line.confidence < MIN_NAME_LINE_CONFIDENCE) {
    return false;
  }
  if (text.length < 4 || text.length > 40) {
    return false;
  }
  if (/\d/.test(text) || /[:%/=;()*]/.test(text) || /[.,]$/.test(text)) {
    return false;
  }
  const letters = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  if (letters < 4 || letters / text.length < 0.7) {
    return false;
  }
  const parts = text.split(/\s+/);
  if (parts.length > 3) {
    return false;
  }
  if (CONNECTOR_WORDS.includes(fold(parts[parts.length - 1]))) {
    return false;
  }
  if (words(text).some(w => NOISE_WORDS.includes(w))) {
    return false;
  }
  return !startsLowerCase(text) || isBrandOnly(text);
}

function isBrandOnly(text: string): boolean {
  const w = words(text);
  return w.length > 0 && w.every(x => BRAND_WORDS.includes(x));
}

function textSize(line: LabelLine): number {
  const b = line.box;
  return b ? Math.min(b.width, b.height) : 0;
}

/** Sizes within about 10% share a bucket. No box: lowest bucket. */
function sizeBucket(size: number): number {
  return size > 0 ? Math.round(Math.log(size) / Math.log(1.1)) : -1000;
}

/** width / (height x characters). Same page aspect for every line of a photo, so ratios compare. */
function shapeRatio(line: LabelLine): number | null {
  const b = line.box;
  const chars = cleanText(line.text).length;
  if (!b || b.height <= 0 || chars < 4) {
    return null;
  }
  return b.width / (b.height * chars);
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** The set of line indexes whose box is unreliable (slanted, script or turned text). */
function distortedIndexes(lines: LabelLine[]): Set<number> {
  const reference: number[] = [];
  lines.forEach(l => {
    const r = l.confidence >= MIN_NAME_LINE_CONFIDENCE ? shapeRatio(l) : null;
    if (r !== null) {
      reference.push(r);
    }
  });
  const out = new Set<number>();
  if (reference.length < MIN_SHAPE_REFERENCE_LINES) {
    return out;
  }
  const limit = median(reference) * DISTORTED_SHAPE_RATIO;
  lines.forEach((l, i) => {
    const r = shapeRatio(l);
    if (r !== null && r < limit) {
      out.add(i);
    }
  });
  return out;
}

interface Item {
  index: number;
  line: LabelLine;
  text: string;
  size: number;
  brandOnly: boolean;
  distorted: boolean;
}

interface Unit {
  text: string;
  confidence: number;
  size: number;
  members: number[];
  brandOnly: boolean;
  distorted: boolean;
}

function boxOf(item: Item): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  return item.line.box as {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

function aligned(a: Item, b: Item): boolean {
  const ba = boxOf(a);
  const bb = boxOf(b);
  return (
    Math.abs(ba.x - bb.x) <= JOIN_ALIGN_TOLERANCE ||
    Math.abs(ba.x + ba.width / 2 - (bb.x + bb.width / 2)) <=
      JOIN_ALIGN_TOLERANCE
  );
}

function sameSize(seed: Item, other: Item): boolean {
  const a = boxOf(seed).height;
  const b = boxOf(other).height;
  return Math.max(a, b) / Math.min(a, b) <= JOIN_SIZE_TOLERANCE;
}

/** True when another recognised line (any kind, even noise) sits between the two and overlaps them horizontally. */
function separatedByOtherLine(lines: LabelLine[], a: Item, b: Item): boolean {
  const ba = boxOf(a);
  const bb = boxOf(b);
  const top = Math.min(ba.y + ba.height / 2, bb.y + bb.height / 2);
  const bottom = Math.max(ba.y + ba.height / 2, bb.y + bb.height / 2);
  const left = Math.min(ba.x, bb.x);
  const right = Math.max(ba.x + ba.width, bb.x + bb.width);
  return lines.some((o, i) => {
    if (i === a.index || i === b.index || !o.box) {
      return false;
    }
    const cy = o.box.y + o.box.height / 2;
    return (
      cy > top && cy < bottom && o.box.x < right && o.box.x + o.box.width > left
    );
  });
}

/** Groups of 2 to 4 consecutive title lines, see the header. */
function joinBlocks(items: Item[], lines: LabelLine[]): Item[][] {
  const eligible = items.filter(
    i => i.line.box && !i.brandOnly && !i.distorted && boxOf(i).height > 0,
  );
  const used = new Set<number>();
  const blocks: Item[][] = [];
  const seeds = [...eligible].sort(
    (a, b) => boxOf(b).height - boxOf(a).height || a.index - b.index,
  );
  for (const seed of seeds) {
    if (used.has(seed.index)) {
      continue;
    }
    const group: Item[] = [seed];
    const extend = (down: boolean) => {
      while (group.length < MAX_JOIN_LINES) {
        const edge = down ? group[group.length - 1] : group[0];
        const eb = boxOf(edge);
        let best: Item | null = null;
        let bestGap = Infinity;
        for (const n of eligible) {
          if (used.has(n.index) || group.includes(n)) {
            continue;
          }
          const nb = boxOf(n);
          const gap = down
            ? nb.y - (eb.y + eb.height)
            : eb.y - (nb.y + nb.height);
          if (
            gap < -JOIN_MAX_OVERLAP * eb.height ||
            gap > JOIN_GAP_FACTOR * boxOf(seed).height ||
            !sameSize(seed, n) ||
            !aligned(edge, n) ||
            separatedByOtherLine(lines, edge, n)
          ) {
            continue;
          }
          if (gap < bestGap) {
            best = n;
            bestGap = gap;
          }
        }
        if (!best) {
          return;
        }
        if (down) {
          group.push(best);
        } else {
          group.unshift(best);
        }
      }
    };
    extend(true);
    extend(false);
    if (group.length < 2) {
      continue;
    }
    const joined = group.map(g => g.text).join(' ');
    if (joined.length > MAX_JOINED_LENGTH) {
      continue;
    }
    group.forEach(g => used.add(g.index));
    blocks.push(group);
  }
  return blocks;
}

/** Words of a nutrition table. Two distinct ones in a photo make it a back-of-pack photo. */
export const NUTRITION_WORDS: readonly string[] = [
  'energie',
  'fett',
  'eiweiss',
  'salz',
  'kohlenhydrate',
  'zucker',
  'ballaststoffe',
  'kj',
  'kcal',
];

function hasNutritionPanel(lines: LabelLine[]): boolean {
  const seen = new Set<string>();
  for (const line of lines) {
    for (const w of words(line.text)) {
      if (NUTRITION_WORDS.includes(w)) {
        seen.add(w);
      }
    }
  }
  return seen.size >= 2;
}

function dedupeKey(text: string): string {
  return fold(text)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Chips and the prefill for the name field. See the header for every rule. */
export function extractNames(lines: LabelLine[]): NameExtraction {
  const distorted = distortedIndexes(lines);
  const items: Item[] = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => isNameLike(line))
    .map(({ line, index }) => {
      const text = cleanText(line.text);
      return {
        index,
        line,
        text,
        size: textSize(line),
        brandOnly: isBrandOnly(text),
        distorted: distorted.has(index),
      };
    });

  // Single-line chips, ranked.
  const singles = [...items]
    .sort((a, b) => {
      const brand = Number(a.brandOnly) - Number(b.brandOnly);
      if (brand !== 0) {
        return brand;
      }
      const size = sizeBucket(b.size) - sizeBucket(a.size);
      if (size !== 0) {
        return size;
      }
      const conf = b.line.confidence - a.line.confidence;
      if (conf !== 0) {
        return conf;
      }
      const ay = a.line.box?.y ?? 0;
      const by = b.line.box?.y ?? 0;
      return ay - by || a.index - b.index;
    })
    .map(i => ({
      text: i.text,
      confidence: i.line.confidence,
    }));

  const blocks = joinBlocks(items, lines);
  const units: Unit[] = blocks.map(group => ({
    text: group.map(g => g.text).join(' '),
    confidence: Math.min(...group.map(g => g.line.confidence)),
    size: Math.max(...group.map(g => g.size)),
    members: group.map(g => g.index),
    brandOnly: false,
    distorted: false,
  }));
  const inBlock = new Set(units.flatMap(u => u.members));
  for (const i of items) {
    if (!inBlock.has(i.index)) {
      units.push({
        text: i.text,
        confidence: i.line.confidence,
        size: i.size,
        members: [i.index],
        brandOnly: i.brandOnly,
        distorted: i.distorted,
      });
    }
  }

  // Chips: the largest joined block first, then the singles (de-duplicated, capped).
  const seen = new Set<string>();
  const candidates: NameCandidateLine[] = [];
  const blockUnits = units
    .filter(u => u.members.length > 1)
    .sort((a, b) => b.size - a.size);
  if (blockUnits.length > 0) {
    candidates.push({
      text: blockUnits[0].text,
      confidence: blockUnits[0].confidence,
    });
    seen.add(dedupeKey(blockUnits[0].text));
  }
  let singleCount = 0;
  for (const s of singles) {
    const key = dedupeKey(s.text);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    candidates.push(s);
    singleCount += 1;
    if (singleCount >= MAX_NAME_CANDIDATES) {
      break;
    }
  }

  // Prefill: one clearly dominant unit, otherwise nothing.
  let suggestion: NameCandidateLine | null = null;
  if (!hasNutritionPanel(lines)) {
    const leader = units
      .filter(u => !u.brandOnly && !u.distorted && u.size > 0)
      .sort((a, b) => b.size - a.size)[0];
    if (leader && leader.size >= MIN_PREFILL_SIZE) {
      // Brand-only lines are never suggested, so they do not compete. Distorted lines do.
      const others = units.filter(u => u !== leader && !u.brandOnly);
      const clear = others.every(
        o => leader.size >= NAME_DOMINANCE_RATIO * o.size,
      );
      const listed = candidates.find(
        c => dedupeKey(c.text) === dedupeKey(leader.text),
      );
      if (clear && listed) {
        suggestion = listed;
      }
    }
  }
  return { candidates, suggestion };
}

const QUANTITY_EXPRESSION = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|dl|l)(?![a-z])/gi;
/** Prefixes that introduce a net quantity. Accents are matched in both spellings. */
const NET_WEIGHT_PREFIX =
  /^\s*(?:net\s*wt|net\s*weight|inhalt|nettof(?:u|ü)llmenge|f(?:u|ü)llmenge|gewicht)\b\s*[.:]?\s*/i;
/** A secondary imperial amount in parentheses, for example "(1 LB 1.66 OZ)". */
const IMPERIAL_PARENTHESES =
  /\([^()]*\b(?:lbs?|oz|fl\.?\s*oz|pints?|gal)\b[^()]*\)/gi;
const NUTRITION_CONTEXT =
  /(?:^|[^a-z])(energie|kj|kcal|kohlenhydrate|nahrwert|nutrition|referenzmenge|davon)(?![a-z])/;
const MAX_QUANTITY = 10000;

function hasNutritionTable(lines: LabelLine[]): boolean {
  return lines.some(l => NUTRITION_CONTEXT.test(fold(l.text)));
}

export function extractQuantityCandidates(
  lines: LabelLine[],
): QuantityCandidateLine[] {
  const nutrition = hasNutritionTable(lines);
  const found: QuantityCandidateLine[] = [];
  for (const line of lines) {
    const text = line.text.trim();
    const hasPrefix = NET_WEIGHT_PREFIX.test(text);
    const body = text
      .replace(NET_WEIGHT_PREFIX, '')
      .replace(IMPERIAL_PARENTHESES, ' ');
    const expressions = Array.from(body.matchAll(QUANTITY_EXPRESSION));
    if (expressions.length === 0) {
      continue;
    }
    const rest = body.replace(QUANTITY_EXPRESSION, '');
    if (!/^[\s/e\u212e]*$/i.test(rest)) {
      continue;
    }
    if (nutrition && !hasPrefix && !/[e\u212e]/i.test(rest)) {
      continue;
    }
    for (const m of expressions) {
      const quantity = Number(m[1].replace(',', '.'));
      if (!(quantity > 0) || quantity > MAX_QUANTITY) {
        continue;
      }
      found.push({
        quantity,
        unit: m[2].toLowerCase(),
        rawText: text,
        confidence: line.confidence,
      });
    }
  }
  return found;
}

/** Same quantity and unit twice (label and date photo, or "330 ml" twice) is one candidate. */
export function mergeQuantityCandidates(
  all: QuantityCandidateLine[],
): QuantityCandidateLine[] {
  const merged: QuantityCandidateLine[] = [];
  for (const c of all) {
    const twin = merged.find(
      m => m.quantity === c.quantity && m.unit === c.unit,
    );
    if (!twin) {
      merged.push({ ...c });
    } else if (c.confidence > twin.confidence) {
      twin.confidence = c.confidence;
      twin.rawText = c.rawText;
    }
  }
  return merged;
}
