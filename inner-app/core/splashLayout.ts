// Places the splash orb and wordmark on the artwork itself. The intro video and final frame are
// drawn with "cover", so anything positioned by screen percentage drifts from the art per device.

/** assets/images/final-frame.png and the painted orb inside it, in image pixels. */
const ART_W = 1395;
const ART_H = 2487;
const ART_ORB_X = 706;
const ART_ORB_Y = 912;
const ART_ORB_DIAMETER = 366;
/** Centre of the gap between the painted orb and the pedestal. */
const ART_WORDMARK_Y = 1225;

/** The live orb sits slightly larger than the painted one so that none of it shows around the edge. */
const ORB_COVERAGE = 1.1;
/** Visible sphere as a fraction of the orb image's square box. */
export const ORB_IMAGE_FILL = 0.765;
/** Resting scale applied to the orb view. */
export const SPLASH_ORB_REST_SCALE = 1.15;

/** Wordmark box height per art pixel (160 pt on a 411 × 914 phone). */
const WORDMARK_HEIGHT_PER_ART_PX = 160 / 0.3675;
/** The lettering sits this far below the middle of its box, as a fraction of the box height. */
const WORDMARK_INK_OFFSET = 16 / 288;

export function getSplashLayout(width: number, height: number) {
  const scale = Math.max(width / ART_W, height / ART_H);
  const toScreenX = (x: number) => (width - ART_W * scale) / 2 + x * scale;
  const toScreenY = (y: number) => (height - ART_H * scale) / 2 + y * scale;

  const orbSize = (ART_ORB_DIAMETER * scale * ORB_COVERAGE) / (ORB_IMAGE_FILL * SPLASH_ORB_REST_SCALE);
  // The Inner shader fills 98.4% vertically and 97.5% of that horizontally.
  // Cover the painted edge with 2% horizontal bleed, centered on its artwork coordinates.
  const shaderSize = ART_ORB_DIAMETER * scale * 1.02 / (0.984 * 0.975 * SPLASH_ORB_REST_SCALE);
  const wordmarkHeight = WORDMARK_HEIGHT_PER_ART_PX * scale;

  return {
    orbSize,
    shaderSize,
    shaderInset: (orbSize - shaderSize) / 2,
    orbLeft: toScreenX(ART_ORB_X) - orbSize / 2,
    orbTop: toScreenY(ART_ORB_Y) - orbSize / 2,
    wordmarkHeight,
    wordmarkTop: toScreenY(ART_WORDMARK_Y) - wordmarkHeight * (0.5 + WORDMARK_INK_OFFSET),
  };
}
