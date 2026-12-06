import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GROXchange — Crypto Trading & Staking",
    short_name: "GROXchange",
    description:
      "Trade crypto spot markets and earn daily rewards by staking. Deposit USDT, choose a staking plan, and start earning automatically.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#070707",
    theme_color: "#f0b90b",
    categories: ["finance", "crypto"],
    lang: "en",
    icons: [
      { src: "/favicon.svg", sizes: "any",     type: "image/svg+xml", purpose: "any" },
      { src: "/favicon.svg", sizes: "192x192", type: "image/svg+xml", purpose: "maskable" },
      { src: "/favicon.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" },
    ],
    screenshots: [],
  };
}
