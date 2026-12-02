/**
 * Name and quantity rules of the label extractor (revised 2026-12-01 after the first physical
 * iPhone finding: the cookie box prefilled the name "Vollmilch").
 *
 * Evidence: Jest. The `dev-*` photos in `fixtures/ocr-recognition-lines.json` are the text,
 * confidence and boxes that Apple Vision on the Mac returned for camera originals taken BY THE APP
 * on a physical iPhone 17 (photos taken by the app camera on a physical iPhone 17, recognised
 * later by Apple Vision on the Mac (macOS); NOT recognition on the phone, NOT live camera, NOT
 * speed on the phone). The lines are recorded, never edited. Tests marked "derived" delete or
 * change one line of a recorded photo to show what a rule does, and say so.
 */
import fixture from './fixtures/ocr-recognition-lines.json';
import {
  LabelLine,
  extractNames,
  extractQuantityCandidates,
  mergeQuantityCandidates,
} from '../labelExtractor';
import { buildRecognizedDraft } from '../recognizedDraft';

const NOW = new Date(2026, 11, 1, 12, 0, 0);

type Photo = { id: string; lines: LabelLine[] };
const photos = fixture.photos as Photo[];

function linesOf(id: string): LabelLine[] {
  const p = photos.find(x => x.id === id);
  if (!p) {
    throw new Error(`no recorded photo ${id}`);
  }
  return p.lines;
}

function draftOf(id: string) {
  return buildRecognizedDraft({
    labelPhotoUri: id,
    labelLines: linesOf(id),
    dateLines: null,
    now: NOW,
  });
}

/** A boxed line for injected cases. y and height are normalised. */
function line(
  text: string,
  y: number,
  height: number,
  opts: { x?: number; width?: number; confidence?: number } = {},
): LabelLine {
  return {
    text,
    confidence: opts.confidence ?? 1,
    box: {
      x: opts.x ?? 0.2,
      y,
      width: opts.width ?? 0.04 * text.length,
      height,
    },
  };
}

describe('device photos (camera originals from the app, recognised on the Mac): fixtures', () => {
  it('has the 7 device photos with boxes on every line', () => {
    const dev = photos.filter(p => p.id.startsWith('dev-'));
    expect(dev.map(p => p.id).sort()).toEqual([
      'dev-choc-date',
      'dev-cookie-box',
      'dev-milk-front',
      'dev-milk-top',
      'dev-orange-back',
      'dev-orange-front',
      'dev-orange-neck',
    ]);
    dev.forEach(p => p.lines.forEach(l => expect(l.box).toBeDefined()));
  });
});

describe('cookie box (dev-cookie-box): the field finding of 2026-12-01', () => {
  it('does NOT prefill "Vollmilch"; the name stays empty and the title is the first chip', () => {
    const d = draftOf('dev-cookie-box');
    expect(d.name).toBeNull();
    expect(d.nameConfidence).toBe(0);
    expect(d.nameCandidates.map(c => c.text)).toEqual([
      'Herzen Sterne Brezeln',
      'Vollmilch',
      'Brezeln',
      'Herzen',
      'Sterne',
    ]);
  });

  it('why: the Vollmilch box is 1.57x taller than Brezeln but its shape is far off the page median', () => {
    const lines = linesOf('dev-cookie-box');
    const v = lines.find(l => l.text === 'Vollmilch') as LabelLine;
    const b = lines.find(l => l.text === 'Brezeln') as LabelLine;
    const vb = v.box as NonNullable<LabelLine['box']>;
    const bb = b.box as NonNullable<LabelLine['box']>;
    expect(vb.height / bb.height).toBeGreaterThan(1.5); // the old rule's "larger text first"
    // width / (height x characters): 0.36 against 0.91 for Brezeln (median of the page about 1.0)
    expect(vb.width / (vb.height * 9)).toBeLessThan(0.4);
    expect(bb.width / (bb.height * 7)).toBeGreaterThan(0.85);
    expect(extractNames(lines).suggestion).toBeNull();
  });

  it('picks the net quantity 500 g and ignores the imperial amount in parentheses', () => {
    const d = draftOf('dev-cookie-box');
    expect([d.quantity, d.unit]).toEqual([500, 'g']);
    expect(d.quantityCandidates).toHaveLength(1);
    expect(d.quantityCandidates[0].rawText).toBe('NET WT 500g');
  });

  it('invents no date', () => {
    const d = draftOf('dev-cookie-box');
    expect(d.dateParse).toEqual({ status: 'none' });
    expect(d.expiryDate).toBeNull();
    expect(d.foundDate).toBeNull();
    expect(d.dateType).toBe('unknown');
  });

  it('derived: without the slanted Vollmilch line, the joined title dominates and is suggested', () => {
    const lines = linesOf('dev-cookie-box').filter(l => l.text !== 'Vollmilch');
    const r = extractNames(lines);
    expect(r.suggestion?.text).toBe('Herzen Sterne Brezeln');
    expect(r.suggestion?.confidence).toBe(1);
    expect(r.candidates[0].text).toBe('Herzen Sterne Brezeln');
  });

  it('the dash-framed tagline "- Lebkuchen -" and the smaller header lines do not join the title', () => {
    const joined = extractNames(linesOf('dev-cookie-box')).candidates[0].text;
    expect(joined).toBe('Herzen Sterne Brezeln');
  });
});

