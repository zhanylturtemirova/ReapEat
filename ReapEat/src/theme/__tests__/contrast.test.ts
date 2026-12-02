/**
 * Guards the text colours used by the Fridge, tab bar, buttons and banners
 * against WCAG AA (4.5:1). Success text is deliberately not listed: no component
 * uses it yet and it still fails on the day background.
 */
import { dayTokens, nightTokens, ThemeTokens } from '../tokens';

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.substr(i, 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

type Key = keyof ThemeTokens;
const PAIRS: Array<[Key, Key]> = [
  ['primaryText', 'background'],
  ['primaryText', 'cardSurface'],
  ['primaryText', 'warningBackground'],
  ['headingText', 'background'],
  ['secondaryText', 'background'],
  ['secondaryText', 'cardSurface'],
  ['primaryActionText', 'primaryAction'],
  ['datePillNearText', 'datePillNearBackground'],
  ['datePillNormalText', 'datePillNormalBackground'],
  ['datePillUnknownText', 'datePillNormalBackground'],
  ['tabActive', 'tabActiveBackground'],
  ['tabInactive', 'tabBarBackground'],
  // Add Product form (task 34.1)
  ['inputText', 'inputBackground'],
  ['inputPlaceholder', 'inputBackground'],
  ['errorText', 'background'],
];

// Fridge header controls. The surface is about 90% opaque over the painting, so these ratios use
// the control colour itself (alpha ignored); the real blend over the art is not measured.
const CONTROL_ICON_PAIRS: Array<[Key, Key]> = [
  ['controlIcon', 'controlSurface'],
  ['controlIcon', 'controlSolid'],
];
const CONTROL_TEXT_PAIRS: Array<[Key, Key]> = [
  ['controlIcon', 'controlSurface'], // the "Allergens" label and the + sign
];

describe('contrast helper', () => {
  it('matches known ratios', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(ratio('#777777', '#777777')).toBeCloseTo(1, 5);
  });
});

describe.each([
  ['day', dayTokens],
  ['night', nightTokens],
])('%s theme text contrast', (_name, tokens) => {
  it.each([...PAIRS, ...CONTROL_TEXT_PAIRS])(
    '%s on %s is at least 4.5:1',
    (fg, bg) => {
      expect(
        ratio(tokens[fg] as string, tokens[bg] as string),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(CONTROL_ICON_PAIRS)(
    'icon %s on %s is at least 3:1 (non-text)',
    (fg, bg) => {
      expect(
        ratio(tokens[fg] as string, tokens[bg] as string),
      ).toBeGreaterThanOrEqual(3);
    },
  );

  it('control solid and surface are the same colour apart from alpha', () => {
    expect(tokens.controlSurface.slice(0, 7)).toBe(tokens.controlSolid);
  });
});
