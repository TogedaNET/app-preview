"use client";

import { useRef, useState } from "react";
import type { Area } from "react-easy-crop";
import { uploadsApi } from "~/lib/app-api/uploads";

/**
 * The auth modal's profile photo: pick a file, crop it to 600 × 1000, upload it, then hand the URL
 * to `onUploaded`. Failures go to `onError`.
 */
export function usePhotoCrop({ onUploaded, onError }: { onUploaded: (url: string) => void; onError: (message: string) => void }) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = ""; // allow re-picking the same file
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    };
    reader.readAsDataURL(file);
  }

  async function getCroppedBlob(imageSrc: string, pixelCrop: Area): Promise<Blob> {
    const image = new window.Image();
    image.src = imageSrc;
    await new Promise<void>((resolve) => { image.onload = () => resolve(); });
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 1000;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, 600, 1000);
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas toBlob failed"));
      }, "image/jpeg", 0.9);
    });
  }

  async function confirmCrop() {
    if (!cropSrc || !croppedAreaPixels) return;
    setCropSrc(null);
    setUploadingPhoto(true);
    try {
      const blob = await getCroppedBlob(cropSrc, croppedAreaPixels);
      const token = localStorage.getItem("togeda_token");
      const uuid = `WEB_${crypto.randomUUID()}`;

      const formData = new FormData();
      formData.append("file", blob, `${uuid}.jpeg`);
      formData.append("bucketName", "togeda-profile-photos");
      formData.append("keyName", uuid);

      const res = await uploadsApi.uploadPhoto(token, formData);

      if (!res.ok) {
        onError("Photo upload failed. Please try again.");
        return;
      }

      const { url } = res.data;
      onUploaded(url);
    } catch {
      onError("Photo upload failed. Please try again.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  return {
    photoInputRef,
    cropSrc,
    setCropSrc,
    crop,
    setCrop,
    zoom,
    setZoom,
    setCroppedAreaPixels,
    uploadingPhoto,
    handlePhotoChange,
    confirmCrop,
  };
}
