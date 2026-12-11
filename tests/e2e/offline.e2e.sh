#!/usr/bin/env bash
set -euo pipefail

PORT="${E2E_PORT:-4173}"
RAW_BASE_PATH="${E2E_BASE_PATH:-/}"
# Normalize base path to always start and end with '/'
BASE_PATH="/${RAW_BASE_PATH#/}"
BASE_PATH="${BASE_PATH%/}/"
if [[ "${BASE_PATH}" == "//" ]]; then
  BASE_PATH="/"
fi
BASE_URL="http://127.0.0.1:${PORT}${BASE_PATH}"
SERVER_PID=""

cleanup() {
  playwright-cli close >/dev/null 2>&1 || true
  if [[ -n "${SERVER_PID}" ]]; then
    kill "${SERVER_PID}" >/dev/null 2>&1 || true
    wait "${SERVER_PID}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

if [[ ! -f "dist/index.html" ]]; then
  echo "[e2e] dist/index.html missing; run 'npm run build' first." >&2
  exit 1
fi

echo "[e2e] Starting static preview server for dist/ on ${BASE_URL}..."
E2E_PORT="${PORT}" E2E_NORMALIZED_BASE="${BASE_PATH}" node -e '
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve("dist");
const base = process.env.E2E_NORMALIZED_BASE || "/";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
};
const server = http.createServer((req, res) => {
  let reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
  if (base !== "/" && reqPath.startsWith(base)) {
    reqPath = "/" + reqPath.slice(base.length);
  } else if (base !== "/" && reqPath === base.slice(0, -1)) {
    reqPath = "/";
  }
  let filePath = path.join(root, reqPath === "/" ? "index.html" : reqPath);
  if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(root, "index.html");
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {"Content-Type": MIME[ext] || "application/octet-stream"});
  fs.createReadStream(filePath).pipe(res);
});
server.listen(Number(process.env.E2E_PORT || 4173), "127.0.0.1");
' &
SERVER_PID=$!

# Wait for server readiness
for _ in $(seq 1 30); do
  if curl -fsS "${BASE_URL}" >/dev/null 2>&1; then
    break
  fi
  sleep 0.2
done

mkdir -p .playwright-cli

echo "[e2e] Opening ${BASE_URL} in headless Chromium..."
playwright-cli open --browser=chromium "${BASE_URL}"

echo "[e2e] Waiting for Service Worker registration & precache, then testing full offline reload & interaction..."
playwright-cli run-code 'async (page) => {
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForSelector("header", { timeout: 15000 });

  // Wait for Service Worker to register and activate
  const swReady = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return { supported: false, active: false };
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error("SW ready timeout")), 15000)),
    ]);
    return { supported: true, active: Boolean(reg && reg.active) };
  });
  if (!swReady.supported || !swReady.active) {
    throw new Error("Service Worker did not become active: " + JSON.stringify(swReady));
  }

  // Reload once online so the active SW controls the document & warm lazy learn chunk
  await page.reload({ waitUntil: "networkidle" });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  if (!controlled) {
    throw new Error("Document is not controlled by Service Worker after reload");
  }

  await page.screenshot({ path: ".playwright-cli/e2e-online.png" });

  // Navigate to Belajar -> Flashcard SRS once so lazy chunk is verified before going offline
  await page.getByRole("button", { name: /^Belajar$/ }).first().click();
  await page.locator("[role=\"button\"][aria-label^=\"Balik kartu flashcard\"]").first().waitFor({ state: "visible", timeout: 15000 });

  // Switch context completely offline and reload the app from Service Worker cache!
  await page.context().setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("header", { timeout: 15000 });

  // Verify offline indicator renders and core Japanese UI works completely offline
  const bodyText = await page.locator("body").innerText();
  if (!bodyText.includes("N2 Jago")) {
    throw new Error("App title missing after offline reload");
  }

  // Navigate to Belajar -> flip SRS flashcard -> rate "Bagus" completely offline
  await page.getByRole("button", { name: /^Belajar$/ }).first().click();
  const flipBtn = page.locator("[role=\"button\"][aria-label^=\"Balik kartu flashcard\"]").first();
  await flipBtn.waitFor({ state: "visible", timeout: 15000 });
  await flipBtn.click();
  const goodBtn = page.getByRole("button", { name: /Bagus/i }).first();
  await goodBtn.waitFor({ state: "visible", timeout: 10000 });
  await goodBtn.click();

  await page.screenshot({ path: ".playwright-cli/e2e-offline.png" });

  // Verify lang="ja" is applied to Japanese content
  const jaCount = await page.locator("[lang=\"ja\"]").count();
  if (jaCount === 0) {
    throw new Error("Expected [lang=\"ja\"] elements on Japanese study screen, found 0");
  }

  if (pageErrors.length > 0) {
    throw new Error("Uncaught page errors during offline E2E: " + pageErrors.join(" | "));
  }

  console.log("E2E_PASS", JSON.stringify({ swReady, controlled, jaCount, pageErrors: pageErrors.length }));
}'

echo "[e2e] Offline PWA E2E passed!"
