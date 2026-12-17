import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// base "./" keeps every asset URL relative, so the site works at
// https://<user>.github.io/<Repo-Name>/ whatever the repo name's case (SPEC §9).
export default defineConfig({
    base: "./",
    plugins: [tailwindcss()],
    build: {
        target: "es2022",
        chunkSizeWarningLimit: 4096
    },
    server: {
        host: true
    }
});
