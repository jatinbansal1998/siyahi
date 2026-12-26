import { preloadFonts } from "@siyahi/tools/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadFonts()],
  // The repo's assets folder holds the icon, which is also the favicon.
  publicDir: "../../assets",
  build: {
    rolldownOptions: {
      output: {
        // Split stable vendor runtimes out of the entry chunk and merge shared Base UI
        // micro-modules so index.html stops emitting dozens of sub-kilobyte modulepreloads.
        codeSplitting: {
          minSize: 15_000,
          groups: [
            { name: "react", test: /node_modules\/(react|react-dom|scheduler)\//, priority: 30 },
            // Only group Base UI internals shared across chunks so lazy widgets (Select, Slider, Popover) stay lazy.
            { name: "base-ui", test: /node_modules\/(@base-ui|@floating-ui)\//, minShareCount: 2, priority: 20 },
          ],
        },
      },
    },
  },
});
