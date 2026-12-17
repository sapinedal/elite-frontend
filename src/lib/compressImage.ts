/**
 * Reduce una foto antes de subirla: el servidor acepta archivos de hasta 2 MB y las fotos de celular
 * suelen pesar más. La redimensiona a un lado máximo de `maxSide` px y la guarda como JPEG.
 * Si el navegador no puede leerla (p. ej. HEIC en escritorio) o ya es liviana, devuelve el archivo original.
 */
export async function compressImage(file: File, maxSide = 1920, quality = 0.8): Promise<File> {
  if (!file.type.startsWith('image/') || file.size <= 900 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
}