describe('milk photos from the app camera', () => {
  it('top with the stamp: name Vollmilch, the 13.12.26 stamp stays ambiguous, no date is set', () => {
    const d = draftOf('dev-milk-top');
    expect(d.name).toBe('Vollmilch');
    expect(d.dateParse.status).toBe('ambiguous');
    expect(d.expiryDate).toBeNull();
    expect(d.manufactureDate).toBeNull();
    expect(d.foundDate).toBeNull();
    expect(d.dateType).toBe('unknown');
    if (d.dateParse.status === 'ambiguous') {
      expect(d.dateParse.reasons).toEqual(['twoDigitYear']);
      expect(d.dateParse.dates[0].rawText).toBe('13.12.26');
    }
  });

  it('front: name Vollmilch, no quantity and no date (none is printed on this face)', () => {
    const d = draftOf('dev-milk-front');
    expect(d.name).toBe('Vollmilch');
    expect(d.quantity).toBeNull();
    expect(d.quantityCandidates).toEqual([]);
    expect(d.dateParse).toEqual({ status: 'none' });
  });
});

describe('orange juice and chocolate photos from the app camera', () => {
  it('front: the store brand BUDGET is a chip only, no name, nothing invented from "e11"', () => {
    const d = draftOf('dev-orange-front');
    expect(d.name).toBeNull();
    expect(d.nameCandidates.map(c => c.text)).toEqual(['BUDGET']);
    // Vision read "e 1 L" as "e11" (confidence 0.3): not a quantity.
    expect(d.quantity).toBeNull();
    expect(d.quantityCandidates).toEqual([]);
  });

  it('front: the footnote word "Zuckerzusatz**" is no longer a chip', () => {
    const texts = draftOf('dev-orange-front').nameCandidates.map(c => c.text);
    expect(texts).not.toContain('Zuckerzusatz**');
  });

  it('back: the rotated word "Symbolfoto" is not suggested; address and barcode give nothing', () => {
    const d = draftOf('dev-orange-back');
    expect(d.name).toBeNull();
    expect(d.nameCandidates).toEqual([]);
    expect(d.quantity).toBeNull();
    expect(d.foundDate).toBeNull();
  });

  it('bottle neck: the stamp 03.01.27 was split into 3 lines by Vision, so no date is read', () => {
    const d = draftOf('dev-orange-neck');
    expect(d.dateParse).toEqual({ status: 'none' });
    expect(d.expiryDate).toBeNull();
    expect(d.foundDate).toBeNull();
    expect(d.name).toBeNull();
  });

  it('chocolate date strip: 30/04/2027 is a found date without a type; the time 01:09:58 is not a date', () => {
    const d = draftOf('dev-choc-date');
    expect(d.foundDate?.rawText).toBe('30/04/2027');
    expect(d.foundDate?.kind).toBe('unknown');
    expect(d.expiryDate).toBeNull();
    expect(d.dateType).toBe('unknown');
    expect(d.name).toBeNull();
    expect(d.quantity).toBeNull();
  });
});

