import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Claim: put up or shut up",
    short_name: "Claim",
    description: "Turn a take into a claim with money behind it. Share any post from X to Claim and back it in one tap.",
    id: "/",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F2EA",
    theme_color: "#F6F2EA",
    categories: ["finance", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "New claim", short_name: "New", url: "/new", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] }],
    // Android Chrome: installed Claim appears in the share sheet. X's share text carries the post link.
    share_target: { action: "/share", method: "GET", params: { title: "title", text: "text", url: "url" } },
  } as MetadataRoute.Manifest;
}
