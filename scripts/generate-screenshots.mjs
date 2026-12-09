import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const imagesDir = path.join(repoRoot, "images");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      const relPath =
        urlPath === "/" ? "tests/e2e/harness/screenshots.html" : urlPath.replace(/^\/+/, "");
      const filePath = path.resolve(repoRoot, relPath);

      if (!filePath.startsWith(repoRoot + path.sep)) {
        res.writeHead(403, { "Content-Type": "text/plain" });
        res.end("Forbidden");
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not Found");
        return;
      }

      const ext = path.extname(filePath);
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

async function waitForPaint(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

async function main() {
  fs.mkdirSync(imagesDir, { recursive: true });
  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/tests/e2e/harness/screenshots.html`;

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(baseUrl, { waitUntil: "networkidle" });

    const themes = [
      { name: "light", suffix: "" },
      { name: "dark", suffix: "_dark" },
    ];

    for (const theme of themes) {
      await page.evaluate((t) => window.__screenshots.setTheme(t), theme.name);

      // 1. Card screenshot
      await page.evaluate(() => window.__screenshots.mountCard());
      await waitForPaint(page);
      const cardPath = path.join(imagesDir, `switcher_boiler_card${theme.suffix}.png`);
      await page.locator("#stage").screenshot({
        path: cardPath,
        animations: "allow",
      });
      console.log(`Saved ${path.relative(repoRoot, cardPath)}`);

      // 2. UI Editor screenshot
      await page.evaluate(() => window.__screenshots.mountEditor());
      await waitForPaint(page);
      const editorPath = path.join(imagesDir, `switcher_editor${theme.suffix}.png`);
      await page.locator("#stage").screenshot({
        path: editorPath,
        animations: "allow",
      });
      console.log(`Saved ${path.relative(repoRoot, editorPath)}`);

      // 3. More-info popup screenshot
      await page.evaluate(() => window.__screenshots.mountPopup());
      await waitForPaint(page);
      const popupPath = path.join(imagesDir, `switcher_popup${theme.suffix}.png`);
      await page.locator("#stage").screenshot({
        path: popupPath,
        animations: "allow",
      });
      console.log(`Saved ${path.relative(repoRoot, popupPath)}`);
    }

    if (errors.length > 0) {
      throw new Error(`Console/page errors during screenshot capture:\n${errors.join("\n")}`);
    }
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
