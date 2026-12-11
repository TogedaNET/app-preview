# Media pipeline: iOS → web

iOS `b22554b` on `main` · web `fb71d01` on `web/1.3-media` · 2026-12-07 · size **M**

Ticket 1.3 `media` (`docs/web-app/ROADMAP.md` § "1.3 · Media pipeline"). Not a delta port: `ios-port/LOG.md` does not exist, so this is the first port of this feature.

The media files are **byte-identical between iOS `86c803e`** (the commit the ROADMAP was mapped from) **and iOS `b22554b`** (head), so nothing has drifted since the roadmap was written. Verified with `git diff --stat 86c803e..HEAD -- TogedaTest3/Components/PhotosView TogedaTest3/Helpers/ImageHelpers.swift TogedaTest3/Services/ImageService.swift`: the only change in that range is `UnitTests/OffPlatformLinkMatrixTests.swift`.

Both repos are clean (`git status --short` empty), so nothing in scope is uncommitted.

---

## Context

Every photo in Togeda goes through one pipeline: pick → crop → re-encode → upload to S3 → show. iOS has it as a 6-slot grid with a crop sheet, and every photo-bearing screen reuses it: profile photos, event photos, club photos, chat images, report evidence.

On the web none of this exists yet, except a single-photo cropper buried inside the sign-in modal (`src/features/auth/components/AuthModal.tsx`, `src/features/auth/hooks/usePhotoCrop.ts`). This ticket turns that one-off into the four shared building blocks ARCHITECTURE §10 reserves for `features/media`: **`PhotoPicker`**, **`ImageCropper`**, **`useUpload`** and **`ImageViewer`**.

**Why it comes first in Stage 1:** it is the only Stage 1 ticket with no backend dependency at all, and 1.5 `onboarding`, 2.5 `reports`, 5.4 `create-event`, 5.6 `create-club` and 7.4 `chat-images` all wait on it. It ships no new screen of its own — it ships the blocks those tickets assemble.

**Security angle that matters on the web specifically:** re-encoding on a canvas strips EXIF, GPS included. A phone photo carries the shooting location; iOS strips it as a side effect of `jpegData(...)`. The web must do the same deliberately, because a browser upload of the original file would carry the metadata straight to a public S3 bucket.

---

## iOS sources read

| File | What it decides |
|---|---|
| `TogedaTest3/Components/PhotosView/ViewModel/PhotoPickerViewModel.swift` | Slot model (6), bucket names, free-slot targeting for multi-select, reorder and clear, ordered upload, JPEG quality, final S3 URL |
| `TogedaTest3/Components/PhotosView/View/PhotosGridView.swift` | The 2 × 3 grid, per-slot menu, drag-and-drop reorder, which picker a bucket opens, multi-select limit |
| `TogedaTest3/Components/PhotosView/View/NormalPhotosGridView.swift` | The same grid without existing-URL slots; always opens the library (used only by registration) |
| `TogedaTest3/Components/PhotosView/View/CropView.swift` | Aspect-locked crop, output resize, restoring a previous crop frame and angle |
| `TogedaTest3/Components/PhotosView/View/BatchCropView.swift` | The multi-pick review: default centred crop, per-photo re-crop, remove, Add/Cancel, copy |
| `TogedaTest3/Components/PhotosView/ViewModel/PhotoPicker.swift` | Camera/library `UIImagePickerController` wrapper. Live part is 60 lines; the first 74 lines are commented out |
| `TogedaTest3/Helpers/ImageHelpers.swift` | Downsample on decode (2048), resize by height (1500), parallel ordered loading |
| `TogedaTest3/Services/ImageService.swift` | The S3 PUT, the presign call, URL → image, saving to the photo album |
| `TogedaTest3/Components/ImageViewer.swift` | Full-screen viewer: paging, counter, download, "Saved", drag-to-dismiss, pinch-to-zoom |
| `TogedaTest3/Constants/GeneralData.swift` | `CROPPING_WIDTH` 600, `CROPPING_HEIGHT` 1000 |
| `TogedaTest3/Services/APIClient.swift` | `generatePresignedPutUrl` wrapper: `keyName` is `"<uuid>.jpeg"` |
| `TogedaTest3/Core/MessengerView/ViewModel/ChatViewModel.swift` | Chat image path: height cap 1000, 7 per send, parallel upload, retry without re-upload |
| `TogedaTest3/Core/Report/ViewModel/ReportEvidenceViewModel.swift` | The only iOS per-item upload state machine: uploading / failed / url, limit 10 |
| `TogedaTest3/Core/CreateEventView/View/PhotoPickerView.swift` | "Use your profile picture as the cover" and its exact condition |
| `TogedaTest3/Components/Unsplash/ViewModel/UnsplashService.swift` | The live Unsplash stock picker and its hardcoded access key (see Open questions) |

**Commits read in full** (`git show -s`):

| Commit | What it settled |
|---|---|
| `999e660` (2026-06-24) | Drag-to-reorder in profile/club/event grids; the slot helpers (`existingPhotoURLs`, `moveSlot`, `clearSlot`, `hasAnyPhoto`, `hasPhotoChanges`, `loadExistingURLs`, `resolveOrderedPhotos`); "pencil-overlay menu replacing whole-cell menu"; "save-enable now tracks deletes/reorders via photosDirty" |
| `80277ed` (2026-10-09) | "allow picking several library or Unsplash photos at once into the free slots with a side-by-side BatchCropView review (downsampled loading, numbered Unsplash multi-select, per-photo re-crop that restores the previous crop)" |
| `c437c3e` (2026-11-24) | Chat albums: up to 7 in order, "uploading them in parallel", "keep a failed album one message to retry without re-uploading the images that worked"; `loadDownsampledImages` extracted |
| `cabe29d` (2026-07-13) | The `ImageViewer` rework: full-screen layer, pinch-to-zoom hides the chrome, vertical drag-to-dismiss |
| `eeaf86c` (2026-06-30) | Report evidence: "uploading resized images to S3 with thumbnail/uploading/failed states", `resizeImage` added |

**Unit tests:** there is **no iOS unit test for any of this**. `grep -ril "photopicker\|imagehelper\|cropp\|batchtarget\|downsample" UnitTests/` returns nothing. The nearest is `UnitTests/ChatImageSendTests.swift`, which tests how an image/album message echo merges into the message list — that belongs to ticket 7.4, not here. So **every rule below gets Vitest cases written from this spec**, not ported from Swift (CLAUDE.md: "A rule without an iOS test gets cases from the spec").

