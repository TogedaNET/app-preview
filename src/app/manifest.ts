import type { MetadataRoute } from "next";

/** Add to Home Screen: the app icon, full screen, on the canvas colour (ARCHITECTURE §1). No service worker until web push (8.1). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Togeda",
    short_name: "Togeda",
    description: "Connect, explore, and share adventures with new friends on Togeda.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0c0a09",
    theme_color: "#0c0a09",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
