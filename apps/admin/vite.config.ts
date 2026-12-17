import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// O painel é servido pela própria API em /painel (decisão de 2026-12-17). Em
// desenvolvimento, o Vite repassa as chamadas da API para a porta 3000.
const API = "http://localhost:3000";

export default defineConfig({
  base: "/painel/",
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true, assetsInlineLimit: 0 },
  server: {
    port: 5173,
    proxy: { "/auth": API, "/admin": API, "/assets": API, "/health": API },
  },
});
