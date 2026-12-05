import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Native dev: API runs on :8000 (see README "Develop with hot reload")
    proxy: { "/api": "http://localhost:8000" },
  },
});
