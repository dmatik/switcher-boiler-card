import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const isProduction = process.env.NODE_ENV === "production";
const isWatch = process.argv.includes("--watch") || process.argv.includes("-w");

function serveDistPlugin(distDir: string, port = 4000): Plugin {
  let server: http.Server | undefined;

  return {
    name: "serve-dist",
    buildStart() {
      if (!this.meta.watchMode || server) return;

      const resolvedDist = path.resolve(distDir);
      const mimeTypes: Record<string, string> = {
        ".js": "application/javascript; charset=utf-8",
        ".map": "application/json; charset=utf-8",
      };

      server = http.createServer((req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cache-Control", "no-cache");

        const urlPath = (req.url || "/").split("?")[0];
        const relPath = urlPath.replace(/^\/+/, "");
        const filePath = path.resolve(resolvedDist, relPath);

        if (
          !filePath.startsWith(resolvedDist + path.sep) ||
          !fs.existsSync(filePath) ||
          fs.statSync(filePath).isDirectory()
        ) {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end("Not Found");
          return;
        }

        const ext = path.extname(filePath);
        res.writeHead(200, {
          "Content-Type": mimeTypes[ext] || "application/octet-stream",
        });
        fs.createReadStream(filePath).pipe(res);
      });

      server.listen(port, "0.0.0.0", () => {
        console.log(`Serving ${distDir} on http://0.0.0.0:${port}`);
      });
    },
  };
}

export default defineConfig({
  plugins: [serveDistPlugin("dist", 4000)],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2017",
    sourcemap: !isProduction,
    minify: !isWatch,
    lib: {
      entry: "src/main.ts",
      formats: ["es"],
      fileName: () => "switcher-boiler-card.js",
    },
    rolldownOptions: {
      output: {
        codeSplitting: false,
      },
    },
  },
  test: {
    environment: "happy-dom",
    include: ["tests/unit/**/*.test.ts"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/types.ts", "src/main.ts"],
    },
  },
});
