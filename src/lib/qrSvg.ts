/**
 * Dependency-free QR Code generator (Byte mode, ECC Level M, Versions 1..8)
 * producing compact SVG matrix paths for `sms:` verification URIs.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

interface VersionSpecM {
  version: number;
  totalCodewords: number;
  ecPerBlock: number;
  blocks: number[]; // data codeword count per block
  alignmentCenters: number[];
}

// ECC Level M specs (covers up to 152 bytes payload cleanly — plenty for sms: URIs)
const VERSION_SPECS_M: VersionSpecM[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 10, blocks: [16], alignmentCenters: [] },
  { version: 2, totalCodewords: 44, ecPerBlock: 16, blocks: [28], alignmentCenters: [6, 18] },
  { version: 3, totalCodewords: 70, ecPerBlock: 26, blocks: [44], alignmentCenters: [6, 22] },
  { version: 4, totalCodewords: 100, ecPerBlock: 18, blocks: [32, 32], alignmentCenters: [6, 26] },
  { version: 5, totalCodewords: 134, ecPerBlock: 24, blocks: [43, 43], alignmentCenters: [6, 30] },
  { version: 6, totalCodewords: 172, ecPerBlock: 16, blocks: [27, 27, 27, 27], alignmentCenters: [6, 34] },
  { version: 7, totalCodewords: 196, ecPerBlock: 18, blocks: [31, 31, 31, 31], alignmentCenters: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecPerBlock: 22, blocks: [38, 38, 39, 39], alignmentCenters: [6, 24, 42] },
];

// ECC M format bits for mask 0..7 (already XORed with 101010000010010)
const FORMAT_BITS_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

// Version info bits for version >= 7
const VERSION_INFO_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
};

function chooseSpec(byteLen: number): VersionSpecM {
  const neededBits = 4 + 8 + byteLen * 8;
  for (const spec of VERSION_SPECS_M) {
    const totalData = spec.blocks.reduce((sum, n) => sum + n, 0);
    if (neededBits <= totalData * 8) {
      return spec;
    }
  }
  throw new Error('QR payload exceeds supported length.');
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpecM): Uint8Array {
  const totalData = spec.blocks.reduce((sum, n) => sum + n, 0);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode: Byte (0100) + 8-bit char count (versions 1..9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  // Terminator up to 4 zeros
  const maxBits = totalData * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = new Uint8Array(totalData);
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataBytes[i / 8] = b;
  }

  const pads = [0xec, 0x11];
  for (let idx = bits.length / 8, p = 0; idx < totalData; idx++, p++) {
    dataBytes[idx] = pads[p % 2];
  }

  // Split into blocks & compute ECC
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const bLen of spec.blocks) {
    const slice = dataBytes.slice(offset, offset + bLen);
    offset += bLen;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
  }

  // Interleave data codewords, then EC codewords
  const out = new Uint8Array(spec.totalCodewords);
  let outIdx = 0;
  const maxDataLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) out[outIdx++] = blk[i];
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) {
      if (i < blk.length) out[outIdx++] = blk[i];
    }
  }
  return out;
}

function drawFinder(grid: Int8Array, isFunction: Uint8Array, size: number, r0: number, c0: number) {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const idx = r * size + c;
      isFunction[idx] = 1;
      if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
        grid[idx] = 0;
      } else if (
        dr === 0 ||
        dr === 6 ||
        dc === 0 ||
        dc === 6 ||
        (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
      ) {
        grid[idx] = 1;
      } else {
        grid[idx] = 0;
      }
    }
  }
}

function drawAlignment(grid: Int8Array, isFunction: Uint8Array, size: number, cr: number, cc: number) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const idx = (cr + dr) * size + (cc + dc);
      isFunction[idx] = 1;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      grid[idx] = dist === 2 || dist === 0 ? 1 : 0;
    }
  }
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function writeFormatInfo(grid: Int8Array, isFunction: Uint8Array, size: number, mask: number) {
  const bits = FORMAT_BITS_M[mask];
  for (let i = 0; i < 15; i++) {
    const bit = (bits >>> i) & 1;
    // Top-left around finder
    const r1 = i < 6 ? i : i < 8 ? i + 1 : 8;
    const c1 = i < 8 ? 8 : 14 - i;
    grid[r1 * size + c1] = bit;
    isFunction[r1 * size + c1] = 1;

    // Split top-right & bottom-left
    const r2 = i < 8 ? 8 : size - 15 + i;
    const c2 = i < 8 ? size - 1 - i : 8;
    grid[r2 * size + c2] = bit;
    isFunction[r2 * size + c2] = 1;
  }
  // Dark module
  grid[(size - 8) * size + 8] = 1;
  isFunction[(size - 8) * size + 8] = 1;
}

function writeVersionInfo(grid: Int8Array, isFunction: Uint8Array, size: number, version: number) {
  const bits = VERSION_INFO_BITS[version];
  if (!bits) return;
  for (let i = 0; i < 18; i++) {
    const bit = (bits >>> i) & 1;
    const a = Math.floor(i / 3);
    const b = i % 3;
    const r1 = size - 11 + b;
    const c1 = a;
    grid[r1 * size + c1] = bit;
    isFunction[r1 * size + c1] = 1;

    const r2 = a;
    const c2 = size - 11 + b;
    grid[r2 * size + c2] = bit;
    isFunction[r2 * size + c2] = 1;
  }
}

function computePenalty(grid: Int8Array, size: number): number {
  let score = 0;
  // Rule 1: 5+ same color in row/col
  for (let r = 0; r < size; r++) {
    let runColor = grid[r * size];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      const val = grid[r * size + c];
      if (val === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = val;
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = grid[c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      const val = grid[r * size + c];
      if (val === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = val;
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r * size + c];
      if (
        v === grid[r * size + c + 1] &&
        v === grid[(r + 1) * size + c] &&
        v === grid[(r + 1) * size + c + 1]
      ) {
        score += 3;
      }
    }
  }
  return score;
}

export interface QrMatrixResult {
  size: number;
  modules: Uint8Array; // 1 = dark, 0 = light, length = size * size
  svgPath: string; // Compact single SVG path in [0..size] coordinate space
}

export function generateQrMatrix(text: string): QrMatrixResult {
  const bytes = new TextEncoder().encode(text);
  const spec = chooseSpec(bytes.length);
  const size = spec.version * 4 + 17;
  const codewords = buildCodewords(bytes, spec);

  const baseGrid = new Int8Array(size * size);
  const isFunction = new Uint8Array(size * size);

  drawFinder(baseGrid, isFunction, size, 0, 0);
  drawFinder(baseGrid, isFunction, size, 0, size - 7);
  drawFinder(baseGrid, isFunction, size, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    baseGrid[6 * size + i] = bit;
    isFunction[6 * size + i] = 1;
    baseGrid[i * size + 6] = bit;
    isFunction[i * size + 6] = 1;
  }

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const r of centers) {
    for (const c of centers) {
      const overlapsFinder =
        (r <= 8 && c <= 8) ||
        (r <= 8 && c >= size - 9) ||
        (r >= size - 9 && c <= 8);
      if (!overlapsFinder) {
        drawAlignment(baseGrid, isFunction, size, r, c);
      }
    }
  }

  // Reserve format & version areas before placing data bits
  writeFormatInfo(baseGrid, isFunction, size, 0);
  if (spec.version >= 7) {
    writeVersionInfo(baseGrid, isFunction, size, spec.version);
  }

  // Place codeword bits in zigzag
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        const idx = r * size + c;
        if (!isFunction[idx]) {
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          baseGrid[idx] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Select mask with lowest penalty score
  let bestGrid = baseGrid;
  let bestPenalty = Infinity;
  for (let m = 0; m < 8; m++) {
    const candidate = new Int8Array(baseGrid);
    const fnCopy = new Uint8Array(isFunction);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        if (!fnCopy[idx] && maskBit(m, r, c)) {
          candidate[idx] ^= 1;
        }
      }
    }
    writeFormatInfo(candidate, fnCopy, size, m);
    if (spec.version >= 7) {
      writeVersionInfo(candidate, fnCopy, size, spec.version);
    }
    const penalty = computePenalty(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestGrid = candidate;
    }
  }

  const modules = new Uint8Array(size * size);
  const pathParts: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = bestGrid[r * size + c] ? 1 : 0;
      modules[r * size + c] = val;
      if (val) {
        pathParts.push(`M${c},${r}h1v1h-1z`);
      }
    }
  }

  return {
    size,
    modules,
    svgPath: pathParts.join(''),
  };
}
