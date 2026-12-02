/** Text for Threshold_N (R24.4). Shared by the Cook tab and the recipe results header. */
export const STRICT_LABEL = 'Strict: I have everything';

export function thresholdLabel(n: number): string {
  if (n === 0) {
    return STRICT_LABEL;
  }
  return n === 1
    ? '1 missing ingredient allowed'
    : `${n} missing ingredients allowed`;
}
