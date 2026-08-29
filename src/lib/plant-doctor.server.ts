export type Diagnosis = {
  plant: string;
  issue: string;
  healthy: boolean;
  severity: "mild" | "moderate" | "severe";
  confidence: number;
  summary: string;
  quote: string;
  treatment: { step: string; timing: string }[];
  careTip: string;
};

const SYSTEM_PROMPT = `You are PlantDoctor, a friendly plant pathologist for beginners.
Look at the photo and diagnose the plant.
Reply with ONLY a JSON object, no markdown fences, matching exactly:
{
  "plant": "common name of the plant, or 'Unknown plant'",
  "issue": "short name of the disease/problem, or 'Looks healthy'",
  "healthy": true|false,
  "severity": "mild"|"moderate"|"severe",
  "confidence": 0-100 integer,
  "summary": "one or two plain sentences explaining what you see",
  "quote": "a short warm one-line note of encouragement, lowercase, under 90 characters",
  "treatment": [{"step":"short action under 60 chars","timing":"e.g. 10 min / daily x5 / ongoing"}],
  "careTip": "one prevention tip under 120 characters"
}
Give 3 treatment steps. Use simple language, no jargon. If the image is not a plant, set plant to "Not a plant", issue to "No plant found", healthy false, confidence low, and explain kindly in summary.`;

/**
 * Chooses the AI provider from the environment.
 * - GEMINI_API_KEY set  -> call Google's Gemini API directly (works on Vercel, no Lovable Cloud)
 * - otherwise           -> call the Lovable AI Gateway
 */
export function resolveAiProvider(env: {
  GEMINI_API_KEY?: string | undefined;
  LOVABLE_API_KEY?: string | undefined;
  GEMINI_MODEL?: string | undefined;
}) {
  const geminiKey = env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return {
      name: "gemini" as const,
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${geminiKey}`,
      },
      model: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
    };
  }

  const lovableKey = env.LOVABLE_API_KEY?.trim();
  if (lovableKey) {
    return {
      name: "lovable" as const,
      url: "https://ai.gateway.lovable.dev/v1/chat/completions",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": lovableKey,
      },
      model: "google/gemini-3.7-flash",
    };
  }

  return null;
}

export function buildRequestBody(dataUrl: string, plantHint?: string, model?: string) {
  const hint = plantHint?.trim();
  return {
    model: model ?? "google/gemini-3.7-flash",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: hint
              ? `Diagnose this plant. The owner says the plant is "${hint}" — trust that unless the photo clearly contradicts it, and diagnose accordingly.`
              : "Diagnose this plant.",
          },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
  };
}


export function parseDiagnosis(raw: string): Diagnosis {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const json = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(json) as Partial<Diagnosis>;

  return {
    plant: parsed.plant ?? "Unknown plant",
    issue: parsed.issue ?? "Unclear",
    healthy: Boolean(parsed.healthy),
    severity:
      parsed.severity === "mild" || parsed.severity === "severe" ? parsed.severity : "moderate",
    confidence: Math.max(0, Math.min(100, Math.round(Number(parsed.confidence ?? 0)))),
    summary: parsed.summary ?? "",
    quote: parsed.quote ?? "give it light, air and a little patience.",
    treatment: (parsed.treatment ?? []).slice(0, 4).map((t) => ({
      step: String(t?.step ?? ""),
      timing: String(t?.timing ?? ""),
    })),
    careTip: parsed.careTip ?? "",
  };
}
