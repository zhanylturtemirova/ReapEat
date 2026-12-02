/**
 * Layout of the kitchen picture in the Fridge header. Pure, so Jest can check the numbers.
 *
 * The top band of both PNG files (about 170 px of 784, looked at on 2026-12-02) is a smeared
 * stretch of the first painted row, baked into the files. It shows as vertical stripes under
 * the status bar. The files are not changed. The picture is drawn larger than its box and
 * shifted so that band, and a safety margin below it, falls outside the box, which clips it.
 * The picture keeps its own aspect ratio: no pixel row is ever stretched.
 */

export interface ArtSize {
  width: number;
  height: number;
}

/** Pixel sizes of the two files (checked with `sips` on 2026-12-02). */
export const ART_DAY: ArtSize = { width: 1012, height: 784 };
export const ART_NIGHT: ArtSize = { width: 1012, height: 781 };

/** Source pixels cut from the top: the baked band (ends near 170) plus its soft fade. */
export const ART_TOP_CROP_PX = 184;

/**
 * Where a horizontal crop sits: 0 keeps the left edge (window), 1 keeps the right edge (fridge
 * and ghost). 0.7 keeps the ghost whole and most of the window.
 */
export const ART_ANCHOR_X = 0.7;

export interface HeaderArtLayout {
  /** Size of the image box (same aspect ratio as the file). */
  imageWidth: number;
  imageHeight: number;
  /** Offsets of the image box inside the header box (zero or negative). */
  left: number;
  top: number;
}

/**
 * Cover the header box with the picture below the band. The picture's bottom edge sits on the
 * header's bottom edge (the art fades into the page there), so any extra height is cut from the
 * top, never from the bottom.
 */
export function headerArtLayout(
  boxWidth: number,
  boxHeight: number,
  art: ArtSize,
): HeaderArtLayout {
  const usableHeight = art.height - ART_TOP_CROP_PX;
  const scale = Math.max(boxWidth / art.width, boxHeight / usableHeight);
  const imageWidth = art.width * scale;
  const imageHeight = art.height * scale;
  return {
    imageWidth,
    imageHeight,
    left: -(imageWidth - boxWidth) * ART_ANCHOR_X,
    top: boxHeight - imageHeight,
  };
}

/** Height of the picture below the status bar: about 30% of the screen, clamped. */
export function headerSceneHeight(screenHeight: number): number {
  return Math.max(190, Math.min(screenHeight * 0.3, 260));
}
