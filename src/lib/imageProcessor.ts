export interface ProcessedLogo {
  base64: string;
  contentType: 'image/webp';
  sizeBytes: number;
  previewDataUrl: string;
}

const MAX_DIMENSION = 160;
const MAX_BYTES = 30720; // 30 KB
const ALLOWED_INPUT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('We could not read that image file. Please try another PNG, JPG, or WebP file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Your browser could not convert this image to WebP.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode logo image.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read encoded logo image.'));
    reader.readAsDataURL(blob);
  });
}

export async function processCompanyLogoFile(
  file: File,
  options?: { maxInputBytes?: number }
): Promise<ProcessedLogo> {
  if (!ALLOWED_INPUT_TYPES.includes(file.type)) {
    throw new Error('Please choose a PNG, JPG, or WebP image file.');
  }

  if (options?.maxInputBytes && file.size > options.maxInputBytes) {
    const limitMb = Math.round((options.maxInputBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`Please choose an image file smaller than ${limitMb} MB before resizing.`);
  }

  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions.');
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const qualities = [0.8, 0.72, 0.62, 0.5, 0.38];
  let chosenBlob: Blob | null = null;

  for (const q of qualities) {
    const blob = await canvasToWebpBlob(canvas, q);
    if (blob.type === 'image/webp' && blob.size <= MAX_BYTES) {
      chosenBlob = blob;
      break;
    }
    if (!chosenBlob || blob.size < chosenBlob.size) {
      chosenBlob = blob;
    }
  }

  if (!chosenBlob) {
    throw new Error('Could not optimize the logo image.');
  }
  if (chosenBlob.type !== 'image/webp') {
    throw new Error('This browser does not support WebP encoding. Please paste a WebP image link instead.');
  }
  if (chosenBlob.size > MAX_BYTES) {
    throw new Error('Even after resizing to 160x160, the logo is over 30 KB. Please choose a simpler logo image.');
  }

  const base64 = await blobToBase64(chosenBlob);
  return {
    base64,
    contentType: 'image/webp',
    sizeBytes: chosenBlob.size,
    previewDataUrl: `data:image/webp;base64,${base64}`,
  };
}

export function slugifyCompanyLogoId(companyName: string): string {
  const base = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'company';
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `logo-${base}-${suffix}`;
}

export async function processBlogCoverFile(
  file: File,
  options?: { maxInputBytes?: number }
): Promise<ProcessedLogo> {
  if (!ALLOWED_INPUT_TYPES.includes(file.type)) {
    throw new Error('Please choose a PNG, JPG, or WebP image file.');
  }

  if (options?.maxInputBytes && file.size > options.maxInputBytes) {
    const limitMb = Math.round((options.maxInputBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`Please choose an image file smaller than ${limitMb} MB before resizing.`);
  }

  const COVER_MAX_WIDTH = 1200;
  const COVER_MAX_BYTES = 153600; // 150 KB

  const img = await loadImageFromFile(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Invalid image dimensions.');
  }

  const scale = Math.min(1, COVER_MAX_WIDTH / srcW);
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const qualities = [0.82, 0.72, 0.62, 0.52, 0.42, 0.34];
  let chosenBlob: Blob | null = null;

  for (const q of qualities) {
    const blob = await canvasToWebpBlob(canvas, q);
    if (blob.type === 'image/webp' && blob.size <= COVER_MAX_BYTES) {
      chosenBlob = blob;
      break;
    }
    if (!chosenBlob || blob.size < chosenBlob.size) {
      chosenBlob = blob;
    }
  }

  if (!chosenBlob) {
    throw new Error('Could not optimize the cover image.');
  }
  if (chosenBlob.type !== 'image/webp') {
    throw new Error('This browser does not support WebP encoding. Please paste an image URL instead.');
  }
  if (chosenBlob.size > COVER_MAX_BYTES) {
    throw new Error('Even after resizing to 1200px WebP, the cover image exceeds 150 KB. Please choose a simpler photo.');
  }

  const base64 = await blobToBase64(chosenBlob);
  return {
    base64,
    contentType: 'image/webp',
    sizeBytes: chosenBlob.size,
    previewDataUrl: `data:image/webp;base64,${base64}`,
  };
}

export function slugifyBlogImageId(title: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'blog-cover';
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `img-${base}-${suffix}`;
}