describe('earlier recorded photos keep their behaviour', () => {
  it.each([
    ['17.52.56', 'Vollmilch'],
    ['17.52.58', 'Vollmilch'],
    ['17.53.00', 'TOMATENSAUCE'],
  ])('photo %s still suggests %s', (id, name) => {
    expect(draftOf(id).name).toBe(name);
  });

  it('cheese lid 17.53.02: the two title lines are joined and suggested, brand "clever" stays a chip', () => {
    const d = draftOf('17.53.02');
    expect(d.name).toBe('SCHMELZKASE ECKERLMiX');
    expect(d.nameCandidates.map(c => c.text)).toEqual([
      'SCHMELZKASE ECKERLMiX',
      'SCHMELZKASE',
      'ECKERLMiX',
      'clever',
    ]);
  });

  it('tomato front 17.53.00: a line between the title and the subtitle blocks the join', () => {
    const texts = draftOf('17.53.00').nameCandidates.map(c => c.text);
    expect(texts).not.toContain('TOMATENSAUCE Parmigiano Reggiano');
  });

  it('a photo with no boxes at all gets no suggestion (nothing can be shown to dominate)', () => {
    expect(draftOf('IMG_3307').name).toBeNull();
    expect(draftOf('IMG_3307').nameCandidates.map(c => c.text)).toEqual([
      'Latte intero',
    ]);
  });
});

describe('name rules on injected boxed lines', () => {
  it('a lone word below the minimum size is never suggested', () => {
    const r = extractNames([line('Symbol', 0.5, 0.015)]);
    expect(r.suggestion).toBeNull();
    expect(r.candidates.map(c => c.text)).toEqual(['Symbol']);
  });

  it('a lone word of normal size is suggested', () => {
    expect(
      extractNames([line('Haferflocken', 0.4, 0.06)]).suggestion?.text,
    ).toBe('Haferflocken');
  });

  it('two similar lines that cannot be joined (far apart) do not dominate each other', () => {
    const r = extractNames([
      line('Haferflocken', 0.2, 0.06),
      line('Knusperriegel', 0.7, 0.06),
    ]);
    expect(r.suggestion).toBeNull();
    expect(r.candidates).toHaveLength(2);
  });

  it('1.2x or more over the next line is clear, less is not', () => {
    const clear = extractNames([
      line('Haferflocken', 0.2, 0.06),
      line('Knusperriegel', 0.7, 0.05),
    ]);
    expect(clear.suggestion?.text).toBe('Haferflocken');
    const close = extractNames([
      line('Haferflocken', 0.2, 0.059),
      line('Knusperriegel', 0.7, 0.05),
    ]);
    expect(close.suggestion).toBeNull();
  });

  it('a larger store-brand line does not block the name, and is never suggested itself', () => {
    const r = extractNames([
      line('clever', 0.1, 0.09),
      line('Haferflocken', 0.4, 0.06),
    ]);
    expect(r.suggestion?.text).toBe('Haferflocken');
    expect(r.candidates.map(c => c.text)).toEqual(['Haferflocken', 'clever']);
  });

  it('joins adjacent equal-height, centred lines into one chip, singles stay', () => {
    const r = extractNames([
      line('Herzen', 0.3, 0.04, { x: 0.3, width: 0.2 }),
      line('Sterne', 0.345, 0.04, { x: 0.3, width: 0.2 }),
    ]);
    expect(r.candidates.map(c => c.text)).toEqual([
      'Herzen Sterne',
      'Herzen',
      'Sterne',
    ]);
    expect(r.suggestion?.text).toBe('Herzen Sterne');
  });

  it('does not join lines with a large gap, a different height or a different alignment', () => {
    const gap = extractNames([
      line('Herzen', 0.2, 0.04, { x: 0.3, width: 0.2 }),
      line('Sterne', 0.4, 0.04, { x: 0.3, width: 0.2 }),
    ]);
    expect(gap.candidates.map(c => c.text)).not.toContain('Herzen Sterne');
    const size = extractNames([
      line('Herzen', 0.3, 0.08, { x: 0.3, width: 0.2 }),
      line('Sterne', 0.385, 0.04, { x: 0.3, width: 0.2 }),
    ]);
    expect(size.candidates.map(c => c.text)).not.toContain('Herzen Sterne');
    const align = extractNames([
      line('Herzen', 0.3, 0.04, { x: 0.1, width: 0.2 }),
      line('Sterne', 0.345, 0.04, { x: 0.6, width: 0.2 }),
    ]);
    expect(align.candidates.map(c => c.text)).not.toContain('Herzen Sterne');
  });

  it('de-duplicates chips (case and spacing ignored) and strips framing dashes', () => {
    const r = extractNames([
      line('Haferflocken', 0.1, 0.06),
      line('HAFERFLOCKEN', 0.5, 0.06),
      line('- Lebkuchen -', 0.8, 0.03),
    ]);
    expect(r.candidates.map(c => c.text)).toEqual([
      'Haferflocken',
      'Lebkuchen',
    ]);
  });

  it('a nutrition panel in the photo means no suggestion', () => {
    const r = extractNames([
      line('Haferflocken', 0.2, 0.06),
      line('Energie', 0.5, 0.02),
      line('Kohlenhydrate', 0.55, 0.02),
    ]);
    expect(r.suggestion).toBeNull();
  });
});

