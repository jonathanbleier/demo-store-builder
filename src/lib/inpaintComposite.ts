// Fills erased regions with a smooth, harmonic continuation of the surrounding pixels —
// no generative model involved. gpt-image-1's fill was tried first (see git history) but even
// when told to "leave everything else alone," it regenerates the whole image and can invent
// entirely new texture (e.g. sunburst rays that don't exist in the source) rather than
// continuing a plain gradient — a problem color-correction alone can't fix, since it's wrong
// *content*, not just a wrong tint. Most of these bundle-card backgrounds are flat colors or
// simple gradients, where a classic diffusion/harmonic fill reconstructs the true background
// exactly (a linear gradient satisfies the mean-value property, so Gauss-Seidel relaxation
// converges to it precisely) — deterministically, instantly, and with zero API cost.
export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectBounds(rect: PixelRect, width: number, height: number) {
  return {
    x0: Math.max(0, Math.floor(rect.x)),
    y0: Math.max(0, Math.floor(rect.y)),
    x1: Math.min(width, Math.ceil(rect.x + rect.w)),
    y1: Math.min(height, Math.ceil(rect.y + rect.h)),
  };
}

// Average color of a thin ring just outside `rect` — used to seed the fill so relaxation
// starts close to the right answer instead of from zero.
function sampleBorderColor(data: Uint8ClampedArray, width: number, height: number, rect: PixelRect): [number, number, number] | null {
  const pad = 6;
  const bx0 = Math.max(0, Math.floor(rect.x - pad));
  const by0 = Math.max(0, Math.floor(rect.y - pad));
  const bx1 = Math.min(width, Math.ceil(rect.x + rect.w + pad));
  const by1 = Math.min(height, Math.ceil(rect.y + rect.h + pad));
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let y = by0; y < by1; y++) {
    for (let x = bx0; x < bx1; x++) {
      const insideRect = x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
      if (insideRect) continue;
      const i = (y * width + x) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
  }
  return count > 0 ? [r / count, g / count, b / count] : null;
}

// Shared Gauss-Seidel relaxation core: each hole pixel becomes the average of its 4 neighbors
// (whichever mix of fixed boundary values and evolving hole values they currently hold). This
// converges to the harmonic function matching the boundary — the mathematically "smoothest
// possible" fill, which is exactly a gradient's own continuation. Iteration count scales with
// the hole's largest dimension since information propagates roughly one pixel per pass. Used
// by both the rectangular Clean step and the freehand heal brush below.
function relax(data: Uint8ClampedArray, width: number, height: number, holes: number[], maxSpan: number): void {
  const iterations = Math.min(800, Math.max(150, maxSpan * 3));
  for (let iter = 0; iter < iterations; iter++) {
    for (let h = 0; h < holes.length; h++) {
      const idx = holes[h];
      const x = idx % width;
      const y = (idx / width) | 0;
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      if (x > 0) {
        const ni = idx - 1;
        r += data[ni * 4];
        g += data[ni * 4 + 1];
        b += data[ni * 4 + 2];
        count++;
      }
      if (x < width - 1) {
        const ni = idx + 1;
        r += data[ni * 4];
        g += data[ni * 4 + 1];
        b += data[ni * 4 + 2];
        count++;
      }
      if (y > 0) {
        const ni = idx - width;
        r += data[ni * 4];
        g += data[ni * 4 + 1];
        b += data[ni * 4 + 2];
        count++;
      }
      if (y < height - 1) {
        const ni = idx + width;
        r += data[ni * 4];
        g += data[ni * 4 + 1];
        b += data[ni * 4 + 2];
        count++;
      }
      if (count === 0) continue;
      const i = idx * 4;
      data[i] = r / count;
      data[i + 1] = g / count;
      data[i + 2] = b / count;
    }
  }
}

export function diffusionFill(imageData: ImageData, rects: PixelRect[]): void {
  const { width, height, data } = imageData;
  if (rects.length === 0) return;

  const isHole = new Uint8Array(width * height);
  const holes: number[] = [];
  let maxSpan = 0;

  for (const rect of rects) {
    const { x0, y0, x1, y1 } = rectBounds(rect, width, height);
    maxSpan = Math.max(maxSpan, x1 - x0, y1 - y0);

    const border = sampleBorderColor(data, width, height, rect);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const idx = y * width + x;
        if (!isHole[idx]) {
          isHole[idx] = 1;
          holes.push(idx);
        }
        if (border) {
          const i = idx * 4;
          data[i] = border[0];
          data[i + 1] = border[1];
          data[i + 2] = border[2];
        }
      }
    }
  }

  relax(data, width, height, holes, maxSpan);
}

// Same harmonic fill, but for an arbitrary freehand mask instead of axis-aligned rects — what
// the eraser's "Heal" brush uses so a stroke of any shape blends into the surrounding
// background/gradient automatically, rather than requiring a manually picked flat color.
export function diffusionFillMask(imageData: ImageData, mask: Uint8Array): void {
  const { width, height, data } = imageData;
  const holes: number[] = [];
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      holes.push(idx);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (holes.length === 0) return;

  // Seed every hole pixel with the average color of the non-hole pixels directly touching the
  // mask's edge — same role as `sampleBorderColor` above, generalized to an irregular shape.
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (const idx of holes) {
    const x = idx % width;
    const y = (idx / width) | 0;
    if (x > 0 && !mask[idx - 1]) {
      r += data[(idx - 1) * 4];
      g += data[(idx - 1) * 4 + 1];
      b += data[(idx - 1) * 4 + 2];
      count++;
    }
    if (x < width - 1 && !mask[idx + 1]) {
      r += data[(idx + 1) * 4];
      g += data[(idx + 1) * 4 + 1];
      b += data[(idx + 1) * 4 + 2];
      count++;
    }
    if (y > 0 && !mask[idx - width]) {
      r += data[(idx - width) * 4];
      g += data[(idx - width) * 4 + 1];
      b += data[(idx - width) * 4 + 2];
      count++;
    }
    if (y < height - 1 && !mask[idx + width]) {
      r += data[(idx + width) * 4];
      g += data[(idx + width) * 4 + 1];
      b += data[(idx + width) * 4 + 2];
      count++;
    }
  }
  const seed: [number, number, number] =
    count > 0 ? [r / count, g / count, b / count] : [data[holes[0] * 4], data[holes[0] * 4 + 1], data[holes[0] * 4 + 2]];
  for (const idx of holes) {
    const i = idx * 4;
    data[i] = seed[0];
    data[i + 1] = seed[1];
    data[i + 2] = seed[2];
    data[i + 3] = 255;
  }

  const maxSpan = Math.max(maxX - minX + 1, maxY - minY + 1);
  relax(data, width, height, holes, maxSpan);
}
