import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { cpSync, existsSync } from "node:fs";

// data/ dibaca browser sebagai cadangan (fallback) saat /api/data gagal, jadi ikut disalin ke dist.
export default defineConfig({
  plugins: [
    svelte(),
    {
      name: "copy-data",
      closeBundle() {
        if (existsSync("data")) cpSync("data", "dist/data", { recursive: true });
      },
    },
  ],
});
