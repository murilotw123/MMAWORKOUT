import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PROJECT 15 — Evolução física e performance",
    short_name: "PROJECT 15",
    description: "Acompanhamento de composição corporal, musculação, jiu-jitsu, Muay Thai, nutrição e recuperação.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090b",
    theme_color: "#09090b",
    lang: "pt-BR",
    categories: ["health", "fitness", "sports"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Check-in diário", url: "/checkins" },
      { name: "Registrar treino", url: "/strength" },
      { name: "Alimentação", url: "/nutrition" },
    ],
  };
}
