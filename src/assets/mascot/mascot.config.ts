/**
 * Mascot animation settings.
 *
 * Drop your frames into this folder as image files (png / webp / gif / svg).
 * They are picked up automatically and played in alphabetical order, so name
 * them with zero-padded numbers:  frame-01.png, frame-02.png, frame-03.png …
 * No frames yet? The profile page shows a placeholder in the mascot's spot.
 */
export const mascotConfig = {
  /** Frames per second for the loop (6–12 looks good for hand-drawn frames). */
  fps: 1.5,
  /** Rendered size in pixels (the image is contained inside this square). */
  size: 168,
  /** Accessible description of the mascot. */
  alt: 'Study buddy mascot',
  /**
   * Optional: play frames in this custom order (indices into the sorted file list),
   * e.g. [0, 1, 2, 1] for a back-and-forth loop. Leave empty to play in order.
   */
  sequence: [] as number[],
};
