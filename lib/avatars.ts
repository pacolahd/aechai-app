import { decode } from 'base64-arraybuffer';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * Avatar storage helpers.
 *
 * Layout in the `avatars` bucket (RLS pins writes to `<auth.uid()>/...`):
 *
 *   <user_id>/profile.jpg                    ← user's own avatar
 *   <user_id>/guardians/<guardian_id>.jpg    ← per-guardian avatar
 *
 * The bucket is public, so reads use plain HTTPS URLs (no signed URL minting).
 * We append `?t=<timestamp>` when *displaying* an avatar so cached images
 * refresh immediately after a re-upload to the same path.
 *
 * Why base64 → ArrayBuffer instead of FormData/Blob?
 * Uploading a Blob created via `fetch(uri).then(r => r.blob())` to Supabase
 * Storage from React Native produces a 0-byte file because RN's Blob doesn't
 * expose its underlying data the way the browser implementation does. The
 * canonical workaround is to read the file as base64 and decode it into an
 * ArrayBuffer before upload — which we get for free from
 * `ImageManipulator.saveAsync({ base64: true })`, so we don't even need
 * expo-file-system here.
 */

const BUCKET = 'avatars';

/**
 * Resize, recompress, and upload an image. Returns the cache-busted public URL
 * suitable for an <Image source={{ uri }} />.
 *
 * @param localUri  uri returned by ImagePicker / Contacts / camera
 * @param path      bucket-relative path, e.g. `<uid>/profile.jpg`
 */
export async function uploadAvatar(localUri: string, path: string): Promise<string> {
  // Resize down to 512px on the longest edge (height auto-derived from aspect)
  // and recompress to JPEG q0.8. Typical output is ~30–60KB which keeps
  // storage cost and image-tag download time both negligible.
  const ctx = ImageManipulator.manipulate(localUri);
  ctx.resize({ width: 512 });
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
    base64: true,
  });

  if (!result.base64) {
    throw new Error('Image manipulator returned no base64 payload');
  }

  const arrayBuffer = decode(result.base64);

  const { error } = await supabase.storage.from(BUCKET).upload(path, arrayBuffer, {
    contentType: 'image/jpeg',
    upsert: true, // overwrite existing avatar at the same path
  });
  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  // Cache-bust so a re-upload to the same path doesn't show the old cached
  // image. Image components in RN cache aggressively by URL.
  return `${data.publicUrl}?t=${Date.now()}`;
}

/**
 * Remove an avatar file. Failures are swallowed (best-effort cleanup) — the
 * caller usually clears the DB column regardless, and an orphaned file in the
 * bucket isn't worth blocking the UI for.
 */
export async function deleteAvatar(path: string): Promise<void> {
  try {
    await supabase.storage.from(BUCKET).remove([path]);
  } catch {
    /* best effort */
  }
}

/**
 * Strip a stored avatar URL down to its bucket-relative path so we can pass it
 * to `deleteAvatar`. Returns null if the URL doesn't look like one of ours.
 */
export function pathFromAvatarUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  // Public URLs look like:
  //   https://<project>.supabase.co/storage/v1/object/public/avatars/<path>?t=…
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return null;
  const after = url.slice(i + marker.length);
  // Strip query string (cache-buster)
  const q = after.indexOf('?');
  return q === -1 ? after : after.slice(0, q);
}

export const profileAvatarPath = (userId: string) => `${userId}/profile.jpg`;
export const guardianAvatarPath = (userId: string, guardianId: string) =>
  `${userId}/guardians/${guardianId}.jpg`;

/**
 * Best-effort import of an SSO provider's profile picture into our own
 * storage bucket on first sign-in.
 *
 * Why we copy the image into our bucket instead of just storing the Google URL:
 *   - Google's profile-image URL can change or 404 over time.
 *   - Cache-busting and removal flows assume our deterministic path layout.
 *   - It keeps every avatar reference inside one origin (no mixed-CDN UI).
 *
 * Why this is fire-and-forget (caller does NOT await):
 *   - Sign-in must not block on a network round-trip to Google's CDN.
 *   - If the import fails for any reason, the user just sees the default
 *     placeholder and can pick an avatar manually from Settings.
 *
 * Idempotency contract:
 *   - We SELECT `profiles.avatar_url` first and bail if it's already set.
 *     This is critical because the storage path is deterministic — uploading
 *     blindly would overwrite a custom avatar file even though the DB column
 *     remained unchanged.
 *   - The UPDATE is also gated by `.is('avatar_url', null)` as a TOCTOU
 *     safety net in case the user races us by setting an avatar between our
 *     SELECT and UPDATE.
 *
 * Apple sign-in: Apple does not return a profile picture, so this function
 * is effectively a no-op for Apple users — but we call it from both Apple
 * and Google paths anyway for symmetry.
 */
export async function importSsoAvatar(user: User): Promise<void> {
  try {
    // Supabase normalizes Google's `picture` claim into both `avatar_url` and
    // `picture` on user_metadata. Try the canonical name first, then fall
    // back. Apple doesn't populate either.
    const remoteUrl =
      (user.user_metadata?.avatar_url as string | undefined) ||
      (user.user_metadata?.picture as string | undefined);
    if (!remoteUrl) return;

    // Step 1: bail if the user already has an avatar. Critical to avoid
    // overwriting an existing file at the deterministic storage path.
    const { data: profile } = await supabase
      .from('profiles')
      .select('avatar_url')
      .eq('id', user.id)
      .maybeSingle();
    if (!profile || profile.avatar_url) return;

    // Step 2: download the remote image. We use `arrayBuffer()` (NOT `blob()`)
    // because RN's Blob → Supabase Storage upload produces 0-byte files.
    const response = await fetch(remoteUrl);
    if (!response.ok) return;
    const arrayBuffer = await response.arrayBuffer();

    // Step 3: upload to the user's deterministic profile path.
    const path = profileAvatarPath(user.id);
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: true,
      });
    if (uploadError) return;

    // Step 4: write the cache-busted public URL to the row, gated on
    // avatar_url still being null at the moment of UPDATE.
    const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(path);
    const url = `${publicData.publicUrl}?t=${Date.now()}`;
    await supabase
      .from('profiles')
      .update({
        avatar_url: url,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .is('avatar_url', null);
  } catch {
    /* silent best-effort */
  }
}
