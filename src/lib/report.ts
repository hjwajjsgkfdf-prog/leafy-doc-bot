import type { Diagnosis } from "./plant-doctor.server";

/** Plain-text report a user can copy, share or save. */
export function buildReportText(d: Diagnosis, when = new Date()): string {
  const lines = [
    "PLANTDOCTOR — LEAF REPORT",
    `Date: ${when.toLocaleString()}`,
    "",
    `Plant: ${d.plant}`,
    `Verdict: ${d.issue}`,
    `Status: ${d.healthy ? "healthy" : d.severity}`,
    `Confidence: ${d.confidence}%`,
    "",
    d.summary ? `What we see: ${d.summary}` : "",
    "",
    "Treatment plan:",
    ...d.treatment.map((t, i) => `  ${i + 1}. ${t.step}${t.timing ? ` — ${t.timing}` : ""}`),
    "",
    d.careTip ? `Care tip: ${d.careTip}` : "",
    "",
    "Made with PlantDoctor 🌱",
  ];
  return lines.filter((l) => l !== "").join("\n");
}

export function reportFileName(d: Diagnosis): string {
  const slug = `${d.plant}-${d.issue}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `plantdoctor-${slug || "report"}.txt`;
}

export function downloadReport(text: string, fileName: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
