# `media`

Photo picker (N slots, multi-select, reorder), cropper, resize and JPEG re-encode (strips EXIF), presigned S3 upload, image viewer.

- **Routes:** `/api/uploads/presign`, `/api/media/photo`
- **iOS:** `Components/PhotosView/*`, `Helpers/ImageHelpers.swift`, `Services/ImageService.swift`, `Components/ImageViewer/ImageViewer.swift`
- **Tickets:** 1.3 (`docs/web-app/ROADMAP.md`)
- **Code:** `components/PhotoPicker.tsx` (the grid, owns the slots), `PhotoSlot.tsx` (one cell: plus, pencil menu, drag), `ImageCropper.tsx` (the 3:5 crop sheet), `BatchReview.tsx` (the multi-pick sheet); `hooks/useImageEncode.ts` (decode, downsample, draw, `toBlob`), `useUpload.ts` (parallel upload, retry only the failures, cancel); `logic/slots.ts`, `crop.ts`, `encode.ts`, `upload-state.ts`, each with its `*.test.ts`.
- **Shared building blocks it owns:** `PhotoPicker`, `ImageCropper`, `useUpload`
- **Not here:** `ImageViewer` is in `src/components/ui/`, because `components/entity/ImageGallery` uses it and `components/` may not import `features/`. The bucket names, key builder, URL allow-list and image sniffing are in `src/lib/media/photos.ts`, which the `/api` routes share with the browser.

**Rules this slice keeps** (every one cites its Swift source in `ios-port/media/SPEC.md`): slots hold a new image **or** an existing URL **or** nothing; saving walks them in index order and is dense; a multi-pick fills the free slots from the tapped one, wrapping; one pick goes to the cropper, several to the batch review; the crop is locked to 600 × 1000; every upload is JPEG at quality 0.9 under a server-made `WEB_<uuid>.jpeg` key; a retry re-sends only what failed.

**Consumers.** 1.3 wires two: the sign-in modal's profile photo (`PhotoPicker slots={1}`) and the event and club galleries (`ImageViewer`). 1.5 onboarding, 5.4 create-event, 5.6 create-club and 5.8 edit-club mount the picker at six slots; 7.1 chat images and 2.5 report evidence use `encodeCrop`'s `maxHeight`.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.
