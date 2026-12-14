export const AVATAR_BUCKET = 'avatars';
export const AVATAR_BYTES = 512 * 1024;
export const AVATAR_INPUT_BYTES = 10 * 1024 * 1024;
export const avatarPath = id => `${id}/avatar.webp`;
const failure = code => Object.assign(new Error(code), { code });

export function validateAvatarFile(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) throw failure('avatar_type');
  if (!file.size || file.size > AVATAR_INPUT_BYTES) throw failure('avatar_size');
}

/** Decode and re-encode a square thumbnail; original files and their metadata never upload. */
export async function prepareAvatar(file) {
  validateAvatarFile(file);
  let image;
  try { image = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw failure('avatar_read'); }
  try {
    if (!image.width || !image.height || image.width * image.height > 40_000_000) throw failure('avatar_size');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const context = canvas.getContext('2d');
    const side = Math.min(image.width, image.height);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 320, 320);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp' || blob.size > AVATAR_BYTES) throw failure('avatar_read');
    return blob;
  } finally { image.close(); }
}

export async function signAvatar(client, path) {
  if (!path) return null;
  const { data, error } = await client.storage.from(AVATAR_BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

async function publicThumbnail(blob) {
  const image = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    canvas.getContext('2d').drawImage(image, 0, 0, 96, 96);
    for (const quality of [.84,.65,.42]) {
      const photo = canvas.toDataURL('image/webp',quality);
      if (photo.startsWith('data:image/webp;base64,') && photo.length <= 8192) return photo;
    }
    throw failure('avatar_size');
  } finally { image.close(); }
}

// Only the owner can download an existing private photo. Publish a small copy.
export async function publishCurrentAvatar(client, owner) {
  const path = avatarPath(owner);
  const {data, error} = await client.storage.from(AVATAR_BUCKET).download(path);
  if (error) throw error;
  const board_photo = await publicThumbnail(data);
  const result = await client.from('profiles').update({board_photo})
    .eq('id',owner).eq('avatar_path',path).is('board_photo',null).select('board_photo').single();
  if (result.error) throw result.error;
  return result.data;
}

export async function saveAvatar(client, owner, blob, publish = false) {
  if (blob.type !== 'image/webp' || !blob.size || blob.size > AVATAR_BYTES) throw failure('avatar_type');
  const path = avatarPath(owner);
  const fields = { avatar_path:path };
  if (publish) fields.board_photo = await publicThumbnail(blob);
  const { error } = await client.storage.from(AVATAR_BUCKET).upload(path, blob, { upsert: true, contentType: 'image/webp', cacheControl: '60' });
  if (error) throw error;
  const result = await client.from('profiles').update(fields).eq('id', owner);
  if (result.error) throw result.error;
  return { ...fields, avatar_url: await signAvatar(client, path) };
}

export async function removeAvatar(client, owner, publish = false) {
  const { error } = await client.from('profiles').update(publish ? {avatar_path:null,board_photo:null} : {avatar_path:null}).eq('id', owner);
  if (error) throw error;
  // Once unlinked, an unreachable storage object does not block removing the photo.
  await client.storage.from(AVATAR_BUCKET).remove([avatarPath(owner)]).catch(() => {});
  return { avatar_path: null, avatar_url: null, ...(publish ? {board_photo:null} : {}) };
}
