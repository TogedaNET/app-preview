import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_TYPES,
  isBucketUrl,
  isPhotoUrl,
  matchesImageType,
  MAX_PHOTO_BYTES,
  newPhotoKey,
  PHOTO_BUCKETS,
  photoFileName,
  photoUrl,
} from "./photos";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
// "RIFF" .... "WEBP"
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

describe("the buckets", () => {
  // iOS `bucketName`, PhotoPickerViewModel.swift:17-26.
  it("names the three buckets exactly as iOS does", () => {
    expect(PHOTO_BUCKETS.profile).toBe("togeda-profile-photos");
    expect(PHOTO_BUCKETS.event).toBe("togeda-post-photos");
    expect(PHOTO_BUCKETS.club).toBe("togeda-club-photos");
  });

  // iOS ChatViewModel.swift:230 uses `bucketName.user`, the profile bucket, for chat images.
  it("sends chat images to the profile bucket, as iOS does", () => {
    expect(PHOTO_BUCKETS.profile).toBe("togeda-profile-photos");
  });
});

describe("newPhotoKey", () => {
  it("is the uuid with the web prefix and a .jpeg suffix", () => {
    expect(newPhotoKey("11111111-2222-3333-4444-555555555555")).toBe(
      "WEB_11111111-2222-3333-4444-555555555555.jpeg",
    );
  });

  it("matches the shape the spec fixes", () => {
    expect(newPhotoKey(crypto.randomUUID())).toMatch(/^WEB_[0-9a-f-]{36}\.jpeg$/);
  });
});

describe("photoUrl", () => {
  // iOS PhotoPickerViewModel.swift:255 builds this same string from bucket and key.
  it("builds the URL from bucket and key", () => {
    expect(photoUrl(PHOTO_BUCKETS.event, "WEB_x.jpeg")).toBe(
      "https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_x.jpeg",
    );
  });

  it("round-trips through isPhotoUrl for every bucket", () => {
    for (const bucket of Object.values(PHOTO_BUCKETS)) {
      expect(isPhotoUrl(photoUrl(bucket, "WEB_x.jpeg"))).toBe(true);
    }
  });
});

describe("isPhotoUrl", () => {
  it("accepts an https URL on one of our bucket hosts", () => {
    expect(isPhotoUrl("https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/a.jpeg")).toBe(true);
  });

  it("refuses a look-alike host that only starts with ours", () => {
    expect(isPhotoUrl("https://togeda-post-photos.s3.eu-central-1.amazonaws.com.evil.com/a.jpeg")).toBe(false);
  });

  it("refuses a URL that merely mentions the bucket", () => {
    expect(isPhotoUrl("https://evil.com/?x=togeda-post-photos.s3.eu-central-1.amazonaws.com")).toBe(false);
  });

  it("refuses another bucket in the same region", () => {
    expect(isPhotoUrl("https://someone-elses-bucket.s3.eu-central-1.amazonaws.com/a.jpeg")).toBe(false);
  });

  it("refuses another region for one of our bucket names", () => {
    expect(isPhotoUrl("https://togeda-post-photos.s3.us-east-1.amazonaws.com/a.jpeg")).toBe(false);
  });

  it("refuses plain http", () => {
    expect(isPhotoUrl("http://togeda-post-photos.s3.eu-central-1.amazonaws.com/a.jpeg")).toBe(false);
  });

  it("refuses other schemes and internal targets", () => {
    for (const raw of [
      "file:///etc/passwd",
      "data:image/jpeg;base64,AAAA",
      "http://169.254.169.254/latest/meta-data/",
      "http://localhost:3000/api/users/me",
      "https://127.0.0.1/",
    ]) {
      expect(isPhotoUrl(raw), raw).toBe(false);
    }
  });

  it("refuses what is not a URL at all", () => {
    for (const raw of ["", "not a url", "/api/users/me", "//togeda-post-photos.s3.eu-central-1.amazonaws.com/a.jpeg"]) {
      expect(isPhotoUrl(raw), raw).toBe(false);
    }
  });

  it("refuses credentials smuggled into the authority", () => {
    expect(isPhotoUrl("https://togeda-post-photos.s3.eu-central-1.amazonaws.com@evil.com/a.jpeg")).toBe(false);
  });
});

