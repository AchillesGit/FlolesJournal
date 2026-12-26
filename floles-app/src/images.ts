export type CompressedImage = { blob: Blob; width: number; height: number };
export function fitDimensions(width: number, height: number, max = 1600) {
  const ratio = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}
export async function compressImage(file: File): Promise<CompressedImage> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error(
      `${file.name}: Bitte JPEG, PNG oder WebP wählen. HEIC, GIF und Videos werden noch nicht unterstützt.`,
    );
  if (file.size > 30 * 1024 * 1024)
    throw new Error(`${file.name}: Die Datei ist größer als 30 MB.`);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`${file.name}: Das Bild konnte nicht gelesen werden.`);
  }
  try {
    if (bitmap.width * bitmap.height > 80_000_000)
      throw new Error(`${file.name}: Das Bild hat zu viele Pixel.`);
    let { width, height } = fitDimensions(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context)
      throw new Error(
        'Bildverarbeitung wird in diesem Browser nicht unterstützt.',
      );
    for (let attempt = 0; attempt < 7; attempt++) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) =>
            b ? resolve(b) : reject(new Error('Komprimierung fehlgeschlagen.')),
          'image/webp',
          Math.max(0.55, 0.82 - attempt * 0.05),
        ),
      );
      if (blob.type !== 'image/webp')
        throw new Error(
          'Dein Browser unterstützt keine WebP-Komprimierung. Bitte einen aktuellen Browser verwenden.',
        );
      if (blob.size <= 350 * 1024) return { blob, width, height };
      width = Math.max(1, Math.round(width * 0.85));
      height = Math.max(1, Math.round(height * 0.85));
    }
    throw new Error(
      `${file.name}: Das Bild ließ sich nicht ausreichend verkleinern.`,
    );
  } finally {
    bitmap.close();
  }
}

/** A separate small preview; original journal images keep their existing limits. */
export async function thumbnailImage(source: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw Error('Vorschaubild konnte nicht erstellt werden.');
    let { width, height } = fitDimensions(bitmap.width, bitmap.height, 320);
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = width; canvas.height = height;
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        b => b ? resolve(b) : reject(Error('Vorschaubild konnte nicht erstellt werden.')),
        'image/webp', 0.72 - attempt * 0.08));
      if (blob.type !== 'image/webp') throw Error('WebP wird nicht unterstützt.');
      if (blob.size <= 32768) return blob;
      width = Math.max(1, Math.round(width * 0.8)); height = Math.max(1, Math.round(height * 0.8));
    }
    throw Error('Vorschaubild konnte nicht ausreichend verkleinert werden.');
  } finally { bitmap.close(); }
}
