# BenchBuddy v2

A browser workbench for inspecting breadboard circuits. The three SVG bench presets and deterministic diagnostic engine work without an API key or database. Camera access is optional; a configured vision provider enables live-frame analysis.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Select a bench preset, switch between the raw V1 and enhanced V2 pipelines, expand detected parts for pinouts, and export a Markdown debug report. The camera button requests browser camera permission. Press **Space** to freeze the camera and **Enter** to scan.

To analyze live frames, copy `.env.example` to `.env.local`, add either `GOOGLE_API_KEY` or `OPENAI_API_KEY`, then restart the dev server. Google Gemini is preferred when both keys are present. No credentials are needed for preset simulations.

## Included

- Next.js 15 App Router and TypeScript, styled as a responsive hardware workbench.
- Client-side canvas capture, grayscale luminance normalization, unsharp masking, contrast stretch, and a higher-resolution center crop for V2.
- Optional Gemini 2.5 Flash and GPT-4o vision backends with JSON response parsing.
- Browser speech recognition and spoken summaries, plus synthesized scan, click, and fault sounds.
- Three vector circuit scenes with normalized demo component boxes, health status, diagnostics, and probe instructions.

## Configuration

See `.env.example`. The app does not use an external database or load external image/font assets.
