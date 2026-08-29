import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  buildRequestBody,
  parseDiagnosis,
  resolveAiProvider,
  type Diagnosis,
} from "./plant-doctor.server";

const InputSchema = z.object({
  dataUrl: z.string().min(32).startsWith("data:image/"),
  plantHint: z.string().trim().max(60).optional(),
});

export const diagnosePlant = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<Diagnosis> => {
    const provider = resolveAiProvider({
      GEMINI_API_KEY: process.env["GEMINI_API_KEY"],
      LOVABLE_API_KEY: process.env["LOVABLE_API_KEY"],
      GEMINI_MODEL: process.env["GEMINI_MODEL"],
    });
    if (!provider) throw new Error("AI is not configured yet.");

    const response = await fetch(provider.url, {
      method: "POST",
      headers: provider.headers,
      body: JSON.stringify(buildRequestBody(data.dataUrl, data.plantHint, provider.model)),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      if (response.status === 429) throw new Error("Too many scans right now — try again shortly.");
      if (response.status === 402)
        throw new Error("AI credits are used up. Add credits to keep scanning.");
      throw new Error(`Diagnosis failed (${response.status}). ${detail.slice(0, 160)}`);
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = payload.choices?.[0]?.message?.content ?? "";
    if (!text) throw new Error("The AI returned an empty reading. Try another photo.");

    return parseDiagnosis(text);
  });
