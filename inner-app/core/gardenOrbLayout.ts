// garden_player.mp4 is a centered 1080 × 1920 cover video. The altar light
// is at (540, 450). Leave a small gap even at the peak of the 1.06 breath.
export function gardenOrbLayout(width: number, height: number, insetTop: number) {
  const scale = Math.max(width / 1080, height / 1920);
  const altarY = height / 2 + (450 - 960) * scale;
  const top = Math.min(insetTop + 4, height * 0.2);
  const bottom = height * 0.30; // title
  const size = Math.min(190 * scale, width * 0.31, (bottom - top) / 1.06);
  const radius = size * 1.06 / 2;
  // On wide screens the altar can be cropped away entirely.
  const centerY = Math.max(top + radius, Math.min(bottom - radius, altarY - 124 * scale));
  const hitSize = Math.min(size + 40, centerY * 2, (bottom - centerY) * 2);
  return { size, centerY, hitSize };
}