describe('quantity prefixes and secondary imperial amounts', () => {
  const q = (...texts: string[]) =>
    mergeQuantityCandidates(
      extractQuantityCandidates(texts.map(text => ({ text, confidence: 1 }))),
    ).map(c => `${c.quantity} ${c.unit}`);

  it.each([
    ['NET WT 500g', ['500 g']],
    ['NET WT 500g (1 LB 1.66 OZ)', ['500 g']],
    ['Net Wt. 250 g (8.8 oz)', ['250 g']],
    ['NET WEIGHT 1 kg', ['1 kg']],
    ['Inhalt: 330 ml', ['330 ml']],
    ['Inhalt 0,5 l', ['0.5 l']],
    ['Nettofüllmenge 200 g', ['200 g']],
    ['Nettofullmenge 200 g', ['200 g']],
    ['Füllmenge: 1 l', ['1 l']],
    ['Gewicht 150g', ['150 g']],
    ['e 250 g', ['250 g']],
    ['350 g e/330 ml', ['350 g', '330 ml']],
  ])('%s -> %j', (text, expected) => {
    expect(q(text)).toEqual(expected);
  });

  it.each([
    ['(1 LB 1.66 OZ)'],
    ['NET WT 12 OZ'],
    ['Inhalt'],
    ['Inhalt: 2 Stück'],
    ['Gewicht der Packung 5 g'],
    ['100 g enthalten durchschnittlich:'],
    ['9 004283 008402'],
    ['14:30'],
    ['800W'],
    ['1206 kJ/291 kcal'],
    ['NET WT 500g and more'],
  ])('%s is not a quantity', text => {
    expect(q(text)).toEqual([]);
  });

  it('two different metric quantities stay candidates and the draft quantity stays null', () => {
    const d = buildRecognizedDraft({
      labelPhotoUri: 'x',
      labelLines: [
        { text: 'NET WT 500g (1 LB 1.66 OZ)', confidence: 1 },
        { text: 'Inhalt 1 l', confidence: 1 },
      ],
      dateLines: null,
      now: NOW,
    });
    expect(d.quantity).toBeNull();
    expect(d.unit).toBeNull();
    expect(d.quantityCandidates.map(c => `${c.quantity} ${c.unit}`)).toEqual([
      '500 g',
      '1 l',
    ]);
  });

  it('with a nutrition table, a plain "25 g" row is still rejected but a net-weight line is kept', () => {
    expect(
      q('Energie 1206 kJ', 'Kohlenhydrate', '25 g', 'NET WT 500g', '16 g'),
    ).toEqual(['500 g']);
  });
});
