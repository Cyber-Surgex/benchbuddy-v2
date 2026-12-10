# BenchBuddy

BenchBuddy is a browser-based circuit-debugging copilot for breadboards and common microcontroller projects. It identifies visible parts, surfaces wiring and polarity issues, shows pinouts and meter-probe instructions, and lets builders compare a raw camera pass with an enhanced image pipeline. Three built-in benches make the prototype usable without hardware, credentials, or a database.

## Features

- Interactive 555 timer, ESP32 ultrasonic, and LM358 amplifier benches with selectable component overlays and pinouts.
- Optional webcam capture and JPEG/PNG/WebP upload, including drag-and-drop.
- Local V1 raw capture and V2 contrast normalization, unsharp masking, and a higher-resolution detail crop.
- Deterministic sample diagnostics with formula-backed 555 timing, voltage-divider, and amplifier-gain answers.
- Optional Gemini 2.5 Flash or GPT-4o vision analysis, with Gemini preferred and OpenAI fallback when both keys are set.
- Spoken summaries, browser speech recognition when available, synthesized audio cues, and Markdown debug-report export.
- Responsive dark workbench, live detection overlays, comparison inspector, and keyboard shortcuts.

## Architecture

```text
Browser workbench
  ├─ SVG sample bench ──> deterministic local diagnostics and Q&A
  ├─ camera / photo ────> Canvas V1 or V2 processing ────┐
  ├─ voice / typed Q&A ───────────────────────────────────┤
  └─ overlay + inspector + report                         │
                                                          v
                                             POST /api/analyze
                                               ├─ Gemini 2.5 Flash
                                               ├─ OpenAI GPT-4o fallback
                                               └─ simulation response
```

The client owns image capture and enhancement. The API validates requests, rate-limits by IP, normalizes provider output, and keeps API credentials on the server. Sample circuits and their demo results are source-controlled; no database or external image assets are required.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Choose one of the sample benches or select the camera/upload button. API keys are optional for the presets.

For live vision, copy `.env.example` to `.env.local`, add one or both provider keys, and restart the server. Keys remain server-side.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `GOOGLE_API_KEY` | empty | Gemini vision; preferred if both provider keys are present |
| `OPENAI_API_KEY` | empty | GPT-4o vision and Gemini failure fallback |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model name |
| `OPENAI_MODEL` | `gpt-4o` | OpenAI model name |
| `RATE_LIMIT_MAX` | `20` | Requests allowed per client IP in a rate window |
| `RATE_LIMIT_WINDOW_SEC` | `600` | Rate-limit window length in seconds |

Live frames are limited to 6 MB of base64 image data per image. The in-memory IP limiter resets when the server restarts and is intended for this prototype, not a multi-instance deployment.

## Testing and iteration

V1 keeps a quick, full-frame capture at up to 640 px wide and JPEG quality 65%. Small text, LED orientation marks, and shadowed breadboard rows can be difficult to read at that size. V2 captures up to 1280 px, applies luminance normalization, a blended 3×3 unsharp mask, 1.22× contrast stretching, and sends a higher-resolution center crop for detail inspection. Both paths now report measured resolution, edge score, contrast ranges, image bytes, and per-pipeline API latency when available.

The built-in circuit results are deterministic simulation data. They demonstrate the interface and diagnostics, not measured model accuracy. For a real photo-set evaluation, follow [eval/README.md](eval/README.md), populate `eval/photos/` and `eval/truth.json`, configure a vision key, then run:

```bash
npm run eval
```

The script records V1/V2 API responses and match counts in [eval/results.md](eval/results.md). The script submits original photo bytes with each pipeline flag; it does not reproduce the browser Canvas V2 enhancement. For an apples-to-apples DSP evaluation, capture the V2 processed image in the browser and use that image as the V2 input. No result table is claimed until real images and ground truth are supplied.

Run the production checks with:

```bash
npx tsc --noEmit
npm run build
```

## Keyboard shortcuts

- **Space** — freeze or resume a live camera view.
- **Enter** — run a scan when focus is outside an input, button, or link.
- **Hold V** — push-to-talk where browser speech recognition is available.

## Known limitations

- Simulation results are pre-baked for the three sample benches. Simulation Q&A uses component, pin, and diagnostic data from those presets.
- Live vision needs `GOOGLE_API_KEY` or `OPENAI_API_KEY`. Without a key, uploaded/camera images still show real V1/V2 previews and image metrics, while the API clearly reports that live vision is unavailable.
- Speech recognition depends on browser support and may require a secure context (HTTPS or localhost). Text input remains available.
- The API rate limiter is in-memory and not shared across server instances.
- V2's detail crop is centered; it is not an object-tracking or OCR detector. Provider detections should be checked against the image before changing a powered circuit.
- A saved Markdown report embeds the image data URL and can be large for high-resolution photos.

## Deploy to Vercel

1. Push this project to a Git provider and import it in Vercel.
2. Set `GOOGLE_API_KEY` and/or `OPENAI_API_KEY` in the Vercel project environment settings. Add model or rate-limit overrides only if needed.
3. Deploy with the default Next.js build settings. No database or external image-storage service is required.
4. Test camera access over the deployed HTTPS URL and verify the chosen model keys and usage limits.

## Credits

Built with Next.js 15, React 19, TypeScript, Lucide, the Google Gemini API, and the OpenAI API. The three circuit-bench SVG illustrations are original project assets.
