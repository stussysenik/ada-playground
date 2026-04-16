import { defineConfig } from "vite";

export default defineConfig({
  root: "aleph-demo",
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: "../dist",
  },
});
