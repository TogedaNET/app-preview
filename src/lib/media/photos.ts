// The photo rules our routes and the browser both need: which buckets exist, what a photo URL
// looks like, how an object key is made, and which file types we accept.
// Pure: no env, no fetch, no DOM, so both sides import it and `photos.test.ts` covers it.
// iOS builds the same URL in `Components/PhotosView/ViewModel/PhotoPickerViewModel.swift`.

/** The three S3 buckets Togeda keeps photos in (iOS `bucketName`, PhotoPickerViewModel.swift:17-26). */
export const PHOTO_BUCKETS = {
  /** Profile photos. iOS also puts chat images and report evidence here, not in a bucket of their own. */
  profile: "togeda-profile-photos",
  /** Event photos ("post" is the backend's word for an event). */
  event: "togeda-post-photos",
  club: "togeda-club-photos",
} as const;

export type PhotoBucket = (typeof PHOTO_BUCKETS)[keyof typeof PHOTO_BUCKETS];

/** The bucket names as a tuple, for `z.enum`. */
export const PHOTO_BUCKET_NAMES = Object.values(PHOTO_BUCKETS) as [PhotoBucket, ...PhotoBucket[]];

/** Every Togeda bucket is in this region; iOS hardcodes it into the same URL. */
const S3_REGION = "eu-central-1";

const bucketHost = (bucket: PhotoBucket) => `${bucket}.s3.${S3_REGION}.amazonaws.com`;

const ALLOWED_HOSTS = new Set<string>(PHOTO_BUCKET_NAMES.map(bucketHost));

/**
 * Marks an object as uploaded from the web. iOS keys are a bare uuid, so the prefix tells the two
 * apart in the bucket without changing the URL's shape.
 */
const KEY_PREFIX = "WEB_";

/**
 * A fresh object key. The server makes it, never the browser: a browser-chosen key could overwrite
 * another object in the bucket whose name it guessed.
 */
export function newPhotoKey(uuid: string): string {
  return `${KEY_PREFIX}${uuid}.jpeg`;
}

/**
 * The final URL of an uploaded photo, built from bucket and key exactly as iOS does
 * (PhotoPickerViewModel.swift:255). Never parsed out of the presigned URL, which carries a signature.
 */
export function photoUrl(bucket: PhotoBucket, key: string): string {
  return `https://${bucketHost(bucket)}/${key}`;
}

/**
 * True only for an `https` URL whose host is exactly one of our buckets' hosts.
 * Host equality, not a prefix or substring test, so `…amazonaws.com.evil.com` and
 * `https://evil.com/?x=togeda-post-photos.s3.eu-central-1.amazonaws.com` both fail.
 * This is the whole defence of the media route, which fetches whatever URL it is given.
 */
export function isPhotoUrl(raw: string): boolean {
  const host = photoHost(raw);
  return host !== null && ALLOWED_HOSTS.has(host);
}

/**
 * True only for an `https` URL whose host is exactly this one bucket's host. The presign route
 * checks the backend's signed URL with it: host equality, like `isPhotoUrl`, because a prefix test
 * would pass `https://togeda-post-photos.s3.evil.com/…`.
 */
export function isBucketUrl(raw: string, bucket: PhotoBucket): boolean {
  return photoHost(raw) === bucketHost(bucket);
}

/** An `https` URL's host, or null for anything else. */
function photoHost(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.host : null;
  } catch {
    return null;
  }
}

/**
 * The name a downloaded photo is saved as: the URL's last path segment, stripped of anything that
 * has no business in a `Content-Disposition` header. Falls back to a plain name.
 */
export function photoFileName(raw: string): string {
  let last = "";
  try {
    const segment = new URL(raw).pathname.split("/").pop() ?? "";
    // `pathname` keeps percent-escapes, so decode before stripping: otherwise `%0A` would survive
    // as the harmless-looking characters "0A" instead of being removed.
    last = decodeURIComponent(segment);
  } catch {
    last = "";
  }
  const safe = last.replace(/[^A-Za-z0-9._-]/g, "");
  return safe.length > 0 ? safe : "photo.jpeg";
}

/**
 * The image types we accept, each with the byte signature its own header must carry. The claimed
 * type has to match its own signature, so a PNG labelled `image/jpeg` is refused.
 * WebP is `RIFF` at 0 and `WEBP` at 8. Before ticket 1.3 it was in the allow-list with no signature
 * at all, so every WebP upload was refused (`web-rules.md` § Known pre-existing issues).
 */
const SIGNATURES = {
  "image/jpeg": [{ at: 0, bytes: [0xff, 0xd8, 0xff] }],
  "image/png": [{ at: 0, bytes: [0x89, 0x50, 0x4e, 0x47] }],
  "image/webp": [
    { at: 0, bytes: [0x52, 0x49, 0x46, 0x46] },
    { at: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
  ],
} as const;

export type AllowedImageType = keyof typeof SIGNATURES;

export const ALLOWED_IMAGE_TYPES = Object.keys(SIGNATURES) as [AllowedImageType, ...AllowedImageType[]];

/** How many of a file's first bytes `matchesImageType` needs. */
export const IMAGE_HEADER_BYTES = 12;

/** 10 MB, the largest photo we accept. The browser checks it too, so the person hears about it sooner. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

export function isAllowedImageType(type: string): type is AllowedImageType {
  return Object.prototype.hasOwnProperty.call(SIGNATURES, type);
}

/** True when `header` (a file's first bytes) carries the signature of `type`. */
export function matchesImageType(header: Uint8Array, type: string): boolean {
  if (!isAllowedImageType(type)) return false;
  return SIGNATURES[type].every(({ at, bytes }) => bytes.every((byte, i) => header[at + i] === byte));
}
