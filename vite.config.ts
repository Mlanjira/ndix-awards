import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { defineConfig, type PluginOption, type UserConfig } from "vite";

export default defineConfig(async ({ command }): Promise<UserConfig> => {
  const plugins: PluginOption[] = [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Keep server-only code (e.g. the Appwrite admin client) out of the
      // client bundle — importing it from client code is a build error.
      importProtection: {
        behavior: "error",
        client: {
          files: ["**/server/**"],
          specifiers: ["server-only"],
        },
      },
    }),
    viteReact(),
  ];

  // Nitro only wires up a production server target — dev doesn't need it.
  if (command === "build") {
    const { nitro } = await import("nitro/vite");
    plugins.push(
      nitro({
        // Vercel sets VERCEL=1 during its builds, so it gets the "vercel"
        // preset automatically. Everywhere else defaults to a Node server so
        // `node .output/server/index.mjs` just works.
        // Override with NITRO_PRESET=<preset> for another target
        // (e.g. "cloudflare-module", "netlify").
        preset: process.env["NITRO_PRESET"] || (process.env["VERCEL"] ? "vercel" : "node-server"),
      }),
    );
  }

  return {
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
    },
    plugins,
    server: {
      host: true,
      port: 8080,
    },
  };
});
