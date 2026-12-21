import type { MetadataRoute } from "next";

// Makes the site installable on Android (Add to Home screen / Install app): own icon, no browser bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Apex Workspace",
    short_name: "Apex",
    description: "Attendance for Apex Smart Home",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b2147",
    theme_color: "#0b2147",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