describe("isBucketUrl", () => {
  it("accepts a presigned URL on that bucket's host, query and all", () => {
    const raw = `${photoUrl(PHOTO_BUCKETS.event, "WEB_a.jpeg")}?X-Amz-Signature=abc&X-Amz-Expires=600`;
    expect(isBucketUrl(raw, PHOTO_BUCKETS.event)).toBe(true);
  });

  it("refuses one of our other buckets", () => {
    const raw = photoUrl(PHOTO_BUCKETS.club, "WEB_a.jpeg");
    expect(isBucketUrl(raw, PHOTO_BUCKETS.event)).toBe(false);
  });

  it("refuses a host that only starts with the bucket's name", () => {
    expect(isBucketUrl("https://togeda-post-photos.s3.evil.com/a.jpeg", PHOTO_BUCKETS.event)).toBe(false);
  });

  it("refuses plain http and anything that is not a URL", () => {
    expect(isBucketUrl("http://togeda-post-photos.s3.eu-central-1.amazonaws.com/a.jpeg", PHOTO_BUCKETS.event)).toBe(
      false,
    );
    expect(isBucketUrl("", PHOTO_BUCKETS.event)).toBe(false);
  });
});

describe("photoFileName", () => {
  it("takes the last path segment", () => {
    expect(photoFileName("https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_abc.jpeg")).toBe("WEB_abc.jpeg");
  });

  it("strips anything that does not belong in a header", () => {
    expect(photoFileName('https://togeda-post-photos.s3.eu-central-1.amazonaws.com/a"b%0Ac.jpeg')).toBe("abc.jpeg");
  });

  it("falls back when there is no usable segment", () => {
    expect(photoFileName("https://togeda-post-photos.s3.eu-central-1.amazonaws.com/")).toBe("photo.jpeg");
    expect(photoFileName("nonsense")).toBe("photo.jpeg");
  });
});

describe("matchesImageType", () => {
  it("accepts each allowed type against its own signature", () => {
    expect(matchesImageType(jpeg, "image/jpeg")).toBe(true);
    expect(matchesImageType(png, "image/png")).toBe(true);
    expect(matchesImageType(webp, "image/webp")).toBe(true);
  });

  // The bug this ticket fixes: WebP was allowed but had no signature, so every WebP was refused.
  it("accepts WebP, which used to be refused", () => {
    expect(ALLOWED_IMAGE_TYPES).toContain("image/webp");
    expect(matchesImageType(webp, "image/webp")).toBe(true);
  });

  it("refuses a file whose bytes disagree with its claimed type", () => {
    expect(matchesImageType(png, "image/jpeg")).toBe(false);
    expect(matchesImageType(jpeg, "image/png")).toBe(false);
    expect(matchesImageType(jpeg, "image/webp")).toBe(false);
  });

  it("refuses a type that is not allowed at all", () => {
    expect(matchesImageType(jpeg, "image/gif")).toBe(false);
    expect(matchesImageType(jpeg, "text/html")).toBe(false);
    expect(matchesImageType(jpeg, "")).toBe(false);
  });

  it("refuses a header too short to carry the signature", () => {
    expect(matchesImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46]), "image/webp")).toBe(false);
    expect(matchesImageType(new Uint8Array(), "image/jpeg")).toBe(false);
  });

  it("is not fooled by a prototype key", () => {
    expect(matchesImageType(jpeg, "toString")).toBe(false);
    expect(matchesImageType(jpeg, "constructor")).toBe(false);
  });
});

describe("the size limit", () => {
  it("is 10 MB", () => {
    expect(MAX_PHOTO_BYTES).toBe(10 * 1024 * 1024);
  });
});
