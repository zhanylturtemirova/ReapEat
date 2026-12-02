/**
 * Design tokens for Day (light) and Night (dark) themes.
 * Requirements: R14.1, R14.2
 * Source: design.md § Design Tokens
 */

export interface ThemeTokens {
  // Backgrounds
  background: string;
  cardSurface: string;

  // Actions
  primaryAction: string;
  primaryActionText: string;

  // Text
  primaryText: string;
  secondaryText: string;
  headingText: string;

  // Date pills
  datePillNearBackground: string;
  datePillNearText: string;
  datePillNormalBackground: string;
  datePillNormalText: string;
  datePillUnknownText: string;

  // Tab bar
  tabActive: string;
  tabInactive: string;
  tabBarBackground: string;
  tabActiveBackground: string; // filled pill behind the active tab label

  // Cards / lists
  cardBorder: string;
  cardShadow: string;

  // States
  warningBackground: string;
  warningText: string;
  errorText: string;
  successText: string;

  // Input fields
  inputBackground: string;
  inputBorder: string;
  inputBorderFocus: string;
  inputText: string;
  inputPlaceholder: string;

  // Separator
  separator: string;

  // Illustration overlay
  illustrationOverlayGradient: string; // bottom fade over kitchen illustration

  // Round controls laid over the kitchen illustration (Fridge header cluster).
  // controlSurface is #RRGGBBAA (about 90% opaque): the painting shows faintly through.
  // controlSolid is the same colour fully opaque: the inner disc of the theme toggle, and the
  // "bite" of the crescent moon. controlIcon draws the icons and the label text.
  controlSurface: string;
  controlSolid: string;
  controlBorder: string;
  controlIcon: string;

  // Placeholder kitchen scene (same room in both themes; production art comes later)
  scene: SceneTokens;
}

export interface SceneTokens {
  wall: string;
  windowFrame: string;
  sky: string;
  celestial: string; // sun by day, crescent moon at night
  star: string;
  starOpacity: number;
  shelf: string;
  jarA: string;
  jarB: string;
  fridge: string;
  fridgeShade: string;
  fridgeHandle: string;
  counter: string;
  counterTile: string;
  lamp: string;
  lampGlow: string;
  lampGlowOpacity: number;
}

/** Ghost colours stay the same in both themes: one identity. */
export interface GhostPalette {
  body: string;
  shade: string;
  cheek: string;
  eye: string;
  hood: string;
  stitch: string;
  sprig: string;
  scytheHandle: string;
  scytheBlade: string;
  spark: string;
}

export const ghostPalette: GhostPalette = {
  body: '#F6F3EC',
  shade: '#D5E1EE',
  cheek: '#F2A9A0',
  eye: '#3A2E33',
  hood: '#3E2D44',
  stitch: '#E8B07A',
  sprig: '#6E9A5B',
  scytheHandle: '#8A6A45',
  scytheBlade: '#D8D2C4',
  spark: '#E87722',
};

export const dayTokens: ThemeTokens = {
  background: '#FBD9B1',
  cardSurface: '#FCE0BD',

  primaryAction: '#BC4F27',
  primaryActionText: '#FFF4EA',

  primaryText: '#4A2E18',
  secondaryText: '#7A5230',
  headingText: '#4A2E18',

  datePillNearBackground: '#F7B38F',
  datePillNearText: '#5A2E12',
  datePillNormalBackground: '#EFCF9F',
  datePillNormalText: '#6B4A28',
  datePillUnknownText: '#6B4A28',

  tabActive: '#5A2E12',
  tabInactive: '#7A5230',
  tabBarBackground: '#FADEBB',
  tabActiveBackground: '#F3C089',

  cardBorder: '#E7C79A',
  cardShadow: 'rgba(46,26,14,0.08)',

  warningBackground: '#FFF3CD',
  warningText: '#7A5C42',
  errorText: '#A32A1D',
  successText: '#2E7D32',

  inputBackground: '#FDFAF3',
  inputBorder: '#D4C4A8',
  inputBorderFocus: '#BC4F27',
  inputText: '#2E1A0E',
  inputPlaceholder: '#7A5C3A',

  separator: '#E7C79A',
  illustrationOverlayGradient: 'rgba(245,237,214,0)',

  controlSurface: '#FFF4E0E6',
  controlSolid: '#FFF4E0',
  controlBorder: '#8A5A2E',
  controlIcon: '#4A2E18',

  scene: {
    wall: '#E8C58E',
    windowFrame: '#8A5A2E',
    sky: '#BFDCEB',
    celestial: '#FFE9A8',
    star: '#FFF1C2',
    starOpacity: 0,
    shelf: '#A9733F',
    jarA: '#D9A66B',
    jarB: '#C98A4E',
    fridge: '#F1DDB0',
    fridgeShade: '#E2C98F',
    fridgeHandle: '#9A8F7A',
    counter: '#B9633B',
    counterTile: '#CF7A4C',
    lamp: '#E0A64A',
    lampGlow: '#E0A64A',
    lampGlowOpacity: 0,
  },
};

export const nightTokens: ThemeTokens = {
  background: '#3B2A2B',
  cardSurface: '#5A3F3C',

  primaryAction: '#BC4F27',
  primaryActionText: '#FFF4EA',

  primaryText: '#F3E3CC',
  secondaryText: '#D9B893',
  headingText: '#F3E3CC',

  datePillNearBackground: '#E89E6A',
  datePillNearText: '#3A2112',
  datePillNormalBackground: '#E3C79C',
  datePillNormalText: '#3A2512',
  datePillUnknownText: '#3A2512',

  tabActive: '#F3E3CC',
  tabInactive: '#C09B72',
  tabBarBackground: '#332424',
  tabActiveBackground: '#7A4E34',

  cardBorder: '#6E4C45',
  cardShadow: 'rgba(0,0,0,0.3)',

  warningBackground: '#3D2B20',
  warningText: '#E8945A',
  errorText: '#FF6B6B',
  successText: '#81C784',

  inputBackground: '#3D2B20',
  inputBorder: '#4A3628',
  inputBorderFocus: '#E8945A',
  inputText: '#F0E6D3',
  inputPlaceholder: '#C4A583',

  separator: '#5A3F3C',
  illustrationOverlayGradient: 'rgba(42,31,20,0)',

  controlSurface: '#332424E6',
  controlSolid: '#332424',
  controlBorder: '#C09B72',
  controlIcon: '#F3E3CC',

  scene: {
    wall: '#4B3425',
    windowFrame: '#5C3A1F',
    sky: '#1E2749',
    celestial: '#F6E6A6',
    star: '#FFF1C2',
    starOpacity: 1,
    shelf: '#6B4529',
    jarA: '#8A6240',
    jarB: '#745033',
    fridge: '#CDAE78',
    fridgeShade: '#B2935E',
    fridgeHandle: '#8C806A',
    counter: '#7C3F28',
    counterTile: '#8D4C32',
    lamp: '#F2B54D',
    lampGlow: '#F2B54D',
    lampGlowOpacity: 0.25,
  },
};
