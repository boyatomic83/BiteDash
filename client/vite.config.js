import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: [".app.github.dev", "localhost"],
    proxy: {
      "/api": { target: "http://localhost:5000", xfwd: true },
      "/socket.io": { target: "http://localhost:5000", ws: true },
    },
  },
});
