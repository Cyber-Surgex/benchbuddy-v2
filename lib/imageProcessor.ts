type Source = HTMLVideoElement | HTMLImageElement;
export type ProcessedFrame = { enhancedDataUrl: string; focusDataUrl: string; metrics: { contrastGain: string; sharpnessScore: number; resolution: string } };
function canvasFor(source: Source, maxWidth: number) {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!width || !height) throw new Error("Frame is not ready yet");
  const scale = Math.min(1, maxWidth / width), w = Math.round(width * scale), h = Math.round(height * scale);
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true }); if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(source, 0, 0, w, h); return { canvas, ctx, w, h };
}
export function processForV1(source: Source): string {
  const { canvas } = canvasFor(source, 640); return canvas.toDataURL("image/jpeg", 0.65);
}
export function processForV2(source: Source): ProcessedFrame {
  const { canvas, ctx, w, h } = canvasFor(source, 1280), image = ctx.getImageData(0, 0, w, h), data = image.data;
  const gray = new Float32Array(w * h); let min = 255, max = 0, edge = 0, edgeCount = 0;
  for (let i = 0; i < w * h; i++) { const p = i * 4; const y = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]; gray[i] = y; min = Math.min(min, y); max = Math.max(max, y); }
  const out = new Uint8ClampedArray(data.length), stretch = max > min ? 255 / (max - min) * 1.22 : 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let blur = 5 * gray[i];
    if (x) blur -= gray[i - 1]; if (x + 1 < w) blur -= gray[i + 1]; if (y) blur -= gray[i - w]; if (y + 1 < h) blur -= gray[i + w];
    const sharpened = gray[i] + (blur - gray[i]) * 0.45, normalized = Math.max(0, Math.min(255, (sharpened - min) * stretch));
    const p = i * 4; out[p] = out[p + 1] = out[p + 2] = normalized; out[p + 3] = 255;
    if (x && y) { edge += Math.abs(gray[i] - gray[i - 1]) + Math.abs(gray[i] - gray[i - w]); edgeCount += 2; }
  }
  image.data.set(out); ctx.putImageData(image, 0, 0);
  // Stage two: create a higher-resolution center crop for small package text and lead detail.
  const cropW = Math.round(w * 0.72), cropH = Math.round(h * 0.72), cropX = Math.round((w - cropW) / 2), cropY = Math.round((h - cropH) / 2);
  const focus = document.createElement("canvas"); focus.width = Math.min(1280, Math.round(cropW * 1.35)); focus.height = Math.round(focus.width * cropH / cropW);
  const focusCtx = focus.getContext("2d"); if (!focusCtx) throw new Error("Canvas unavailable");
  focusCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, focus.width, focus.height);
  return { enhancedDataUrl: canvas.toDataURL("image/jpeg", 0.9), focusDataUrl: focus.toDataURL("image/jpeg", 0.88), metrics: { contrastGain: `${Math.max(1, max - min).toFixed(0)} → ${Math.min(255, (max - min) * 1.22).toFixed(0)}`, sharpnessScore: edgeCount ? Math.round(edge / edgeCount) : 0, resolution: `${w} × ${h}` } };
}
