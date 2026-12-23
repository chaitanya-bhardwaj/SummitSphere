/**
 * Resizes and compresses an uploaded image in the browser (max 1400px, WebP/JPEG)
 * so uploads stay fast on slow mobile networks and lightweight in storage.
 */
export async function compressImageFile(file: File, maxDim = 1400, quality = 0.8): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 120 * 1024) return file;

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) return resolve(file);
          const ext = blob.type === 'image/webp' ? '.webp' : '.jpg';
          const base = file.name.replace(/\.[^.]+$/, '');
          resolve(new File([blob], base + ext, { type: blob.type }));
        },
        'image/webp',
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
