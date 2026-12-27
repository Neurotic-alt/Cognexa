// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";

// Published builds have shipped without the backend address, which left sign-in broken.
// Fill in this project's public address only when neither the environment nor .env provides one.
// (Public values only.)
const PUBLIC_BACKEND_URL = "https://giexklqnmidpbprflfbl.supabase.co";
const fileEnv = loadEnv("production", process.cwd(), "VITE_");
if (!process.env["VITE_SUPABASE_URL"] && !fileEnv["VITE_SUPABASE_URL"]) {
  process.env["VITE_SUPABASE_URL"] = PUBLIC_BACKEND_URL;
}
// Publishable (anon) key: public by design and safe in browser code. Never put a service-role key here.
const PUBLIC_BACKEND_KEY = "sb_publishable_wX6DA9FF20C7XaR3K7JBCg_ZPZ8CD8-";
if (!process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] && !fileEnv["VITE_SUPABASE_PUBLISHABLE_KEY"]) {
  process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] = PUBLIC_BACKEND_KEY;
}

process.env["VITE_COGNEXA_RELEASE"] = String(Date.now());
export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
