// Flood-fills transparency inward from the crop's edges, so a rectangular screenshot
// crop becomes an isolated cutout instead of pasting in as an opaque box.
//
// The background reference color is the median of all border pixels (not the average,
// and not a neighbor-to-neighbor gradient walk) — median is resistant to a minority of
// border pixels that are actually part of the foreground subject (e.g. the crop margin
// is thin and the subject touches an edge). A pixel only clears if it's within tolerance
// of that single reference, so a foreground-colored border pixel fails the check and
// can't seed its own flood-fill of the subject — without this, a too-tight crop would
// wipe the entire image instead of just the background.
//
// Passes after the flood fill build a binary background mask:
//  1. Morphological opening (erode then dilate) — a specular highlight on the subject
//     can be close enough to the background color to connect to the border and flood-fill
//     as a thin channel, biting a notch into the subject. Opening removes anything
//     narrower than the structuring element before regrowing the real background region,
//     closing those notches without shrinking the true boundary.
//  2. Choke — a couple more dilation passes that grow the background region a little
//     further, geometrically, with no color check. Real screenshots are usually JPEG, and
//     JPEG ringing/blocking near a hard edge produces a thin ring of colors that don't sit
//     on the straight foreground-background blend line the color-distance test and the
//     decontamination math both assume — those pixels fail the threshold and are left
//     untouched, showing up as a persistent halo outline no amount of tolerance fixes.
//     Choke doesn't care about a pixel's color, only its distance from the mask boundary,
//     so it eats through that contaminated ring at the cost of a marginally smaller subject.
//  3. A small box blur over the mask feathers the hard pixel-stair edge into a soft
//     antialiased alpha ramp instead of a jagged binary cutout.
//  4. Color decontamination on the resulting semi-transparent edge pixels — un-blends the
//     background reference color out of them, so the cutout doesn't carry a light halo of
//     the original backdrop when composited onto something else.
const MAX_RGB_DISTANCE = Math.sqrt(255 * 255 * 3);
export const DEFAULT_TOLERANCE = 25;
export const DEFAULT_CHOKE = 2;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function erode(mask: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      let allBg = true;
      for (let dy = -1; dy <= 1 && allBg; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          // Treat out-of-bounds as background so the true image edge isn't eroded away.
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          if (!mask[ny * width + nx]) {
            allBg = false;
            break;
          }
        }
      }
      out[i] = allBg ? 1 : 0;
    }
  }
  return out;
}

function dilate(mask: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (mask[i]) {
        out[i] = 1;
        continue;
      }
      let anyBg = false;
      for (let dy = -1; dy <= 1 && !anyBg; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          if (mask[ny * width + nx]) {
            anyBg = true;
            break;
          }
        }
      }
      out[i] = anyBg ? 1 : 0;
    }
  }
  return out;
}

// 3x3 box blur, once — enough to turn a binary edge into a ~1-2px antialiased ramp.
function boxBlur(values: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          sum += values[ny * width + nx];
          count++;
        }
      }
      out[y * width + x] = sum / count;
    }
  }
  return out;
}

export function removeBackgroundFromEdges(
  imageData: ImageData,
  tolerancePct: number,
  chokePx: number = DEFAULT_CHOKE
): void {
  const { width, height, data } = imageData;
  const threshold = (Math.max(0, Math.min(100, tolerancePct)) / 100) * MAX_RGB_DISTANCE;

  const borderR: number[] = [];
  const borderG: number[] = [];
  const borderB: number[] = [];
  function sample(x: number, y: number) {
    const o = (y * width + x) * 4;
    borderR.push(data[o]);
    borderG.push(data[o + 1]);
    borderB.push(data[o + 2]);
  }
  for (let x = 0; x < width; x++) {
    sample(x, 0);
    sample(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    sample(0, y);
    sample(width - 1, y);
  }
  const refR = median(borderR);
  const refG = median(borderG);
  const refB = median(borderB);

  function distToRef(i: number) {
    const o = i * 4;
    const dr = data[o] - refR;
    const dg = data[o + 1] - refG;
    const db = data[o + 2] - refB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  let isBg: Uint8Array = new Uint8Array(width * height);
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  function tryAdd(x: number, y: number) {
    const i = y * width + x;
    if (visited[i]) return;
    visited[i] = 1;
    if (distToRef(i) <= threshold) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }

  for (let x = 0; x < width; x++) {
    tryAdd(x, 0);
    tryAdd(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryAdd(0, y);
    tryAdd(width - 1, y);
  }

  while (head < tail) {
    const i = queue[head++];
    const x = i % width;
    const y = (i / width) | 0;
    if (x > 0) tryAdd(x - 1, y);
    if (x < width - 1) tryAdd(x + 1, y);
    if (y > 0) tryAdd(x, y - 1);
    if (y < height - 1) tryAdd(x, y + 1);
  }

  isBg = dilate(erode(isBg, width, height), width, height);
  const chokeIterations = Math.max(0, Math.round(chokePx));
  for (let i = 0; i < chokeIterations; i++) isBg = dilate(isBg, width, height);

  let alpha: Float32Array = new Float32Array(width * height);
  for (let i = 0; i < isBg.length; i++) alpha[i] = isBg[i] ? 0 : 255;
  alpha = boxBlur(alpha, width, height);

  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i];
    if (a >= 255) continue;
    const o = i * 4;
    if (a > 0) {
      const f = a / 255;
      data[o] = Math.max(0, Math.min(255, (data[o] - (1 - f) * refR) / f));
      data[o + 1] = Math.max(0, Math.min(255, (data[o + 1] - (1 - f) * refG) / f));
      data[o + 2] = Math.max(0, Math.min(255, (data[o + 2] - (1 - f) * refB) / f));
    }
    data[o + 3] = Math.round(a);
  }
}
