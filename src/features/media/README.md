# `media`

Photo picker (N slots, multi-select, reorder), cropper, resize and JPEG re-encode (strips EXIF), presigned S3 upload, image viewer.

- **Routes:** `/api/uploads/presign`
- **iOS:** `Components/PhotosView/*`, `Helpers/ImageHelpers.swift`, `Services/ImageService.swift`
- **Tickets:** 1.3 (`docs/web-app/ROADMAP.md`)
- **Shared building blocks it owns:** `PhotoPicker`, `ImageCropper`, `useUpload`, `ImageViewer`

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.
