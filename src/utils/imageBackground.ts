const MAX_BG_WIDTH = 1280;
const MAX_BG_HEIGHT = 720;
const MAX_DATA_URL_BYTES = 450_000;

/**
 * Compresses an HTMLCanvasElement to a JPEG data URL under maxBytes.
 */
export function compressCanvasToDataUrl(
  canvas: HTMLCanvasElement,
  maxBytes = MAX_DATA_URL_BYTES,
): string {
  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > maxBytes && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  if (dataUrl.length > maxBytes) {
    throw new Error('Slide image is too complex to fit within sync limits.');
  }
  return dataUrl;
}

/**
 * Resizes and compresses an uploaded background image to a compact JPEG data URL
 * so it fits comfortably in localStorage and Firestore's 1 MB document limit.
 */
export function compressBackgroundImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select an image file (JPG, PNG, or WebP).'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_BG_WIDTH / img.naturalWidth, MAX_BG_HEIGHT / img.naturalHeight);
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(compressCanvasToDataUrl(canvas));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not compress the selected image.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image.'));
    };

    img.src = objectUrl;
  });
}
