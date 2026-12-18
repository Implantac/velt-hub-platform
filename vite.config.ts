// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { lucideDirectImports } from "./vite/lucide-direct-imports";
import { buildVersionPlugin } from "./vite/build-version";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    // Build-only: keeps ~1,900 unused icon modules out of the graph so the
    // production build fits in the deploy machine's memory.
    plugins: [lucideDirectImports(), buildVersionPlugin()],
    server: {
      // The app is developed in hosted preview environments where the origin is
      // not localhost (e.g. *.e2b.app). Vite blocks unknown hosts by default,
      // which silently breaks every preview URL.
      host: true,
      allowedHosts: true,
    },
  },
});
