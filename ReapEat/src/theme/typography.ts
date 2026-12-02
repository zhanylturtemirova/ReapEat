/**
 * Fonts are not chosen yet (DESIGN.md). Georgia ships with iOS and stands in
 * for the serif face of the reference until a licensed font is selected.
 */
import { Platform } from 'react-native';

export const serifFamily = Platform.select({
  ios: 'Georgia',
  default: 'serif',
});

/**
 * Large titles and tab labels stop growing at these multipliers so a word never
 * breaks in the middle (Dynamic Type). Body text keeps scaling fully.
 */
export const HEADING_MAX_SCALE = 1.6;
export const TAB_LABEL_MAX_SCALE = 1.3;
