/** Crops to a centered square and shrinks, so a phone photo of several MB becomes a small file. */
export async function toAvatar(file: File, size = 320): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) throw new Error('This file is not a picture that can be read. Use a PNG, JPEG or WebP.');
  const side = Math.min(image.width, image.height);
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  canvas.getContext('2d')!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be processed.'))), 'image/jpeg', 0.88),
  );
}