**Memories:** `~/.claude/projects/-Users-borislavl-Documents-SwiftUI-TogedaTest3/memory/` does not exist on this machine (it is the owner's). START-HERE §8 says the skill works without it: the Swift source and its commit messages are the reference. Nothing in this spec depends on a memory.

**Backend tickets:** none apply. No `*-Backend-Ticket.md` at the iOS repo root mentions uploads or images.

---

## Glossary

| Term | Meaning |
|---|---|
| **Slot** | One position in the picker, 0-based. A slot holds either a newly picked local image, or an already-uploaded URL, or nothing. |
| **Free slot** | A slot holding neither a local image nor an existing URL. |
| **Batch** | Two or more images picked in one go, reviewed together before they fill slots. |
| **Crop box** | 600 × 1000 (3:5 portrait), fixed and aspect-locked. Never configurable. |
| **Encode** | Downsample, then draw to a canvas, then `toBlob("image/jpeg", 0.9)`. This is what strips EXIF. |
| **Presign** | Our `/api/uploads/presign` route: it asks the backend for a presigned S3 PUT URL, then performs the PUT itself, server-side. |
| **Final URL** | `https://<bucket>.s3.eu-central-1.amazonaws.com/<key>.jpeg`. Built from bucket and key, never read from the presigned URL. |
| **Existing URL** | A photo already on S3, shown in a slot when editing an entity. |

---

## Web-fit check

| Piece | Verdict | Web approach |
|---|---|---|
| 6-slot grid, free-slot targeting, reorder, clear | **port as is** | `PhotoPicker`, slot logic as pure TS |
| `PhotosPicker` multi-select, ordered, limited to the free-slot count | **substitute** | `<input type="file" accept="image/*" multiple>`; the browser cannot cap the count, so extras are dropped after the fact (Rule 12) |
| Drag-to-reorder (`.draggable` / `.dropDestination`) | **adapt** | HTML5 drag-and-drop on pointer, **plus** a keyboard path: the slot menu gets "Move left" / "Move right" (required — `ui-adaptation.md`: "Nothing must be reachable only by gesture") |
| Per-slot pencil menu ("Change Image", "Delete") | **port as is** | The existing `Menu` primitive, pencil button as its trigger |
| `CropView` (TOCropViewController), aspect-locked 600 × 1000 | **substitute** | `react-easy-crop` (already a dependency, already used at 600 × 1000 in `AuthModal`) |
| Rotate by angle in the cropper | **out of scope** | `CropView.swift:84` restores an `angle`, but no iOS screen ever sets a non-zero one: `BatchCropItem.angle` starts at `0` (`BatchCropView.swift:12`) and is only ever written back from the crop controller. The web cropper ships without rotation, and `ImageCropper` keeps no angle. Flagged in Open questions. |
| `BatchCropView` side-by-side review | **adapt** | A horizontal strip of cards in a `Sheet`, each removable, tap/Enter to re-crop. iOS's `.fullScreenCover` becomes a full-viewport sheet below `sm` and a dialog from `sm`. |
| Downsample to ≤ 2048 px on decode | **port as is** | Canvas pass before the cropper is shown |
| JPEG 0.9 re-encode | **port as is** | `canvas.toBlob(…, "image/jpeg", 0.9)` |
| Chat images capped at height 1000 | **port as is** | `useUpload`'s `maxHeight` option; 7.4 passes it |
| Parallel upload of a batch | **port as is** | `Promise.allSettled` over the items |
| Retry only the failed items | **port as is** | Per-item state machine, modelled on `ReportEvidenceViewModel` |
| Upload progress | **adapt** | iOS shows a binary spinner (`isUploading`). The ROADMAP asks for progress; the web gets per-item *determinate* progress where the browser can give it, else the same spinner (Rule 24) |
| Cancel an upload | **adapt** | iOS has no cancel. The web adds one via `AbortController`, because a web upload can be much slower than a phone's (Rule 25) |
| `ImageViewer`: full screen, paging, counter, download | **port as is** | New shared `ImageViewer` |
| Pinch-to-zoom in the viewer | **adapt** | No custom gesture code: the image is in a pannable, `touch-action: pinch-zoom` container, plus a double-click/double-tap zoom toggle and `+`/`-` keys. The browser's own pinch is the gesture. |
| Vertical drag-to-dismiss (threshold 200) | **adapt** | Kept on touch (threshold 200 px, Rule 31); on desktop, Escape and the backdrop close it |
| Save to the photo album (`UIImageWriteToSavedPhotosAlbum`) | **substitute** | A download through our own server — **the S3 buckets have no CORS configuration**, so the browser cannot fetch the bytes itself (see § API contract, `/api/media/download`) |
| Camera capture (`UIImagePickerController`) | **substitute** | `<input type="file" accept="image/*" capture="environment">` on the picker's "Take photo" entry; on desktop the same input just opens the file dialog |
| Unsplash stock-photo picker | **out of scope** (decision needed) | iOS opens it *instead of* the library for event and club photos. See Open questions — it needs an API key and attribution, and no ROADMAP item covers it. |
| `compressImageIfNeeded` (500 KB loop) | **out of scope** | Dead: commented out at its only call site, `PhotoPickerViewModel.swift:242-245` |
| `resizeImage(_, maxHeight: 1500)` | **port as is**, but owned elsewhere | Only report evidence uses it (`ReportEvidenceViewModel.swift:40`). `useUpload` takes `maxHeight`, so 2.5 passes 1500. No report UI here. |
| `CropTestView` | **out of scope** | A developer-only preview harness (`View/cropTests/CropTestView.swift`) |
| `urlToUIImage` | **port as is**, server-side | Needed by "use profile picture as cover": the browser cannot read the pixels of a no-CORS S3 image onto a canvas. Goes through `/api/media/fetch` (see § API contract). |

**No blockers.** The one operation involved, `generatePresignedPutUrl`, is in the checked-in spec, is on prod, and is already wrapped (`ios-port/media/api-map.md`). Nothing here is dev-only, so **there is no dormant-on-prod state** for this ticket.

---

## Behaviour (per component)

This ticket ships no route of its own. Each block is described by the contract its consumers get.

### `PhotoPicker`

- **Entry points:** none in 1.3 except the sign-in modal's photo step at `slots={1}` (see § Reuse). 1.5 `onboarding`, 5.4 `create-event`, 5.6 `create-club` and 5.8 `edit-club` mount it at `slots={6}`.
- **Who sees what:** signed-in people only. It never renders for a signed-out visitor; the sign-in modal's own step is part of registering.
- **Walkthrough:**
  1. A grid of `slots` cells, 3 per row (`PhotosGridView.swift:22-38`), each cell portrait at 1 : 1.3 (`PhotosGridView.swift:136`).
  2. An empty cell shows a plus and the label "Add photo". Activating it opens the file dialog.
  3. Picking **one** file: the cropper opens on it. Confirming puts the cropped image in that slot.
  4. Picking **several**: the batch review opens with all of them. Confirming fills the free slots in order, starting at the tapped slot and wrapping (Rule 10).
  5. A filled cell shows a pencil button, top-right, opening a menu: "Change Image", "Move left", "Move right", "Delete".
  6. A filled cell can be dragged onto another cell to swap it into that position.
- **States:**
  - *loading* — while files are decoded and downsampled: each target cell shows a `Skeleton` in the cell's own shape. iOS shows one `ProgressView` over the whole grid (`PhotosGridView.swift:39-43`); per-cell is the web's version of the same wait.
  - *empty* — all cells show the plus. No `EmptyState`: the grid *is* the empty state, as on iOS.
  - *error* — a `Banner` tone `error` above the grid. Copy per cause: Rules 13, 14, 15.
  - *processing* — upload is not the picker's job; the consumer screen owns it (`useUpload`). While its consumer is saving, `PhotoPicker` takes `disabled` and every cell stops responding.
  - *success* — the cell shows the image. No toast: the image appearing is the confirmation, as on iOS.
  - *disabled* — `disabled` greys the grid and removes every cell from the tab order.
  - *signed out* — cannot happen; see above.
  - *removed or blocked* — cannot happen: the picker makes no backend call.
  - *not found* — cannot happen.
  - *dormant on prod* — n/a: nothing here is dev-only.
- **After it's done:** `onChange` fires with the full slot array on every pick, reorder and delete, so the consumer can enable its Save button from `hasPhotoChanges()` (Rule 8).

### `ImageCropper`

- **Entry points:** `PhotoPicker` (one pick, or re-cropping one card in a batch). 1.1 `auth-pages` keeps using it for the profile photo.
- **Walkthrough:** a `Sheet` holding the image in a fixed 3:5 frame with a zoom slider, "Cancel" and "Crop". Dragging moves the image under the frame; the frame never changes shape.
- **States:** *loading* (decoding, a `Skeleton` in the frame) · *error* (the file cannot be decoded → Rule 13, the sheet closes and the banner appears on the picker) · *processing* (encoding, "Crop" shows `loading`) · *success* (the sheet closes and the slot fills).
- **Not dismissible by accident:** iOS sets `.interactiveDismissDisabled()` on the crop sheet (`PhotosGridView.swift:76`). The web passes `dismissible={false}` to `SheetFrame`, so Escape and a backdrop click do not discard a crop in progress. "Cancel" is the only way out.
- **After it's done:** the cropped blob goes to the slot. Nothing is uploaded yet.

### Batch review

- **Entry points:** `PhotoPicker`, when a pick yields two or more decodable images (Rule 9).
- **Walkthrough:** a sheet titled "`<n>` Photos", a horizontal strip of cropped cards, dots under them showing which is current, an "Adjust Crop" button for the current card, and the hint "Select a photo to adjust its crop". Each card has a remove button labelled "Remove photo". "Cancel" discards everything; "Add" commits.
- **States:** *loading* (cards appearing as each image is decoded) · *error* (a file that cannot be decoded is simply left out — Rule 2) · *success* (slots fill, the sheet closes) · *empty* (removing the last card cancels the whole review — Rule 19).
- **After it's done:** `commitBatch` pairs cards with target slots in order (Rule 11).

### `useUpload`

- **Entry points:** every consumer that saves photos. Not used inside `PhotoPicker`.
- **Walkthrough:** given a list of blobs and a bucket, it uploads them, reports per-item state, and resolves to the ordered list of final URLs.
- **States, per item:** `queued` → `uploading` (with `progress` 0–1 when available) → `done` (with `url`) or `failed`. Across the list: `idle` / `running` / `partly failed` / `done` / `cancelled`.
- **Error:** a `Banner` tone `error` with "Couldn't upload some photos." and a Retry that re-sends **only** the failed items (Rule 26).
- **Cancel:** aborts every in-flight request; items already `done` keep their URLs (Rule 25).
- **After it's done:** the consumer gets `string[]` in slot order, existing URLs kept in place (Rule 7).

### `ImageViewer`

- **Entry points:** in 1.3, the event and club page galleries (`ImageGallery`). Later: 7.4 chat images, 1.7/1.9 profiles.
- **Who sees what:** anyone who can see the page, signed out included — these are public event and club photos today.
- **Walkthrough:** full screen over a scrim. The current image is centred and fits. A close button top-left, the counter "`n` / `total`" centred, a download button top-right. Arrows left and right on desktop; swipe on touch. Escape closes.
- **States:**
  - *loading* — a `Skeleton` in the image's box until it decodes.
  - *error* — an image that fails to load shows "Couldn't load this photo." in place of it; paging still works.
  - *processing* — the download button shows `loading` while our server fetches the bytes.
  - *success* — "Saved" appears for 1.5 s (Rule 34).
  - *signed out* — the viewer and the download both work; `/api/media/download` is `auth: "none"` because the photos it serves are already public (see § Security).
  - *not found* / *removed* — n/a: the viewer renders URLs it was handed.
- **Focus:** opening traps focus; closing returns it to the thumbnail that opened it.

---

## Rules

Numbered, testable, each with its source. "Encode" and "slot" are as defined in the Glossary.

**Decoding and downsampling**

1. A picked file is decoded and downsampled so that **neither side exceeds 2048 px**, preserving aspect ratio, before the cropper sees it. An image already within 2048 px on both sides is untouched. — `ImageHelpers.swift:42-52` (`kCGImageSourceThumbnailMaxPixelSize: 2048`, `maxPixelSize` default `2048`)
2. Files are decoded **in parallel, and the picked order is preserved**. A file that fails to decode is **left out silently**, and the rest proceed. — `ImageHelpers.swift:54-66` ("Photos that fail to load are left out"), `compactMap` at `:65`
3. Downsampling applies the image's EXIF orientation, so a portrait photo shot sideways is upright before cropping. — `ImageHelpers.swift:46` (`kCGImageSourceCreateThumbnailWithTransform: true`)

**Slots**

4. The picker has `slots` positions, **default 6**. iOS hardcodes 6 in every path (`[nil, nil, nil, nil, nil, nil]` and `(0..<6)`). — `PhotoPickerViewModel.swift:51`, `:57`, `:60`, `:64`, `:118`
5. A slot holds a new local image **or** an existing URL **or** nothing. A slot is **free** when it holds neither. — `PhotoPickerViewModel.swift:111-113`
6. `loadExistingURLs` fills slots from the first `slots` existing URLs in order, leaves the rest empty, and **resets the dirty flag**. URLs beyond `slots` are dropped. — `PhotoPickerViewModel.swift:63-68` (`urls.prefix(6)`)
7. Saving walks slots **in index order**: a slot with a new image contributes its uploaded URL; a slot with an existing URL contributes that URL unchanged; an empty slot contributes nothing. The result is a **dense array with no gaps**. — `PhotoPickerViewModel.swift:92-104`
8. The consumer's Save is enabled when **either** a new image is present **or** a delete or reorder has happened since `loadExistingURLs`. A reorder that happens to restore the original order still counts as dirty. — `PhotoPickerViewModel.swift:89` (`imageIsSelected() || photosDirty`), `:74`, `:80`; commit `999e660`

**Picking and batch targeting**

9. One decodable image goes to the **single-crop** flow. Two or more go to the **batch review**. Zero does nothing at all. — `PhotoPickerViewModel.swift:128-137`
10. `batchTargetSlots`: if the tapped slot is **not** free, the list is **empty**. Otherwise it is every free slot, ordered starting at the tapped slot and **wrapping** through the modulus: `(start + i) % slots`, kept only where free. — `PhotoPickerViewModel.swift:116-119`
    *Worked example, `slots = 6`, slots 1 and 4 filled, tapped slot 3 → `[3, 5, 0, 2]`.*
11. Committing a batch pairs cards with target slots **positionally, in order**, and stops at whichever list is shorter. Extra cards are discarded; extra free slots stay empty. — `PhotoPickerViewModel.swift:139-143` (`zip`)
12. The selection limit offered is `max(batchTargetSlots.count, 1)`. iOS enforces it in the system picker; the browser cannot, so the web **accepts the pick and drops the extras beyond the limit**, keeping the first `limit` in picked order, and shows Rule 15's notice. — `PhotoPickerViewModel.swift:121`, `PhotosGridView.swift:44`
13. A file that is not a decodable image produces "That file isn't an image we can use." and no slot changes. *(No iOS equivalent: iOS's system picker only offers images. New copy, listed in § Exact copy.)*
14. A file over 10 MB is rejected in the browser, before decoding, with "That photo is over 10 MB. Please pick a smaller one." The route keeps its own check as defence in depth. — bound from `src/app/api/uploads/presign/route.ts:8`
15. When extras are dropped (Rule 12), the notice is "Only `<n>` more photo(s) fit." *(New copy; see § Exact copy.)*

**Reordering and clearing**

16. `moveSlot(from, to)` moves one slot and shifts the rest, using SwiftUI's offset convention: the insertion offset is `to + 1` when `from < to`, else `to`. In array terms this is a plain **remove-then-insert at `to`**, applied to the local-image list and the existing-URL list **in lockstep**. It sets dirty. — `PhotoPickerViewModel.swift:70-75`
17. `clearSlot(i)` empties **both** the local image and the existing URL at `i`, leaving a gap in place (it does **not** compact), and sets dirty. — `PhotoPickerViewModel.swift:77-81`
18. `hasAnyPhoto()` is true when any slot holds a local image or an existing URL. — `PhotoPickerViewModel.swift:84-86`
19. Removing the last card from a batch review **cancels the whole review**; removing any other card keeps the review open and moves the current card to `min(removedIndex, count - 1)`. — `BatchCropView.swift:178-186`

**Cropping**

20. The crop box is **600 × 1000** and aspect-locked. Not configurable anywhere. — `Constants/GeneralData.swift:10-11`; `CropView.swift:82` (`aspectRatioLockEnabled = true`)
21. A batch card's **default crop** is the largest centred 3:5 rectangle: if the image is wider than 3:5, full height and width `floor(height × 0.6)` centred horizontally at `floor((width − w) / 2)`; otherwise full width and height `floor(width / 0.6)` centred vertically. — `BatchCropView.swift:20-27`
22. The crop output is scaled to **fit inside** 600 × 1000 preserving aspect ratio (`min` of the two ratios). Because the crop is aspect-locked to 3:5, the result is exactly 600 × 1000 — **including when the crop region is smaller than that, which upscales**. — `CropView.swift:22-46` (picks `heightRatio` when `widthRatio > heightRatio`, else `widthRatio`)
23. Re-cropping a batch card **reopens at that card's previous crop**, not the default. — `CropView.swift:83-86`; commit `80277ed` ("per-photo re-crop that restores the previous crop")

**Encoding and upload**

24. Every image is re-encoded as **JPEG at quality 0.9**, always, whatever came in. — `PhotoPickerViewModel.swift:247`, `:282`; `ChatViewModel.swift:238`
25. Re-encoding happens on a canvas, which carries **no EXIF across**, so GPS and camera metadata never leave the browser. — web requirement (CLAUDE.md § Security, "Uploads"); on iOS this falls out of `jpegData(compressionQuality:)`
26. `useUpload` takes an optional `maxHeight`. When set, the image is first scaled so its **height** is at most that, preserving aspect ratio; an image already shorter is untouched. Chat passes **1000**; report evidence passes **1500**. — `ChatViewModel.swift:204-221` + `:233` (`CROPPING_HEIGHT`); `ReportEvidenceViewModel.swift:40` (`maxHeight: 1500`)
27. The storage key is a **UUID**, and the object key is `"<uuid>.jpeg"`. — `PhotoPickerViewModel.swift:241`, `:280`; `APIClient.swift:567`
28. The **final URL is built from the bucket and key**, never parsed out of the presigned URL: `https://<bucket>.s3.eu-central-1.amazonaws.com/<key>.jpeg`. — `PhotoPickerViewModel.swift:255`, `:290`; `ChatViewModel.swift:243`
29. Buckets: profile photos `togeda-profile-photos`, event photos `togeda-post-photos`, club photos `togeda-club-photos`. **Chat images use the profile-photos bucket**, not a chat bucket. — `PhotoPickerViewModel.swift:17-26`; `ChatViewModel.swift:230` (`bucketName.user`)
30. A batch uploads **in parallel**, and the result keeps slot order regardless of which finished first. — `PhotoPickerViewModel.swift:222-236`; commit `c437c3e` ("uploading them in parallel")
31. A retry re-sends **only the items that failed**. Items that succeeded keep their URLs and are not re-uploaded. — `ReportEvidenceViewModel.swift:42-45`; commit `c437c3e` ("retry without re-uploading the images that worked")
32. An item that failed contributes **no URL**: `uploadedURLs` skips failed items rather than leaving a hole. — `ReportEvidenceViewModel.swift:26`
33. `resolveOrderedPhotos` **aborts on the first failure** and reports failure to the consumer, so a half-saved photo set is never submitted. This is the sequential save path; it coexists with the parallel one. — `PhotoPickerViewModel.swift:96` (`guard let url = … else { return false }`)

**Viewer**

34. The viewer opens on the image that was activated, found **by its URL** in the list; if the URL is not in the list it opens at index 0. — `ImageViewer.swift:130-135`
35. The counter reads "`<index + 1>` / `<count>`". — `ImageViewer.swift:78`
36. Paging **does not wrap**: it is a pager over a fixed list, and the first and last are the ends. The existing web lightbox *does* wrap (`ImageGallery.tsx:17-19`), so adopting `ImageViewer` changes that — listed in § Adaptation decisions.
37. On touch, a vertical drag of more than **200 px** dismisses the viewer; less snaps back. A drag that is more horizontal than vertical is paging, not dismissal. — `ImageViewer.swift:47`, `:54-65`
38. "Saved" shows for **1.5 s** after a successful download, then disappears. — `ImageViewer.swift:89-93`, `:119-125`
39. The download always fetches the **currently shown** image, not the one the viewer opened on. — `ImageViewer.swift:86`

**Cover suggestion**

40. "Use your profile picture as the cover" appears **only when every slot is empty** and the viewer has a profile photo. It fills **slot 0** with the profile photo **uncropped** — it does not open the cropper. — `PhotoPickerView.swift:29`, `:35-40`
41. The web guards the profile-photo list before reading it. iOS indexes `user.profilePhotos[0]` with no bounds check (`PhotoPickerView.swift:37`, `:42`), which traps on an account with no photo; the web renders nothing in that case. — CLAUDE.md rule "No `!` and no `as` on backend data"

---

## Exact copy

| Where | iOS text (verbatim) | Web text | Why it differs |
|---|---|---|---|
| Slot menu, change | `Change Image` | `Change Image` | — (`PhotosGridView.swift:102`, `:167`) |
| Slot menu, delete | `Delete` | `Delete` | — (`PhotosGridView.swift:105`, `:172`) |
| Batch review title | `\(vm.batchItems.count) Photos` | `<n> Photos` | — (`BatchCropView.swift:108`) |
| Batch review, re-crop button | `Adjust Crop` | `Adjust Crop` | — (`BatchCropView.swift:92`) |
| Batch review, hint | `Tap a photo to adjust its crop` | `Select a photo to adjust its crop` | "Tap" → "Select": the control is reachable by mouse and keyboard too (CLAUDE.md § Design, "Copy") |
| Batch review, cancel | `Cancel` | `Cancel` | — (`BatchCropView.swift:112`) |
| Batch review, confirm | `Add` | `Add` | — (`BatchCropView.swift:120`) |
| Batch card, remove | `Remove photo` (accessibility label) | `Remove photo` (`aria-label`) | — (`BatchCropView.swift:168`) |
| Create-event photos hint | `Add photos related to your activity.` | `Add photos related to your activity.` | — (`PhotoPickerView.swift:22`). Rendered by 5.4, not here. |
| Cover suggestion | `Use your profile picture as the cover for the event.` | `Use your profile picture as the cover for the event.` | — (`PhotoPickerView.swift:31`). Rendered by 5.4, not here. |
| Photos screen title | `Photos` | `Photos` | — (`PhotoPickerView.swift:62`). Rendered by 5.4, not here. |
| Viewer counter | `\(selectedIndex + 1) / \(images.count)` | `<n> / <total>` | — (`ImageViewer.swift:78`) |
| Viewer, after download | `Saved` | `Saved` | — (`ImageViewer.swift:112`) |
| Empty slot | *(none — a plus glyph only)* | `Add photo` (`aria-label`) | An icon-only button needs an accessible name (`ui-adaptation.md` § Accessibility) |
| Viewer close | *(none — an X glyph only)* | `Close` (`aria-label`) | Same |
| Viewer download | *(none — a glyph only)* | `Download photo` (`aria-label`) | Same |
| Viewer paging | *(gesture only)* | `Previous photo` / `Next photo` (`aria-label`) | Same |
| Slot menu, reorder | *(drag gesture only)* | `Move left` / `Move right` | Reorder must not be gesture-only (`ui-adaptation.md` § iOS patterns, `swipeActions`) |
| Not an image | *(cannot happen)* | `That file isn't an image we can use.` | New: the web accepts arbitrary files |
| File too large | *(cannot happen)* | `That photo is over 10 MB. Please pick a smaller one.` | New: bound from the route's own limit |
| Too many picked | *(cannot happen — the picker caps it)* | `Only <n> more photo(s) fit.` | New: the browser cannot cap the pick |
| Upload failed | *(none — iOS only `print`s)* | `Couldn't upload some photos.` | New: "Errors are visible" (CLAUDE.md § Code) |
| Upload retry | *(none)* | `Try again` | New |
| Download failed | *(none)* | `Couldn't download this photo.` | New |
| Viewer, image failed | *(none)* | `Couldn't load this photo.` | New |

**Every "New" string above is a web-only addition** for a case iOS cannot reach, not a reworded iOS string. That is the only reason any of them exist.

---

## API contract

From `ios-port/media/api-map.md`: **one** iOS call, `APIClient.generatePresignedPutUrl` → operationId `generatePresignedPutUrl`, `GET /users/generatePresignedPutUrl`. In the web spec, **on prod**, already wrapped in `src/lib/api/services/users.ts:17-21`, already called by `src/app/api/uploads/presign/route.ts:47`. No schema it touches differs on prod.

### `generatePresignedPutUrl`: `GET /users/generatePresignedPutUrl`

- **Used for:** every photo upload.
- **Web route:** `src/app/api/uploads/presign/route.ts` — **exists, changed by this ticket.** Rate limit `uploads:presign`, **20 → 30 per minute** (see below) · auth: `user`.
- **Request (browser → our route):** `multipart/form-data`, validated by `uploadFormSchema` (`src/lib/app-api/schemas/uploads.ts`):

  | Field | Rule | Change |
  |---|---|---|
  | `file` | `Blob`, ≤ 10 MB, type in the allow-list, magic bytes must match the **claimed** type | tightened |
  | `bucketName` | `z.enum(UPLOAD_BUCKETS)` | **`UPLOAD_BUCKETS` gains `togeda-post-photos` and `togeda-club-photos`** (today only `togeda-profile-photos`, `schemas/uploads.ts:5`) |
  | `keyName` | **removed from the request** | the route generates it (below) |

- **Request (our route → backend):** `{ bucketName, keyName: "<uuid>.jpeg" }`, matching `OperationQuery<"generatePresignedPutUrl">`.
- **Response to the browser:** `UploadResponse` = `{ url: string }` — the **final** S3 URL, built from bucket and key (Rule 28). The presigned URL itself is never sent to the browser.
- **Errors → UI:**

  | Status / code | Meaning | UI |
  |---|---|---|
  | 400 `Missing file or bucketName` | form unreadable or fields missing | "Couldn't upload some photos." + Retry |
  | 400 `Invalid bucket` | bucket not in the allow-list | same (a bug, not a user error; logged) |
  | 400 `File too large (max 10 MB)` | over the limit | "That photo is over 10 MB. Please pick a smaller one." — caught in the browser first, so this is defence in depth |
  | 400 `Invalid file type` / `File content does not match type` | not JPEG/PNG/WebP, or magic bytes disagree | "That file isn't an image we can use." |
  | 401 | session gone | the item fails; `SessionProvider` handles the sign-out |
  | 429 | rate limit | "Couldn't upload some photos." + Retry |
  | 502 `Invalid presigned URL from backend` | the backend's URL is not for the requested bucket (`route.ts:50`) | "Couldn't upload some photos." + Retry |
  | 5xx from S3 | the PUT failed | same |

- **`forwardMessage`: `false`** — unchanged. The backend's message here describes bucket and key handling, which is internal; the person gets our copy instead.
- **Prod:** on prod.

**Three changes to this existing route, each with its reason:**

1. **Bucket allow-list gains post and club photos.** Required by the ROADMAP ("bucket allow-list: post, club and profile photos") and by 5.4/5.6. Still a closed `z.enum`, so no other bucket can be reached.
2. **The route generates the key; `keyName` leaves the request.** Today the browser sends `keyName` and the route accepts any string matching `/^[a-zA-Z0-9\-_/.]+$/` minus `..` (`schemas/uploads.ts:10-13`). That lets a caller choose where in the bucket an object lands and overwrite an existing object whose key they can guess. The browser has no reason to name the key, so the route calls `crypto.randomUUID()` itself. The `WEB_` prefix the current code uses (`usePhotoCrop.ts:55`) is **kept**, server-side, as upload provenance: keys stay `WEB_<uuid>.jpeg`.
3. **WebP magic bytes are checked** (`web-rules.md` § Known pre-existing issues, row 2, "Fixed in 1.3"). Today `image/webp` is in `ALLOWED_TYPES` but has no `MAGIC_BYTES` entry, so **every WebP upload is refused**. Nobody hits it because the browser re-encodes to JPEG first, but the allow-list and the check must agree. WebP is `RIFF` at bytes 0–3 and `WEBP` at bytes 8–11. The same change makes the check compare against the **claimed** type rather than "any known signature" — today `MAGIC_BYTES.some(...)` (`route.ts:39`) passes a PNG labelled `image/jpeg`.

**Rate limit, 20 → 30 per minute.** One 6-slot batch is 6 calls. A batch plus two retry rounds is 18, and the current limit of 20 (`route.ts:20`) leaves no room for a second entity in the same minute — a plausible run through create-event then create-club. 30 covers that and stays tight for a costly route (`web-rules.md` rule 1). **This is a deliberate change to an existing limit; flag it if you would rather keep 20.**

### New route: `GET /api/media/download`

**Why it has to exist.** The viewer's download cannot happen in the browser. Two independent reasons, both verified:

- A cross-origin `<a download>` is ignored by browsers: it navigates to the image instead of saving it.
- Fetching the bytes to a blob needs CORS on the bucket, and **the buckets have none.** A CORS preflight returns `403` with no `Access-Control-Allow-Origin`:
  ```
  curl -X OPTIONS -H "Origin: https://app.togeda.net" -H "Access-Control-Request-Method: GET" \
    https://togeda-post-photos.s3.eu-central-1.amazonaws.com/probe.jpeg   → HTTP/1.1 403, no CORS headers
  ```
  Same for `togeda-profile-photos` and `togeda-club-photos` (checked 2026-12-07).

So the server fetches and streams it. This also means **no change to `connect-src`** in `src/lib/http/csp.ts`: the ROADMAP's "If the browser PUTs to S3 itself, add the buckets to `connect-src`" does not apply, because neither the upload nor the download goes direct.

- **Route:** `src/app/api/media/download/route.ts` (new) · rate limit `media:download` 30/min · **auth: `none`**.
- **Why `auth: "none"`:** these are public event and club photos, already readable by anyone with the URL and already rendered to signed-out visitors on the public pages. Requiring a session would break download for exactly the visitors the public pages are for. The limit is per IP.
- **Request:** `?url=<the S3 URL>`, validated by `mediaUrlSchema` (new, in `src/lib/app-api/schemas/uploads.ts`): parses as a URL, protocol must be `https:`, and the **host must equal `<bucket>.s3.eu-central-1.amazonaws.com` for a bucket in `UPLOAD_BUCKETS`**. Nothing else is accepted.
- **Response:** the image bytes, `Content-Type` from the upstream response but **forced to one of the allowed image types**, `Content-Disposition: attachment; filename="<basename>"`, `Cache-Control: private, no-store`.
- **Errors → UI:** 400 invalid or non-allow-listed URL → "Couldn't download this photo." · 404 upstream missing → same · 502 upstream failed → same · 429 → same.
- **Prod:** not an operation; works on both.

**This is an SSRF-shaped route, so the allow-list is the whole defence.** It is a host **equality** check against a fixed list, not a prefix or `includes` check — `https://togeda-post-photos.s3.eu-central-1.amazonaws.com.evil.com/x` and `https://evil.com/?a=togeda-post-photos.s3.eu-central-1.amazonaws.com` both fail it. There is no redirect following (`redirect: "manual"`), so the upstream cannot bounce us elsewhere. A response body over 10 MB is cut off.

### New route: `GET /api/media/fetch`

- **Used for:** Rule 40, "use profile picture as cover". The browser must get the profile photo's **pixels** onto a canvas to re-encode it, and the same missing CORS blocks that. iOS does it with `urlToUIImage` (`ImageService.swift:76-86`).
- **Route:** `src/app/api/media/fetch/route.ts` (new) · rate limit `media:fetch` 20/min · auth: `user`.
- Identical validation, allow-list and body cap as `/api/media/download`; the only differences are `auth: "user"` and **no** `Content-Disposition`, so the browser can draw it into a canvas same-origin.
- **Errors → UI:** any failure leaves the cover suggestion in place and shows nothing — the person just picks a photo instead. No copy needed.
- **If the cover suggestion is cut from 1.3** (see Open questions), this route is cut with it.

---

## Web flow design

- **URLs:** no new page. Three `/api` routes: `uploads/presign` (changed), `media/download` (new), `media/fetch` (new). Nothing shareable, so no `/in-app/` twin and no `rewrites()` entry.
- **Entry points on the web, in this ticket:**
  - the sign-in modal's profile-photo step, moved onto `PhotoPicker slots={1}` + `ImageCropper` + `useUpload` (replacing `usePhotoCrop` and the inline `Cropper`);
  - the event and club page galleries, moved onto `ImageViewer`.
- **Signed-out path:** `PhotoPicker`, `ImageCropper` and `useUpload` never render for a signed-out visitor — uploading needs an account, and the sign-in modal's photo step is part of registering. `ImageViewer` and its download **do** work signed out, because the photos are public.
- **Back, reload, share:** nothing survives a reload. Picked-but-unsaved images live in memory only: no `localStorage` (they are personal data, and CLAUDE.md limits `localStorage` to harmless preferences), and no draft store (iOS's `CreateDraftStore` is ticket 5.9's business). A reload mid-pick loses the picks, as it does on iOS when the app is killed. Browser **back** while the cropper or batch sheet is open closes the sheet rather than leaving the page, because the sheets push a history entry.
- **Mobile vs desktop:**
  - **390 px** — grid 3 across, cells ~110 × 143. Cropper and batch review are full-viewport bottom sheets. The viewer is full screen with swipe; arrows hidden.
  - **768 px** — grid 3 across, larger cells. Sheets become centred dialogs at `sm`. Viewer shows arrows and keeps swipe.
  - **1280 px** — grid 3 across in a `max-w-2xl` column (reading width, `ui-adaptation.md` § Layout). Hover on every cell; drag-and-drop is the primary reorder here, with the menu as the keyboard path.
  - Touch targets ≥ 44 px, including the pencil and remove buttons, which get a 44 px hit area even though they look ~32 px.

---

## Adaptation decisions

| iOS pattern | Web pattern | Why |
|---|---|---|
| `PhotosPicker(maxSelectionCount:selectionBehavior:.ordered)` | `<input type="file" multiple>`, extras dropped after the fact | No browser API caps the selection count; dropping extras with a notice (Rules 12, 15) keeps the slot maths identical |
| `UIImagePickerController` camera | `capture="environment"` on the same input | No separate camera UI on the web; one input serves both |
| TOCropViewController | `react-easy-crop` | Already a dependency, already used at 600 × 1000 (`AuthModal.tsx:6`) |
| Crop rotation (`angle`) | Not built | No iOS screen sets a non-zero angle; building an unused control would be speculative (CLAUDE.md rule 2) |
| `.fullScreenCover` batch review | Full-viewport `Sheet` below `sm`, dialog from `sm` | `ui-adaptation.md` § iOS patterns |
| `.draggable` / `.dropDestination` | HTML5 drag-and-drop **plus** "Move left" / "Move right" in the menu | Nothing may be gesture-only |
| Whole-cell `Menu` (non-reordering grid) | Always the pencil-button menu | iOS kept the old whole-cell menu only where reordering is off; commit `999e660` calls the pencil menu the replacement. One behaviour is simpler and matches where iOS is heading. |
| `ProgressView` over the whole grid while decoding | `Skeleton` in each target cell | `ui-adaptation.md`: skeletons in the real layout, not a full-area spinner |
| Binary `isUploading` | Determinate per-item progress where available, else a spinner | The ROADMAP asks for progress; a web upload is slow enough to need it |
| No cancel | `AbortController` cancel | Same reason |
| `UIImageWriteToSavedPhotosAlbum` | Download through `/api/media/download` | The buckets have no CORS; see § API contract |
| `pinchToZoom` custom gesture | Native pinch-zoom container + double-click + `+`/`-` keys | Re-implementing a pinch recogniser in JS is worse than the browser's own |
| Vertical drag-to-dismiss | Kept on touch at 200 px; Escape and backdrop on desktop | Desktop has no drag-to-dismiss convention |
| Viewer paging **wraps** in today's web lightbox | Viewer paging **does not wrap** (Rule 36) | iOS's `TabView` does not wrap. This changes the event and club pages' current behaviour — called out so it is a decision, not a regression. |
| `print(error)` on every failure | A `Banner` and a retry | "Errors are visible", "No empty `catch {}`" (CLAUDE.md § Code) |
| Unsplash opens instead of the library for event/club photos | Library only | Out of scope; see Open questions |

---

## Security and abuse review

**`POST /api/uploads/presign`** (changed)

- *Who can call it:* signed-in people only (`auth: "user"`). Rate limit `uploads:presign` 30/min, per person.
- *What stops repeats:* the rate limit, plus the UI disabling Save while an upload runs and retrying only failed items.
- *What the browser is trusted with:* **the bucket name, from a closed `z.enum` of three, and nothing else.** Not the key (the route generates it), not the content type (checked against magic bytes), not the size (checked), not the final URL (built server-side), not the presigned URL (never sent to the browser).
- *What leaves the server:* `{ url }`, the final S3 URL. Nothing else — not the presigned URL, which carries a signature.
- *Bans and blocks:* `defineRoute` maps them; the browser's existing handling applies. This operation does not produce event or club bans.
- *Races:* two uploads cannot collide, because each gets a fresh UUID. A cancelled upload may still land in S3 as an orphan object; it is unreferenced and harmless, and iOS leaks the same objects on a failed save.
- *Metadata:* the canvas re-encode strips EXIF and GPS (Rule 25). This is the whole reason the browser never uploads the original file.

**`GET /api/media/download`** (new)

- *Who can call it:* anyone, including signed out (`auth: "none"`), limited per IP at 30/min. Justified above: the photos are already public and already rendered to signed-out visitors.
- *SSRF:* the single real risk. Defence: host **equality** against `<bucket>.s3.eu-central-1.amazonaws.com` for the three allow-listed buckets, `https:` only, `redirect: "manual"`, response capped at 10 MB, and `Content-Type` forced into the image allow-list so the route cannot be used to serve HTML or JavaScript from our origin.
- *What leaves the server:* image bytes the caller could already fetch from S3 directly. The route grants no new read access — it only adds the CORS and `Content-Disposition` the bucket lacks.
- *Not a proxy for anything else:* it cannot reach the Togeda backend, internal hosts, link-local addresses or any non-allow-listed bucket.

**`GET /api/media/fetch`** (new)

- Same validation and caps, but `auth: "user"` and 20/min, because its only caller is a signed-in person building a cover photo. No `Content-Disposition`.

**Client flows**

- *Double submit:* Save is disabled while `useUpload` is running, with the processing label.
- *Cancel on unmount:* `useUpload` aborts every in-flight request on unmount, on sheet close and on `pagehide`, following `useSeatHold`'s pattern (`web-rules.md` § Every new client flow, "Holds and reservations").
- *No `localStorage`:* picked images are personal data; nothing is persisted.
- *No `dangerouslySetInnerHTML`* anywhere in these components, and the viewer renders URLs as `src`, never as markup.
- *Object URLs:* every `URL.createObjectURL` is revoked when its image unmounts, so a long picking session does not leak blobs.
- *CSP:* **no change needed.** `img-src` already lists all three buckets (`csp.ts:21-23`) and already allows `blob:` and `data:` (`csp.ts:50`), which the previews and canvas need. `connect-src` needs nothing because neither upload nor download is direct-to-S3.

**Known pre-existing issues this ticket touches** (`web-rules.md` § Known pre-existing issues)

| Issue | Where | This ticket |
|---|---|---|
| `!` on outside data | `src/features/auth/hooks/usePhotoCrop.ts:39` (`getContext("2d")!`) | **Fixed** — the row is assigned to 1.3. The hook is replaced by `features/media`; the new encoder handles a null context as a real failure (Rule 13's copy). |
| WebP allowed but its magic bytes unchecked, so every WebP upload is refused | `src/app/api/uploads/presign/route.ts:9-14`, `:39` | **Fixed** — the row is assigned to 1.3. See § API contract change 3. |
| The photo gallery's button has no visible keyboard focus (`focus:outline-none`, no ring) | `src/components/entity/ImageGallery.tsx:42`, `:58` | **Touched.** The row is assigned to **3.1**, but 1.3 rewrites this component's lightbox. Fixing the focus ring in the same edit is one line and leaving it knowingly broken would be worse. Flagged in Open questions as the user's call. |

**Pre-existing issue found, not in the table:** `ImageGallery.tsx:98` uses `shadow-2xl`, against CLAUDE.md's "No shadows". `ui-adaptation.md` says existing modal shadows stay, and the design-system test does not catch it (it only forbids shadows on raw neutral colours). The new `ImageViewer` adds **no** shadow. Noted, not fixed.

---

## Reuse and new code

**Reuse, unchanged**

- `react-easy-crop` — already a dependency (`package.json`), already used at 600 × 1000. **No new dependency in this ticket.**
- `src/components/ui/Sheet.tsx` — `SheetFrame` / `SheetHeader` / `SheetBody` / `Sheet`. The cropper and batch review use `Sheet` with `dismissible={false}` and `size="md"`; focus trap, scroll lock and the bottom-sheet-to-dialog switch come free.
- `src/components/ui/Menu.tsx` — the slot menu. `MenuItem` labels must be unique (the rows are keyed by label), which "Change Image" / "Move left" / "Move right" / "Delete" satisfies.
- `src/components/ui/Button.tsx` — `loading` sets `disabled` and `aria-busy` and renders `Spinner`, which covers every processing state here.
- `src/components/ui/Banner.tsx` — tone `error` gives `role="alert"`; tone `info` gives `role="status"` for Rule 15's notice.
- `src/components/ui/Skeleton.tsx`, `EmptyState.tsx`, `ConfirmDialog.tsx` (Delete needs no confirm — iOS deletes straight away, `PhotosGridView.swift:172`, so `ConfirmDialog` is **not** used).
- `src/lib/http/defineRoute.ts` + `route-helpers.ts` (`badRequest`, `validate`, `routeError`).
- `src/lib/api/services/users.ts:17` `generatePresignedPutUrl` — unchanged.
- `src/lib/app-api/core.ts` `call()` and `src/lib/app-api/uploads.ts` `uploadsApi`.

**New in `src/components/ui/`**

- **`Icon`: new names only** — `plus-circle`, `pencil`, `trash`, `photo`, `arrows-pointing-out`, `arrow-left-circle`. Added to the `PATHS` map in `Icon.tsx` as Heroicons v2 outline paths. No new component.
- **No new primitive.** Everything this ticket needs already exists. `ImageViewer` lives in `features/media/components/`, not `components/ui/`, because ARCHITECTURE §10 places it in the media slice.

**`Toast`: a gap to note, not to fill here.** `ARCHITECTURE.md:71` says the root layout mounts a Toast provider and `ui-adaptation.md` promises a `useToast()`. Neither exists: `src/components/ui/Toast.tsx` exports only a `Toast` component (no `useToast`, no provider — `grep -rn "useToast\|ToastProvider" src/` is empty), and `src/app/layout.tsx` mounts `GoogleProvider > SessionProvider > QueryProvider` with no toast. Only `EventJoinProvider.tsx` uses `Toast`, locally. **This ticket needs no toast** — "Saved" is the viewer's own 1.5 s element, matching iOS — so it builds no provider and leaves the gap for the first ticket that genuinely needs one. The docs are wrong and should be corrected whenever that happens.

**New files**

| File | What |
|---|---|
| `src/features/media/logic/slots.ts` | Slot model: free-slot test, `batchTargetSlots`, `selectionLimit`, `moveSlot`, `clearSlot`, `loadExistingURLs`, `hasAnyPhoto`, `hasPhotoChanges`, `resolveOrder` (Rules 4–12, 16–18) |
| `src/features/media/logic/slots.test.ts` | Its Vitest cases |
| `src/features/media/logic/crop.ts` | Crop geometry: default centred 3:5 box, output size, the fit-scale (Rules 21, 22) |
| `src/features/media/logic/crop.test.ts` | Its Vitest cases |
| `src/features/media/logic/encode.ts` | Downsample target maths and the key/URL builders (Rules 1, 26, 27, 28, 29) — pure maths and strings; the canvas calls live in the hook |
| `src/features/media/logic/encode.test.ts` | Its Vitest cases |
| `src/features/media/logic/upload-state.ts` | The per-item state machine and the retry/cancel reducers (Rules 30–33) |
| `src/features/media/logic/upload-state.test.ts` | Its Vitest cases |
| `src/features/media/hooks/useImageEncode.ts` | The browser side: decode, downsample, draw, `toBlob` |
| `src/features/media/hooks/useUpload.ts` | Progress, retry failed only, cancel |
| `src/features/media/components/PhotoPicker.tsx` | The grid |
| `src/features/media/components/PhotoSlot.tsx` | One cell: image or plus, pencil menu, drag source and drop target |
| `src/features/media/components/ImageCropper.tsx` | The crop sheet |
| `src/features/media/components/BatchReview.tsx` | The multi-pick review sheet |
| `src/features/media/components/ImageViewer.tsx` | The full-screen viewer |
| `src/app/api/media/download/route.ts` | The download proxy |
| `src/app/api/media/fetch/route.ts` | The canvas-source proxy |

**Changed files**

| File | Change |
|---|---|
| `src/lib/app-api/schemas/uploads.ts` | `UPLOAD_BUCKETS` gains post and club; `keyName` leaves `uploadFormSchema`; new `mediaUrlSchema` |
| `src/app/api/uploads/presign/route.ts` | Server-generated key, WebP magic bytes, claimed-type match, rate limit 30 |
| `src/lib/app-api/uploads.ts` | `uploadPhoto` keeps its shape; `downloadUrl()` and `fetchUrl()` helpers added |
| `src/lib/app-api/types/uploads.ts` | Unchanged (`UploadResponse` still `{ url }`) — listed because it was checked |
| `src/components/ui/Icon.tsx` | Six new icon paths |
| `src/components/entity/ImageGallery.tsx` | Its lightbox becomes `ImageViewer`; the focus ring fixed |
| `src/features/auth/components/AuthModal.tsx` | Its inline `Cropper` becomes `ImageCropper`; its photo step becomes `PhotoPicker slots={1}` |
| `src/features/auth/hooks/usePhotoCrop.ts` | **Deleted**, replaced by `features/media`. Its only caller is `AuthModal`. |
| `src/test/api-routes.test.ts` | The two new routes registered |
| `src/features/media/README.md` | Scope filled in |

**Why 1.3 touches `AuthModal` and `ImageGallery` at all:** these blocks would otherwise ship with no consumer, and CLAUDE.md forbids a developer-only harness page ("No developer switches in the UI"). Without a live consumer, nothing could be QA'd in the browser and the skill's own bar ("A state in the spec that the browser QA didn't reach is reported as untested") could not be met. The sign-in modal's photo step and the event/club galleries are the two places this already happens today, so they become the first consumers. 1.1 then rebuilds those auth screens on the same blocks.

---

## Phases

Each phase leaves `npm run check` green and the site working.

| # | Goal | Files | Done when |
|---|---|---|---|
| 1 | Route and schema layer | `schemas/uploads.ts`, `api/uploads/presign/route.ts`, `api/media/download/route.ts`, `api/media/fetch/route.ts`, `app-api/uploads.ts`, `test/api-routes.test.ts` | `npm run check` green; presign still works for the existing auth-modal flow; WebP accepted; a non-allow-listed download URL refused |
| 2 | Pure logic plus tests | `features/media/logic/*` and their `*.test.ts` | Every rule in § Acceptance criteria has a passing case |
| 3 | Encode and upload hooks | `hooks/useImageEncode.ts`, `hooks/useUpload.ts` | A picked file becomes a 600 × 1000 JPEG blob with no EXIF; a batch uploads in parallel; retry re-sends only failures; cancel aborts |
| 4 | Components | `PhotoPicker.tsx`, `PhotoSlot.tsx`, `ImageCropper.tsx`, `BatchReview.tsx`, `ImageViewer.tsx`, `Icon.tsx` | Every state in § Behaviour renders |
| 5 | Wiring the first consumers | `AuthModal.tsx`, `usePhotoCrop.ts` (deleted), `ImageGallery.tsx`, `features/media/README.md` | The sign-in photo step and the event/club galleries work on the new blocks; `npm run build` green; Chrome QA passes |

---

## Acceptance criteria

No iOS unit test covers this feature (§ iOS sources read), so every case below is written from the rules in this spec. File mapping: `src/features/media/logic/<name>.test.ts`.

**`slots.test.ts`** (Rules 4–12, 16–18)

- [ ] A picker with no arguments has 6 slots, all free (R4).
- [ ] `isSlotFree` is false when a slot holds a local image, false when it holds an existing URL, true only when it holds neither (R5).
- [ ] `loadExistingURLs(["a","b"])` fills slots 0 and 1, leaves 2–5 empty, and leaves dirty false (R6).
- [ ] `loadExistingURLs` with 8 URLs keeps the first 6 and drops the rest (R6).
- [ ] `resolveOrder` with slot 0 = new image, slot 1 = empty, slot 2 = existing URL returns `[newUrl, existingUrl]` — dense, in slot order (R7).
- [ ] `hasPhotoChanges` is false after `loadExistingURLs`, true after a pick, true after a delete, true after a reorder, and **still true after a reorder that restores the original order** (R8).
- [ ] `batchTargetSlots` on a **filled** tapped slot is `[]` (R10).
- [ ] `batchTargetSlots` with slots 1 and 4 filled and slot 3 tapped is `[3, 5, 0, 2]` (R10).
- [ ] `batchTargetSlots` with every slot free and slot 0 tapped is `[0,1,2,3,4,5]` (R10).
- [ ] `selectionLimit` is `max(targets, 1)`: 4 targets → 4; 0 targets → 1 (R12).
- [ ] Committing 2 cards into 4 target slots fills the first 2 targets and leaves the rest empty (R11).
- [ ] Committing 5 cards into 2 target slots fills both and discards the other 3 (R11).
- [ ] `moveSlot(0, 2)` on `[a,b,c,d]` gives `[b,c,a,d]`; `moveSlot(3, 1)` gives `[a,d,b,c]`; local images and existing URLs move together (R16).
- [ ] `clearSlot(1)` on slots `[a,b,c]` leaves `[a, empty, c]` — a gap, not `[a,c]` (R17).
- [ ] `hasAnyPhoto` is true with only an existing URL present, and false when everything is empty (R18).

**`crop.test.ts`** (Rules 20–22)

- [ ] The crop box is 600 × 1000 and the aspect is exactly 0.6 (R20).
- [ ] Default box for a 2000 × 1000 image (wider than 3:5): `{ x: 700, y: 0, width: 600, height: 1000 }` (R21).
- [ ] Default box for a 600 × 2000 image (taller than 3:5): `{ x: 0, y: 500, width: 600, height: 1000 }` (R21).
- [ ] Default box for an exactly-3:5 image is the whole image, origin `(0,0)` (R21).
- [ ] Odd dimensions floor rather than round: a 999 × 1000 image gives `width: 600`, `x: 199` (R21).
- [ ] Output of a 1200 × 2000 crop is 600 × 1000 (downscale) (R22).
- [ ] Output of a 300 × 500 crop is **600 × 1000** (upscale — the documented consequence of iOS's `resize`) (R22).

**`encode.test.ts`** (Rules 1, 26–29)

- [ ] A 4000 × 3000 image downsamples to 2048 × 1536; a 3000 × 4000 to 1536 × 2048 (R1).
- [ ] A 1000 × 800 image is left at 1000 × 800 (R1).
- [ ] An exactly 2048 × 2048 image is left alone (R1).
- [ ] `maxHeight: 1000` scales 800 × 2000 to 400 × 1000; leaves 800 × 600 alone (R26).
- [ ] `maxHeight: 1500` scales 3000 × 3000 to 1500 × 1500 (R26, report evidence).
- [ ] The object key matches `/^WEB_[0-9a-f-]{36}\.jpeg$/` (R27).
- [ ] The final URL for bucket `togeda-post-photos` and key `WEB_x.jpeg` is `https://togeda-post-photos.s3.eu-central-1.amazonaws.com/WEB_x.jpeg` (R28).
- [ ] The three bucket names are exactly `togeda-profile-photos`, `togeda-post-photos`, `togeda-club-photos`, and the chat bucket resolves to **`togeda-profile-photos`** (R29).

**`upload-state.test.ts`** (Rules 30–33)

- [ ] Results keep slot order even when completion order is reversed (R30).
- [ ] After 2 of 4 fail, the list is `partly failed` and a retry re-sends exactly the 2 failed items (R31).
- [ ] A retried item that succeeds moves to `done` and the list becomes `done` (R31).
- [ ] `uploadedURLs` on a list with one failed item omits it rather than leaving a hole (R32).
- [ ] Cancel moves `queued` and `uploading` items to `cancelled` and leaves `done` items with their URLs (R25).
- [ ] The sequential save path aborts on the first failure and returns failure, with no partial result (R33).

**Route behaviour** — covered by `src/test/api-routes.test.ts` registration plus the QA script; `vitest.config.ts` sets `environment: "node"`, so there is no DOM to render routes against.

**Not unit-testable in this setup, verified in browser QA instead:** the canvas encode itself (no `HTMLCanvasElement` in a node environment), drag-and-drop, focus trapping, and the viewer's gestures. See Open questions on whether to add a DOM environment.

---

## QA script (Chrome, run automatically)

- **Data needed:** a signed-in test account on the test backend, and one event and one club with **three or more photos** for the viewer. The ROADMAP's public QA events already qualify. Nothing destructive: no save is submitted on real entities — the auth modal's photo step uploads to the profile bucket under a fresh key, which is the only write, and it is what registering already does.
- **Backend:** START-HERE says test by default. `.env` currently points at prod; `BACKEND_URL` can be overridden per run. Uploads create real S3 objects either way, so keep to the test account.
- **Widths:** 390 × 844, 768 × 1024, 1280 × 800.

1. Open the sign-in modal → the photo step shows one empty slot with a plus, labelled "Add photo". → *Matches R4 at `slots={1}`.*
2. Pick one JPEG → the cropper opens in a sheet, 3:5 frame, zoom slider. Escape and a backdrop click **do nothing**. → *R20; `dismissible={false}`.*
3. Crop and confirm → the slot shows the cropped image; the network tab shows **no** request yet. → *Encoding is local; upload is the consumer's.*
4. Save → one `POST /api/uploads/presign` with `multipart/form-data` carrying `file` and `bucketName` and **no `keyName`**; the response is `{ url }` with a `WEB_<uuid>.jpeg` key. → *R27, R28, API change 2.*
5. Pick a 12 MB photo → "That photo is over 10 MB. Please pick a smaller one.", no request sent. → *R14.*
6. Pick a `.txt` renamed `.jpg` → "That file isn't an image we can use.". → *R13.*
7. Pick a WebP → it is accepted and re-encoded to JPEG. → *API change 3.*
8. Pick a photo with GPS EXIF, save, then download the object and read its metadata → **no EXIF, no GPS**. → *R25. This is the security check; do not skip it.*
9. *(At `slots={6}`, exercised via a 6-slot mount once 1.5 lands; in 1.3 the grid is verified at `slots={1}` plus the logic tests.)* With slots 1 and 4 filled, tap slot 3 and pick 6 photos → the batch review opens titled "4 Photos" (the limit), the hint reads "Select a photo to adjust its crop", and "Only 4 more photos fit." appears. Confirm → slots fill 3, 5, 0, 2. → *R10, R11, R12, R15.*
10. In the batch review, select a card → it reopens at **its own** crop, not the default. → *R23.*
11. Remove cards until one is left, then remove it → the whole review closes. → *R19.*
12. Drag slot 0 onto slot 2 → the order becomes `[b, c, a, …]`; Save becomes enabled. → *R16, R8.*
13. Open the slot menu → "Change Image", "Move left", "Move right", "Delete". "Move left" on slot 0 is disabled. Delete removes it with **no confirmation dialog**. → *Copy table; `ConfirmDialog` deliberately unused.*
14. Throttle the network to "Slow 3G", start a 6-photo save → per-item progress; Cancel aborts the in-flight ones and keeps the finished ones. → *R25.*
15. Block one upload (DevTools request blocking), save → "Couldn't upload some photos." with "Try again"; the retry re-sends **only** the blocked one. → *R31.*
16. Open an event with 3+ photos, activate the hero → the viewer opens on that photo, counter "1 / 3". → *R34, R35.*
17. Arrow right twice → "3 / 3". Arrow right again → **it stays at 3 / 3** (no wrap). → *R36. This is the change from today's lightbox.*
18. Download → the button shows `loading`, a `GET /api/media/download` goes out, the file saves, "Saved" appears and disappears after ~1.5 s. → *R38, R39.*
19. Hand-call `/api/media/download?url=https://evil.com/x.jpg` and `?url=https://togeda-post-photos.s3.eu-central-1.amazonaws.com.evil.com/x.jpg` → both 400. → *SSRF allow-list.*
20. Open the same event **signed out** → the viewer and the download both work. → *`auth: "none"`.*
21. On touch (390 px), swipe the viewer sideways to page, and down 250 px to dismiss; down 100 px snaps back. → *R37.*
- **Keyboard-only pass:** Tab to a slot's plus → Enter opens the file dialog. Tab to the pencil → Enter opens the menu → arrows move, Enter selects, Escape closes and focus returns to the pencil. In the cropper, Tab reaches zoom, Cancel and Crop; Escape does nothing; Crop returns focus to the slot. In the viewer, arrows page, `+`/`-` zoom, Escape closes and focus returns to the thumbnail that opened it. Every focused element shows a visible ring — **including the gallery buttons, which have none today**.
- **Console and network after each flow:** no CSP violation (none expected — no CSP change), no unintended 4xx/5xx, and no request carrying image bytes to anywhere but our own origin.
- **Prod check:** nothing here is dev-only, so there is no dormant state to verify. Instead, confirm with `BACKEND_URL=https://api.togeda.net npm run dev` that the event and club pages and the sign-in photo step behave exactly as before the ticket.

---

## Open questions

**1. Should `ImageGallery` move onto the new `ImageViewer` now?**
*Facts:* the event and club pages already have a lightbox (`src/components/entity/ImageGallery.tsx:71-126`) with keyboard arrows, dots and a portal. It has no counter, no download, no focus trap, and it **wraps** at the ends, which iOS does not (R36). Its buttons also have `focus:outline-none` with no replacement ring (`:42`, `:58`) — a known issue assigned to **3.1**, not 1.3. CLAUDE.md's "Shared over copied" says the second need for a piece makes it a shared block, which argues for one viewer.
*Options:* **(a, recommended)** `ImageGallery` uses `ImageViewer`; the pages gain the counter, download and focus trap, lose end-wrapping, and the focus ring gets fixed in passing. Costs: the event and club pages need QA again, and 1.3 touches a 3.1 row. **(b)** Build `ImageViewer` standalone and leave the old lightbox until 3.1 — two lightboxes in the tree until then, and 1.3's viewer gets no browser QA at all.

**2. Keep the presign rate limit at 20/min, or raise it to 30?**
*Facts:* `route.ts:20` is 20/min with the comment "Onboarding uploads up to 6 photos in a row." A 6-slot batch is 6 calls; with two retry rounds it is 18, leaving no room for a second entity in the same minute. *Options:* **(a, recommended)** 30/min. **(b)** keep 20 and tell the person to wait; nothing breaks, but a retry-heavy minute will hit 429.

**3. Add a DOM test environment, or leave the canvas path to browser QA?**
*Facts:* `vitest.config.ts` sets `environment: "node"`, so `HTMLCanvasElement`, `Image` and `createObjectURL` do not exist. The slot, crop, encode-maths and upload-state rules are all pure and testable as they are; the actual canvas draw and `toBlob` are not. *Options:* **(a, recommended)** leave it: keep the logic pure, cover the canvas in QA step 8 (the EXIF check), and add no dependency. **(b)** add `jsdom` or `happy-dom` as a dev dependency and set a DOM environment for `features/media` — a real new dependency, which needs your OK, and jsdom's canvas is a stub that cannot actually encode a JPEG, so it would prove less than QA step 8 does.

**4. Does 1.3 build the "use profile picture as cover" suggestion, or does 5.4?**
*Facts:* on iOS it lives in create-event's own screen (`PhotoPickerView.swift:29-49`), not in the picker. It needs `/api/media/fetch` to exist because the browser cannot read a no-CORS S3 image onto a canvas. Nothing in 1.3 can show it, since 1.3 ships no create-event screen. *Options:* **(a, recommended)** `PhotoPicker` takes an optional `coverSuggestion` prop and 1.3 ships `/api/media/fetch`, so 5.4 only has to pass the prop; the prop is unexercised until then and will be reported as untested UI. **(b)** cut both from 1.3 and let 5.4 build the suggestion and the route together — less unexercised code now, slightly more work in 5.4.

**5. Is iOS's Unsplash stock-photo picker ever coming to the web?**
*Facts:* it is **live on iOS**, not dead. For event and club photos, tapping a slot opens Unsplash **instead of** the library (`PhotosGridView.swift:120-128`); only the profile bucket goes straight to the library, and the library is reached for event/club photos only after Unsplash errors. The ROADMAP's "Dead in iOS, never port" names `UnsplashPickerSheet`, which is indeed unused — but `UnsplashView` is a different, live file. No ROADMAP ticket covers it. It would need an Unsplash API key and Unsplash's attribution requirements. **Note:** the iOS access key is hardcoded in committed source at `Components/Unsplash/ViewModel/UnsplashService.swift:31`; if it is ever brought to the web it must be a server-side secret, never in the browser bundle, and you may want to rotate it regardless.
*Options:* **(a, recommended)** leave it out of 1.3 and add a ROADMAP line under 5.4/5.6 to decide then; the web's event and club pickers open the library, as the profile one does. **(b)** add it to 1.3 — a new sheet, a new server route, a key and an attribution surface, roughly doubling this ticket. **(c)** decide it is never coming to the web and record that under "Not on the web".

**6. Crop rotation: confirm it is not needed.**
*Facts:* `CropView` can restore an `angle` (`:84`) and `BatchCropItem` carries one (`:12`), but no screen ever sets a non-zero value — it is only ever read back out of the crop controller. The downsample step already applies EXIF orientation (R3), so sideways phone photos come in upright. *Options:* **(a, recommended)** no rotation control. **(b)** add one, which `react-easy-crop` supports with a `rotation` prop.

---

## Built: what changed from this spec (2026-12-07)

The ticket was built on the recommended answer to every open question. These are the places the
build departs from the spec above; the spec's rules and copy are unchanged.

| # | Spec said | Built | Why |
|---|---|---|---|
| 1 | Two routes, `/api/media/download` and `/api/media/fetch` | **One route**, `GET /api/media/photo?url=…&download=1` | They differed only by one header. The bytes are the same public photo either way, so one route with a flag is the whole difference. |
| 2 | `ImageViewer` in `features/media/components/` | **`src/components/ui/ImageViewer.tsx`** | `components/entity/ImageGallery` uses it, and `components/` may not import `features/` (CLAUDE.md § Architecture; `src/test/architecture.test.ts` enforces it). The picker, cropper and batch review stay in the slice. |
| 3 | `useUpload` reports per-item `progress` 0–1 | **Per-item state plus `doneCount`**, no per-byte progress | `fetch` cannot report how much of a request body has gone out, and XMLHttpRequest would need its own copy of the 401 handling in `lib/app-api/core.ts`. A 600 × 1000 JPEG is ~50 KB, so a bar per photo would say nothing a count does not. |
| 4 | `useUpload` takes `maxHeight` (Rule 26) | **`encodeCrop(photo, box, { maxHeight })` takes it** | The cap is a canvas concern, and that is where the canvas is. 7.1 (chat, 1000) and 2.5 (evidence, 1500) pass it at encode time. `heightCappedSize` is ported and tested either way. |
| 5 | No change to shared primitives | **`SheetFrame` gained `size="full"`** | The viewer needs the frame's focus trap, scroll lock, Escape and focus return, with an edge-to-edge surface. Additive: every existing sheet is untouched. |
| 6 | Six new `Icon` names | **Three**: `plus-circle`, `pencil`, `arrows-pointing-out` | `trash`, `photo`, `arrow-down-tray`, `chevron-left` and `chevron-right` already existed, and `arrow-left-circle` was not needed. |
| 7 | Cover suggestion needs `/api/media/fetch` for a canvas read | **It sets slot 0's existing URL** | The event just references the photo's URL, so nothing has to be fetched, decoded or re-uploaded. The route still serves bytes for a canvas read when 5.4 wants one. |
| 8 | The viewer's keyboard pass includes `+`/`-` zoom | **No zoom** | § Behaviour never describes a zoom control; only that QA line did. Paging, dismissal and the counter are iOS's whole viewer. |

**Three browser-only defects found and fixed while building** (none are in the ported logic):

- Tailwind's preflight caps every `img` at `max-width: 100%`, which flattened the batch card's crop preview and squashed the cropper's image sideways. Both now set `max-w-none`.
- `react-easy-crop`'s `objectFit="auto-cover"` picks a direction for its own maths but puts **no class on the image** (`node_modules/react-easy-crop/index.js:892`), so the image was letterboxed and the crop frame was a sliver of a landscape photo. `ImageCropper` now picks `horizontal-cover` or `vertical-cover` itself, by the same test the library uses internally (`:821`).
- `Menu` wraps its trigger in a `relative` div, so passing `absolute …` through its `className` fought that, and the slot's `overflow-hidden` clipped the open menu. The menu now sits in its own positioned wrapper, the cell no longer clips, and each column anchors the menu to the side that keeps it on screen (it is wider than one column of a phone grid).

**Kept as iOS has it:** removing a card from a three-card review leaves the title reading "1 Photos" once one is left. iOS renders `\(count) Photos` the same way, and copy is ported verbatim.

---

## QA results (2026-12-07, Chrome, 390 × 844 · 768 × 1024 · 1280 × 800)

The sign-in flow needs an account on the test backend, and the event and club pages need a public
entity with three or more photos — neither of which this session has (§ QA script, "Data needed").
Everything below was run instead against a throwaway page that mounted `PhotoPicker` at one and six
slots and `ImageGallery`, with images built in the browser. **That page was deleted; nothing of it
is in the diff.**

**Passed**

- A 3000 × 3000 pick comes in at 2048 × 2048 (R1); a 1600 × 1200 one is untouched.
- One pick opens the cropper, two or more open the batch review (R9); the review's title, hint,
  "Adjust Crop", "Cancel" and "Add" are the exact copy.
- The cropper frame is 3:5 and the image covers it; Crop writes exactly **600 × 1000** (R20, R22, R24).
- A batch card's default crop is the centred 3:5 region, and the strip previews it without encoding (R21).
- Removing a card keeps the review open and renumbers it; removing the last one closes the whole
  review and commits nothing (R19).
- Picking six photos into four free slots keeps four, says "Only 4 more photos fit.", and "Add"
  fills the targets in order (R11, R12, R15).
- An 11 MB file: "That photo is over 10 MB. Please pick a smaller one.", no sheet, nothing decoded (R14).
- A text file named `.jpg`: "That file isn't an image we can use." (R13).
- **EXIF and GPS are stripped (R25).** A JPEG carrying an APP1 `Exif` segment and a GPS marker was
  put through the encode path: the working copy and the 600 × 1000 output contain neither byte string.
- The slot menu reads "Change Image", "Move left", "Move right", "Delete" on every cell, with
  "Move left" dimmed and inert on slot 0, and "Move right" reorders and sets `changed` (R8, R16).
- Viewer: opens on the activated photo with "1 / 3"; arrows page and **clamp at both ends** (R36);
  Escape closes, the scroll lock clears and focus returns to the thumbnail that opened it; the
  download failure says "Couldn't download this photo." through `aria-live`.
- `/api/media/photo` refuses, with 400, every one of: another host, `…amazonaws.com.evil.com`,
  another region, plain `http`, the bucket name in a query string, credentials smuggled with `@`,
  and `169.254.169.254`. A real bucket URL with a missing key answers 502.
- No CSP violation from app code at any width (`img-src` already allows `blob:`, as the spec expected).

**Not tested, and why**

- **The upload itself**, so also the retry, the cancel and the `WEB_<uuid>.jpeg` key over the wire:
  `/api/uploads/presign` is `auth: "user"` and this session has no test account.
- **The sign-in modal's photo step**: it is reached only after a verified registration. The modal
  still opens and renders after the change, and it mounts the same `slots={1}` picker that was tested.
- **The event and club galleries on a real page**: no public event or club with three or more photos
  was available. The viewer was tested through `ImageGallery` itself with local images.
- **Drag-and-drop reorder**: HTML5 drag events cannot be synthesised faithfully. "Move left" and
  "Move right" cover the same rule and were tested.
- **Touch paging and drag-to-dismiss**: no touch input in this pane.

---

## Fresh-eyes review of the diff (2026-12-07)

A review of the whole diff against the iOS source and this spec found eighteen points. Each was
checked against the code before anything was changed; these were real and are fixed.

**Against iOS**

- **The batch review followed the wrong card after a remove.** iOS only moves the selection when the
  card removed *was* the selected one (`BatchCropView.swift:181-185`); the build moved it every
  time, so removing a later card changed which photo "Adjust Crop" edited. It now follows the photo.
- **Tapping a batch card only selected it.** iOS opens that card's cropper on a tap
  (`BatchCropView.swift:155`), which is what the hint under the strip says. A card now opens its own
  cropper, by click or by Enter, and its label says so; "Adjust Crop" still edits the current card.
- **The viewer dismissed on a downward drag only.** iOS dismisses on a long vertical drag either way
  (`ImageViewer.swift:56-58`).

**Against this spec**

- **The 44 px touch targets were missing**: the slot's pencil (32 px) and the batch review's remove
  button (28 px) now carry a 44 px hit area, measured in the browser.
- **"Move left" and "Move right" were dropped at the ends, not disabled.** `MenuItem` gained a
  `disabled` flag, so every cell's menu has the same four rows in the same places and the row at an
  end is dimmed and inert.
- **Rule 2 and Rule 13 disagreed in a multi-pick.** A file that cannot be decoded is now reported
  only when nothing else decoded; when the rest did, the review opens with them and the bad file is
  simply left out, as the spec's batch error state says.
- **The "Only `<n>` more photo(s) fit." notice** no longer vanishes behind an unrelated error, and
  reads "fits" for one photo.
- **`useUpload`'s failure state had no consumer.** The one consumer in this ticket, the sign-in
  modal's profile photo, now shows "Couldn't upload your photo." with a **Try again** that re-sends
  through `retry()` — no re-cropping. (Singular copy: the spec's "Couldn't upload some photos." is
  for the multi-photo consumers in 5.4 and 5.6.)

**Correctness, found by reading**

- **`useUpload` reported nothing in development.** Its `live` ref was set to `false` by the effect
  cleanup and never back to `true`, and React Strict Mode runs setup → cleanup → setup on mount, so
  in `npm run dev` every `setItems` was skipped: no per-item state, and `retry()` never found a
  failure. The ref is gone (a `setState` after unmount is a no-op in React 18), and the hook now
  keeps the rendered list in a ref so `retry` cannot read a stale one.
- **An encode failure was silent and ended in an unhandled rejection.** Both encode paths in
  `PhotoPicker` now `catch` and show Rule 13's banner.
- **The viewer flashed the next photo undecoded for one frame** when paging: `loaded` was reset in an
  effect, so the first render after the page turn still read `true`. It is derived from the URL now.
- **`react-easy-crop`'s box is rounded** and can land a pixel outside the photo, which would draw a
  transparent band. `clampCropBox` — ported and tested but previously unused — now clamps both the
  box the cropper opens with and the one "Crop" hands over.

**Security and robustness**

- `/api/media/photo` read the whole upstream body and *then* checked the 10 MB cap, and had no
  timeout. It now stops reading at the cap and gives up on an upstream after 10 s.
- `/api/uploads/presign` checked the backend's presigned URL with `startsWith("https://<bucket>.s3.")`,
  which passes `https://togeda-post-photos.s3.evil.com/…`. It uses host equality now (`isBucketUrl`,
  tested), matching `isPhotoUrl` next door.
- The presign route accepted PNG and WebP but stored every object as `WEB_<uuid>.jpeg` with
  `Content-Type: image/jpeg`. It takes **JPEG only**, which is all the canvas ever produces, so
  nothing can be stored mislabelled. The file input still *accepts* the three types, from
  `ALLOWED_IMAGE_TYPES`.

**Raised and left alone** (each checked; none is a defect in this ticket):

- The viewer does not abort an in-flight download when it closes, and `useUpload` aborts on unmount
  but not on `pagehide`. Both leave a request running that nothing reads; React 18 ignores the
  `setState`.
- `?download=` only accepts `1`; any other value is a 400. Only our own client builds that URL.
- `start()` is not re-entrancy-guarded. Every consumer disables saving while a run is in flight.
- Drag-and-drop now sets `dataTransfer` data and calls `preventDefault()` on drop, which Safari and
  Firefox need; it still could not be tested here (drag events cannot be synthesised faithfully).

**Re-QA'd after the fixes** (Chrome, 375 × 812 and 1280 × 800, throwaway harness page, since
deleted): the multi-pick review, a card tap opening its cropper and Enter doing the same, remove
following the photo, "Add" filling targets in order, both notice strings, a single undecodable file
still reporting and a mixed pick staying quiet, the four-row menu with a dimmed inert "Move left",
and both 44 px hit areas measured with `elementFromPoint`. `npm run check` (57 files, 547 tests) and
`npm run build` pass.
