export type CompressedImage = { blob: Blob; width: number; height: number };
export function fitDimensions(width: number, height: number, max = 1600) {
  const ratio = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/** Decodes through <img>: handles camera orientation and every format the device
 * itself can show, without holding a second full-size copy of a large photo. */
async function decode(source: Blob, name = 'Bild') {
  const url = URL.createObjectURL(source);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(
      `${name}: Dieses Bild kann hier nicht gelesen werden. Bitte direkt aus der Fotos-Mediathek auswählen.`,
    );
  }
  return { image, close: () => URL.revokeObjectURL(url) };
}

/** Safari can show WebP but its canvas cannot write it: toBlob silently returns
 * PNG instead. Those browsers load a WebAssembly encoder on first use. */
async function encodeWebp(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  quality: number,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', quality),
  );
  if (blob?.type === 'image/webp') return blob;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  try {
    const { default: encode } = await import('@jsquash/webp/encode');
    const data = await encode(pixels, { quality: Math.round(quality * 100) });
    return new Blob([data], { type: 'image/webp' });
  } catch {
    throw new Error(
      'Das Bild konnte nicht verkleinert werden. Bitte die Verbindung prüfen, die App neu öffnen und erneut versuchen.',
    );
  }
}

/** Shrinks step by step until the WebP fits into maxBytes. */
async function shrink(
  image: HTMLImageElement,
  name: string,
  limits: { edge: number; maxBytes: number; attempts: number; scale: number; quality: (attempt: number) => number },
): Promise<CompressedImage> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context)
    throw new Error('Bildverarbeitung wird in diesem Browser nicht unterstützt.');
  let { width, height } = fitDimensions(image.naturalWidth, image.naturalHeight, limits.edge);
  for (let attempt = 0; attempt < limits.attempts; attempt++) {
    canvas.width = width;
    canvas.height = height;
    context.drawImage(image, 0, 0, width, height);
    const blob = await encodeWebp(canvas, context, limits.quality(attempt));
    if (blob.size <= limits.maxBytes) return { blob, width, height };
    width = Math.max(1, Math.round(width * limits.scale));
    height = Math.max(1, Math.round(height * limits.scale));
  }
  throw new Error(`${name}: Das Bild ließ sich nicht ausreichend verkleinern.`);
}

export async function compressImage(file: File): Promise<CompressedImage> {
  if (file.size > 30 * 1024 * 1024)
    throw new Error(`${file.name}: Die Datei ist größer als 30 MB.`);
  const { image, close } = await decode(file, file.name);
  try {
    if (image.naturalWidth * image.naturalHeight > 80_000_000)
      throw new Error(`${file.name}: Das Bild hat zu viele Pixel.`);
    return await shrink(image, file.name, {
      edge: 1600, maxBytes: 350 * 1024, attempts: 7, scale: 0.85,
      quality: (attempt) => Math.max(0.55, 0.82 - attempt * 0.05),
    });
  } finally {
    close();
  }
}

/** A separate small preview; original journal images keep their existing limits. */
export async function thumbnailImage(source: Blob): Promise<Blob> {
  const { image, close } = await decode(source, 'Vorschaubild');
  try {
    const { blob } = await shrink(image, 'Vorschaubild', {
      edge: 320, maxBytes: 32768, attempts: 5, scale: 0.8,
      quality: (attempt) => 0.72 - attempt * 0.08,
    });
    return blob;
  } finally {
    close();
  }
}
