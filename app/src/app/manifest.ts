import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Claim: put up or shut up",
    short_name: "Claim",
    description: "Turn a take into an on-chain claim. Back it, or wear 'wouldn't back it' forever.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F2EA",
    theme_color: "#F6F2EA",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
