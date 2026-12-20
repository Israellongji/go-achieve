import { supabase } from './supabase';

/** Resizes & center-crops an image file to a ≤512x512 JPEG and uploads it to the `avatars` bucket. */
export async function uploadAvatarImage(
  userId: string,
  file: File
): Promise<{ url: string | null; error: string | null }> {
  try {
    if (!file.type.startsWith('image/')) {
      return { url: null, error: 'Please pick an image file (JPG, PNG, or WebP).' };
    }
    if (file.size > 8 * 1024 * 1024) {
      return { url: null, error: 'Please choose an image smaller than 8 MB.' };
    }

    const bitmap = await createImageBitmap(file);
    const size = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - size) / 2;
    const sy = (bitmap.height - size) / 2;
    const outSize = Math.min(512, size);

    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { url: null, error: 'Could not process image in this browser.' };
    ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, outSize, outSize);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
    );
    if (!blob) return { url: null, error: 'Could not compress image.' };

    const path = `${userId}/avatar.jpg`;
    const { error: uploadErr } = await supabase.storage.from('avatars').upload(path, blob, {
      upsert: true,
      contentType: 'image/jpeg',
      cacheControl: '3600',
    });
    if (uploadErr) return { url: null, error: uploadErr.message };

    const { data } = supabase.storage.from('avatars').getPublicUrl(path);
    const bustedUrl = `${data.publicUrl}?v=${Date.now()}`;
    return { url: bustedUrl, error: null };
  } catch (err) {
    return { url: null, error: err instanceof Error ? err.message : 'Upload failed.' };
  }
}
