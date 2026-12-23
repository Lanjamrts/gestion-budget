import { devApi } from "./scripts/dev-api.js"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { VitePWA } from "vite-plugin-pwa"

// Vercel exposes the production domain at build time: social previews need absolute URLs.
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : ""

export default defineConfig({
  base: "./",
  plugins: [devApi(), 
    react(),
    { name: "site-url", transformIndexHtml: (html) => html.replaceAll("%SITE_URL%", siteUrl) },
    VitePWA({
      registerType: "prompt",
      includeAssets: ["favicon.svg", "favicon-32.png", "apple-touch-icon.png", "mask-icon.svg", "icon-192.png", "icon-512.png"],
      manifest: {
        name: "Marge, private budget tracker",
        short_name: "Marge",
        description: "Private budget tracker that stays on your device. No account, no server.",
        lang: "en",
        theme_color: "#F3F5F2",
        background_color: "#F3F5F2",
        display: "standalone",
        start_url: "./#/overview",
        scope: "./",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,woff}"],
        navigateFallback: "index.html",
      },
      devOptions: { enabled: false },
    }),
  ],
})
