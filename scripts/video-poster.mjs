/**
 * Extracts a poster frame from a local video using headless Chromium (no ffmpeg on
 * this machine). Usage: node scripts/video-poster.mjs public/hero/intro.mp4 public/hero/intro-poster.jpg [seconds]
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [, , input, output, at = "0.6"] = process.argv;
const data = readFileSync(input).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.setContent(
  `<video id="v" muted playsinline preload="auto" src="data:video/mp4;base64,${data}" style="width:100%;height:100%;object-fit:contain;background:#000"></video>`,
);
await page.evaluate(
  (t) =>
    new Promise((resolve, reject) => {
      const v = document.getElementById("v");
      v.addEventListener("loadedmetadata", () => {
        v.currentTime = Math.min(Number(t), Math.max(0, v.duration - 0.1));
      });
      v.addEventListener("seeked", () => resolve(null));
      v.addEventListener("error", () => reject(new Error("video error")));
    }),
  at,
);
const meta = await page.evaluate(() => {
  const v = document.getElementById("v");
  return { w: v.videoWidth, h: v.videoHeight, d: v.duration };
});
const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 1080, height: 1920 } });
await browser.close();
// Trim letterboxing to the video's aspect and export a compact JPEG poster.
const scale = Math.min(1080 / meta.w, 1920 / meta.h);
const w = Math.round(meta.w * scale), h = Math.round(meta.h * scale);
const left = Math.round((1080 - w) / 2), top = Math.round((1920 - h) / 2);
await sharp(png).extract({ left, top, width: w, height: h }).jpeg({ quality: 80, mozjpeg: true }).toFile(output);
console.log(`poster ${output} from ${input} @${at}s — video ${meta.w}x${meta.h}, ${meta.d.toFixed(1)}s`);
