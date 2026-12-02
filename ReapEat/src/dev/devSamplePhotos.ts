/**
 * DEVELOPER ONLY. Sample photos for the simulator, which has no camera. These are the author's
 * real photos in the repository (docs/feasibility/ocr-samples/). The absolute path is the
 * author's Mac; the simulator app can read Mac paths. This file is only required behind
 * `__DEV__` (components/DevSamplePicker.tsx), so a Release bundle does not include it.
 * Using it is "sample photos, not the camera".
 */
export const SAMPLE_DIR =
  '/Users/zhanylturtemirova/Documents/funds and grands/reap-eat/ReapEat/docs/feasibility/ocr-samples/';

export const SAMPLE_FILES: readonly string[] = [
  'photo_2026-11-30 17.52.40.jpeg',
  'photo_2026-11-30 17.52.54.jpeg',
  'photo_2026-11-30 17.52.56.jpeg',
  'photo_2026-11-30 17.52.58.jpeg',
  'photo_2026-11-30 17.53.00.jpeg',
  'photo_2026-11-30 17.53.02.jpeg',
  'IMG_3303.HEIC',
  'IMG_3304.HEIC',
  'IMG_3305.HEIC',
  'IMG_3306.HEIC',
  'IMG_3307.HEIC',
];

export const samplePath = (file: string): string => `${SAMPLE_DIR}${file}`;
