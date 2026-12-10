import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { demoAnalysis } from "@/lib/demoEngine";
import type { AnalysisResponse } from "@/types/bench";

export const runtime = "nodejs";
const schemaHint = `Return only JSON matching this shape: {"overall_status":"healthy|fault_detected|needs_closer_view","summary_speech":"...","components":[{"id":"...","name":"...","part_number_ocr":"...","category":"ic|resistor|capacitor|led|microcontroller|sensor|wire","box_2d":[ymin,xmin,ymax,xmax],"confidence":0.0,"status":"ok|warning|error","note":"...","pins":[{"pin_number":"...","label":"...","rail_type":"power|ground|signal|passive","description":"..."}]}],"diagnostics":[{"severity":"critical|warning|tip","title":"...","explanation":"...","suggested_fix":"...","probe_instruction":"..."}],"iteration_diff":{"v1_limitations":["..."],"v2_improvements":["..."]}}. Coordinates use 0-1000 normalized to the supplied image. Be cautious: report only visible evidence and request a closer view when needed.`;
function decodeImage(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!match) throw new Error("Expected a JPEG, PNG, or WebP data URL");
  return { mimeType: match[1], data: match[2] };
}
function parseJSON(text: string) {
  const clean = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  return JSON.parse(clean) as Omit<AnalysisResponse, "pipeline_version"|"provider"|"latency_ms">;
}
async function analyzeWithOpenAI(apiKey: string, imageUrl: string, focusImage: string | undefined, version: "v1"|"v2", instruction: string) {
  const client = new OpenAI({ apiKey });
  const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [{ type: "text", text: `${instruction}\nThe first image is the full enhanced frame for coordinate mapping. Any following image is a higher-resolution center crop from that frame for fine-detail inspection.` }, { type: "image_url", image_url: { url: imageUrl } }];
  if (version === "v2" && focusImage) content.push({ type: "image_url", image_url: { url: focusImage } });
  const response = await client.chat.completions.create({ model: "gpt-4o", response_format: { type: "json_object" }, messages: [{ role: "user", content }] });
  const text = response.choices[0]?.message.content;
  if (!text) throw new Error("OpenAI returned an empty response");
  return parseJSON(text);
}
export async function POST(request: NextRequest) {
  const started = Date.now();
  try {
    const body = await request.json() as { image?: string; focusImage?: string; sampleId?: string; pipelineVersion?: "v1"|"v2"; prompt?: string };
    const version = body.pipelineVersion === "v1" ? "v1" : "v2";
    const googleKey = process.env.GOOGLE_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;
    if (!body.image) {
      const result = demoAnalysis(body.sampleId ?? "timer", version);
      return NextResponse.json({ ...result, latency_ms: Date.now() - started });
    }
    const image = decodeImage(body.image);
    const instruction = `${schemaHint}\nUser request: ${body.prompt || "Identify components, check visible wiring and polarity, and suggest safe meter probes."}`;
    let result: ReturnType<typeof parseJSON>, provider: "gemini"|"openai";
    if (googleKey) {
      try {
        const client = new GoogleGenAI({ apiKey: googleKey });
        const parts = [{ text: `${instruction}\nThe first image is the full enhanced frame for coordinate mapping. Any following image is a higher-resolution center crop from that frame for fine-detail inspection.` }, { inlineData: { mimeType: image.mimeType, data: image.data } }];
        if (version === "v2" && body.focusImage) { const focus = decodeImage(body.focusImage); parts.push({ inlineData: { mimeType: focus.mimeType, data: focus.data } }); }
        const response = await client.models.generateContent({ model: "gemini-2.5-flash", contents: [{ role: "user", parts }] });
        if (!response.text) throw new Error("Gemini returned an empty response");
        result = parseJSON(response.text); provider = "gemini";
      } catch (geminiError) {
        if (!openaiKey) throw geminiError;
        result = await analyzeWithOpenAI(openaiKey, body.image, body.focusImage, version, instruction); provider = "openai";
      }
    } else if (openaiKey) {
      result = await analyzeWithOpenAI(openaiKey, body.image, body.focusImage, version, instruction); provider = "openai";
    } else {
      const simulation = demoAnalysis(body.sampleId ?? "timer", version);
      result = { overall_status: "needs_closer_view", summary_speech: "Live frame received. Add an API key for image analysis, or select a sample circuit for the full deterministic demo.", components: [], diagnostics: [{ severity: "tip", title: "Live vision needs an API key", explanation: "The browser camera and image enhancement are working, but no vision provider is configured.", suggested_fix: "Set GOOGLE_API_KEY or OPENAI_API_KEY in .env.local, then restart the dev server." }], iteration_diff: simulation.iteration_diff };
      return NextResponse.json({ ...result, pipeline_version: version, provider: "simulation", latency_ms: Date.now() - started } satisfies AnalysisResponse);
    }
    return NextResponse.json({ ...result, pipeline_version: version, provider, latency_ms: Date.now() - started } satisfies AnalysisResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
