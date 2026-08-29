import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import samplePothos from "@/assets/sample-pothos.jpg";
import sampleMonstera from "@/assets/sample-monstera.jpg";
import sampleTomato from "@/assets/sample-tomato.jpg";
import { fileToDataUrl, urlToDataUrl } from "@/lib/image-utils";
import { diagnosePlant } from "@/lib/plant-doctor.functions";
import type { Diagnosis } from "@/lib/plant-doctor.server";
import { buildReportText, downloadReport, reportFileName } from "@/lib/report";
import {
  dueLabel,
  loadReminders,
  makeReminder,
  saveReminders,
  snooze,
  type Reminder,
} from "@/lib/reminders";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PlantDoctor — Snap a leaf, get a diagnosis" },
      {
        name: "description",
        content:
          "Upload a photo of your plant. PlantDoctor names the trouble, rates the severity and hands you a simple 3-step treatment plan. No signup.",
      },
      { property: "og:title", content: "PlantDoctor — Snap a leaf, get a diagnosis" },
      {
        property: "og:description",
        content:
          "Upload a photo of your plant and get an instant diagnosis plus a plain-language care plan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlantDoctorPage,
});

type Scan = {
  id: string;
  image: string;
  plant: string;
  issue: string;
  severity: Diagnosis["severity"];
  when: string;
};

const SAMPLES = [
  { src: sampleMonstera, label: "Monstera" },
  { src: sampleTomato, label: "Tomato" },
  { src: samplePothos, label: "Pothos" },
];

function PlantDoctorPage() {
  const runDiagnosis = useServerFn(diagnosePlant);
  const inputRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "scanning" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Diagnosis | null>(null);
  const [scans, setScans] = useState<Scan[]>([]);
  const [dragging, setDragging] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [hint, setHint] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [reminderNote, setReminderNote] = useState<string | null>(null);

  useEffect(() => setReminders(loadReminders()), []);

  function updateReminders(next: Reminder[]) {
    setReminders(next);
    saveReminders(next);
  }

  async function analyze(dataUrl: string, plantHint?: string) {
    setImage(dataUrl);
    setResult(null);
    setError(null);
    setFeedback(null);
    setShareNote(null);
    setReminderNote(null);
    setStatus("scanning");
    document.getElementById("bench")?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const diagnosis = await runDiagnosis({
        data: plantHint ? { dataUrl, plantHint } : { dataUrl },
      });
      setResult(diagnosis);
      setStatus("done");
      setShowHint(false);
      setScans((prev) =>
        [
          {
            id: `${Date.now()}`,
            image: dataUrl,
            plant: diagnosis.plant,
            issue: diagnosis.issue,
            severity: diagnosis.severity,
            when: "just now",
          },
          ...prev,
        ].slice(0, 8),
      );
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("error");
      setError("That's not an image — try a photo of a leaf.");
      return;
    }
    setHint("");
    void analyze(await fileToDataUrl(file));
  }

  async function handleSample(src: string) {
    setHint("");
    void analyze(await urlToDataUrl(src));
  }

  function recheckWithHint() {
    const value = hint.trim();
    if (!value || !image) return;
    void analyze(image, value);
  }

  async function shareReport() {
    if (!result) return;
    const text = buildReportText(result);
    const nav: Navigator = navigator;
    try {
      if (typeof nav.share === "function") {
        await nav.share({ title: `PlantDoctor — ${result.plant}`, text });
        setShareNote("shared!");
        return;
      }
      await nav.clipboard.writeText(text);
      setShareNote("report copied to your clipboard");
    } catch {
      setShareNote("couldn't share — try saving it instead");
    }
  }

  function saveReport() {
    if (!result) return;
    downloadReport(buildReportText(result), reportFileName(result));
    setShareNote("saved to your downloads");
  }

  function addReminder(everyDays: number) {
    if (!result) return;
    const task = result.healthy
      ? "check the leaves & water"
      : (result.treatment[0]?.step ?? `treat ${result.issue}`);
    updateReminders([makeReminder(result.plant, task, everyDays), ...reminders].slice(0, 12));
    setReminderNote(`reminder set — every ${everyDays} days`);
  }

  const showBench = status !== "idle";


  return (
    <div className="min-h-screen bg-paper font-body text-ink selection:bg-riso/25">
      <header className="sticky top-0 z-20 border-b-2 border-ink bg-paper">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-2xl leading-none tracking-tight">PLANT</span>
            <span className="font-display text-2xl leading-none tracking-tight text-riso">
              DOCTOR
            </span>
          </div>
          <span className="hidden font-hand text-lg text-muted-foreground sm:block">
            your leaf, our guess
          </span>
          <span className="-rotate-2 rounded-sm border-2 border-ink px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em]">
            field bench · v0.3
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Hero + upload */}
        <section className="grid gap-6 pb-6 pt-8 sm:pt-10 lg:grid-cols-12">
          <div className="animate-[pd-rise_.5s_cubic-bezier(0.32,0.72,0,1)_both] lg:col-span-5">
            <p className="font-hand text-2xl leading-none text-clay">psst — got a sad leaf?</p>
            <h1 className="mt-2 text-balance font-display text-[3.2rem] leading-[0.9] tracking-tight sm:text-[4rem]">
              SNAP IT.
              <br />
              WE FIX IT.
            </h1>
            <p className="mt-4 max-w-[34ch] text-pretty text-muted-foreground">
              Drop a photo of your plant. We read the leaf, name the trouble, and hand you a simple
              plan. No jargon. No signup.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-sm border-2 border-ink bg-ink px-5 py-3 font-semibold text-paper transition-transform hover:-translate-y-[2px] hover:translate-x-[2px]"
              >
                Start a scan
              </button>
              <span className="font-hand text-xl">tap the leaf →</span>
            </div>

            <div className="mt-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                no plant nearby? try one
              </p>
              <div className="mt-2 flex gap-2">
                {SAMPLES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => void handleSample(sample.src)}
                    className="group rounded-sm border-2 border-ink p-1 transition-transform hover:-translate-y-[2px]"
                  >
                    <img
                      src={sample.src}
                      alt={`Sample ${sample.label} leaf`}
                      width={640}
                      height={640}
                      loading="lazy"
                      className="size-14 rounded-[2px] object-cover"
                    />
                    <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide">
                      {sample.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="animate-[pd-rise_.5s_cubic-bezier(0.32,0.72,0,1)_.08s_both] lg:col-span-7">
            <div className="grain relative rounded-md border-2 border-ink bg-paper p-1.5 text-ink/10">
              <span className="grain pointer-events-none absolute inset-0 opacity-40" />
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void handleFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => inputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
                }}
                className={`relative flex aspect-[16/10] cursor-pointer flex-col items-center justify-center rounded border-2 border-dashed border-ink text-center transition-colors ${
                  dragging ? "bg-riso/15" : "bg-paper/60"
                }`}
              >
                <div className="relative flex size-24 items-center justify-center rounded-full border-2 border-ink/30">
                  <div className="size-16 rounded-full border-2 border-ink/50" />
                  <span className="absolute -rotate-6 font-display text-3xl text-riso">Aa</span>
                </div>
                <p className="mt-4 font-display text-lg tracking-wide">DROP YOUR LEAF HERE</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  or{" "}
                  <span className="font-semibold text-ink underline decoration-clay decoration-2">
                    tap to open your camera
                  </span>
                </p>
                <span className="absolute left-3 top-3 -rotate-6 font-hand text-lg text-clay">
                  no signup
                </span>
              </div>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void handleFile(e.target.files?.[0])}
              />
            </div>
          </div>
        </section>

        {/* Bench: the photo being read */}
        {showBench && image && (
          <section id="bench" className="relative py-8">
            <div className="relative overflow-hidden rounded-md border-2 border-ink bg-ink">
              <img
                src={image}
                alt="Your uploaded plant"
                className="max-h-[420px] w-full object-cover"
              />
              {status === "scanning" && (
                <div
                  className="pointer-events-none absolute left-0 right-0 top-0 h-10 border-y-2 border-riso bg-riso/30"
                  style={{ animation: "pd-scan 1.8s cubic-bezier(0.32,0.72,0,1) infinite" }}
                />
              )}
              <span className="absolute left-3 top-3 -rotate-3 font-hand text-lg text-paper">
                {status === "scanning" ? "scanning…" : status === "error" ? "hmm…" : "read it"}
              </span>
              {result && (
                <div className="absolute bottom-3 left-3 rounded-sm border border-paper/30 bg-paper/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-paper">
                  confidence {result.confidence}%
                </div>
              )}
            </div>
            <span className="absolute -left-2 -top-3 hidden -rotate-[-3deg] font-hand text-2xl text-clay sm:block">
              look closely
            </span>
          </section>
        )}

        {status === "error" && (
          <div className="mb-8 rounded-md border-2 border-clay bg-clay/10 p-4">
            <p className="font-display text-lg tracking-wide">SOMETHING WENT SIDEWAYS</p>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          </div>
        )}

        {/* Verdict + treatment */}
        {result && (
          <section className="grid gap-6 py-4 lg:grid-cols-12">
            <div className="animate-[pd-rise_.5s_cubic-bezier(0.32,0.72,0,1)_.05s_both] lg:col-span-5">
              <div className="-rotate-1 rounded-md border-2 border-ink bg-paper p-5">
                <p className="font-hand text-xl text-muted-foreground">verdict</p>
                <h2 className="mt-1 font-display text-3xl leading-none tracking-tight">
                  {result.issue}
                </h2>
                <p className="mt-2 text-sm">
                  on <span className="font-semibold">{result.plant}</span>
                </p>

                {/* Verify plant type */}
                <div className="mt-3 border-t-2 border-dashed border-ink/30 pt-3">
                  {showHint ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={hint}
                        onChange={(e) => setHint(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && recheckWithHint()}
                        placeholder="e.g. Snake plant"
                        maxLength={60}
                        aria-label="Correct plant name"
                        className="min-w-0 flex-1 rounded-sm border-2 border-ink bg-paper px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-riso"
                      />
                      <button
                        type="button"
                        onClick={recheckWithHint}
                        disabled={!hint.trim() || status === "scanning"}
                        className="rounded-sm border-2 border-ink bg-ink px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-paper disabled:opacity-40"
                      >
                        Re-check
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowHint(false)}
                        className="text-xs text-muted-foreground underline"
                      >
                        cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowHint(true)}
                      className="font-hand text-lg text-clay underline decoration-dotted"
                    >
                      not a {result.plant.toLowerCase()}? tell us what it is →
                    </button>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <span
                    className={`-rotate-2 rounded-sm px-2 py-1 text-xs font-bold uppercase tracking-wide text-paper ${
                      result.healthy || result.severity === "mild" ? "bg-riso" : "bg-clay"
                    }`}
                  >
                    {result.healthy ? "healthy" : result.severity}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {result.confidence}% confident
                  </span>
                </div>
                <div className="mt-4">
                  <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    <span>confidence</span>
                    <span>{result.confidence}%</span>
                  </div>
                  <div className="mt-1 flex h-3 overflow-hidden rounded-sm border-2 border-ink">
                    <span style={{ width: `${result.confidence}%` }} className="bg-riso" />
                    <span className="flex-1 bg-clay" />
                  </div>
                </div>
                {result.summary && (
                  <p className="mt-4 text-sm text-muted-foreground">{result.summary}</p>
                )}
                <p className="mt-5 font-hand text-2xl leading-tight text-risodark">
                  “{result.quote}”
                </p>

                {/* Scan feedback */}
                <div className="mt-5 border-t-2 border-dashed border-ink/30 pt-4">
                  {feedback ? (
                    <p className="font-hand text-xl text-riso">
                      {feedback === "up"
                        ? "thanks — noted! happy growing 🌿"
                        : "thanks — tell us the plant above and we'll take another look."}
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                        was this right?
                      </span>
                      <button
                        type="button"
                        onClick={() => setFeedback("up")}
                        className="rounded-sm border-2 border-ink px-3 py-1 text-xs font-semibold transition-transform hover:-translate-y-[2px]"
                      >
                        👍 spot on
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFeedback("down");
                          setShowHint(true);
                        }}
                        className="rounded-sm border-2 border-ink px-3 py-1 text-xs font-semibold transition-transform hover:-translate-y-[2px]"
                      >
                        👎 way off
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>


            <div className="animate-[pd-rise_.5s_cubic-bezier(0.32,0.72,0,1)_.12s_both] lg:col-span-7">
              <div className="rounded-md border-2 border-ink bg-paper p-5">
                <h3 className="font-display text-xl tracking-wide">
                  TREATMENT — {result.treatment.length} STEPS
                </h3>
                <ol className="mt-3 space-y-3">
                  {result.treatment.map((step, i) => (
                    <li key={step.step} className="flex items-start gap-3">
                      <span className="font-display text-2xl leading-none text-riso">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <p className="pt-0.5 text-sm">
                        {step.step}{" "}
                        {step.timing && (
                          <span className="text-muted-foreground">— {step.timing}</span>
                        )}
                      </p>
                    </li>
                  ))}
                </ol>
                {result.careTip && (
                  <div className="mt-5 flex items-center gap-2 border-t-2 border-dashed border-ink/30 pt-4">
                    <span className="font-hand text-2xl text-clay">care tip →</span>
                    <p className="text-sm text-muted-foreground">{result.careTip}</p>
                  </div>
                )}
              </div>

              {/* Shareable report */}
              <div className="mt-6 rounded-md border-2 border-ink bg-paper p-5">
                <h3 className="font-display text-xl tracking-wide">TAKE IT WITH YOU</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send the whole report to a friend, or keep a copy for your notes.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void shareReport()}
                    className="rounded-sm border-2 border-ink bg-ink px-4 py-2 text-sm font-semibold text-paper transition-transform hover:-translate-y-[2px]"
                  >
                    Share report
                  </button>
                  <button
                    type="button"
                    onClick={saveReport}
                    className="rounded-sm border-2 border-ink px-4 py-2 text-sm font-semibold transition-transform hover:-translate-y-[2px]"
                  >
                    Save as text
                  </button>
                  {shareNote && <span className="font-hand text-lg text-riso">{shareNote}</span>}
                </div>
              </div>

              {/* Care reminders */}
              <div className="mt-6 rounded-md border-2 border-ink bg-paper p-5">
                <h3 className="font-display text-xl tracking-wide">CARE REMINDER</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Set a nudge to check on {result.plant.toLowerCase()} — saved on this device.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {[2, 3, 7].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => addReminder(days)}
                      className="rounded-sm border-2 border-ink px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-transform hover:-translate-y-[2px]"
                    >
                      every {days} days
                    </button>
                  ))}
                  {reminderNote && (
                    <span className="font-hand text-lg text-riso">{reminderNote}</span>
                  )}
                </div>
              </div>
            </div>

          </section>
        )}

        {/* Saved reminders */}
        {reminders.length > 0 && (
          <section className="py-6">
            <div className="mb-3 flex items-end justify-between">
              <h3 className="font-display text-xl tracking-wide">YOUR REMINDERS</h3>
              <span className="font-hand text-xl text-muted-foreground">don&apos;t forget them</span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {reminders.map((reminder) => (
                <li
                  key={reminder.id}
                  className="flex items-start justify-between gap-3 rounded-md border-2 border-ink bg-paper p-4"
                >
                  <div>
                    <p className="font-display text-lg leading-none tracking-wide">
                      {reminder.plant.toUpperCase()}
                    </p>
                    <p className="mt-1 text-sm">{reminder.task}</p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      every {reminder.everyDays} days · {dueLabel(reminder)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateReminders(
                          reminders.map((r) => (r.id === reminder.id ? snooze(r) : r)),
                        )
                      }
                      className="rounded-sm border-2 border-ink px-2 py-1 text-[10px] font-semibold uppercase tracking-wide"
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateReminders(reminders.filter((r) => r.id !== reminder.id))
                      }
                      className="rounded-sm border-2 border-clay px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-clay"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Recent scans */}
        {scans.length > 0 && (
          <section className="pb-10 pt-4">
            <div className="mb-3 flex items-end justify-between">
              <h3 className="font-display text-xl tracking-wide">RECENT SCANS</h3>
              <span className="font-hand text-xl text-muted-foreground">your little archive</span>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2">
              {scans.map((scan) => (
                <div
                  key={scan.id}
                  className="w-40 shrink-0 rounded-md border-2 border-ink bg-paper p-2"
                >
                  <img
                    src={scan.image}
                    alt={`${scan.plant} scan`}
                    className="aspect-square w-full rounded-sm object-cover"
                  />
                  <p className="mt-2 text-xs font-semibold leading-tight">
                    {scan.plant} — {scan.issue}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {scan.when} · {scan.severity}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t-2 border-ink">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <span className="font-display tracking-tight">
            PLANT<span className="text-riso">DOCTOR</span>
          </span>
          <span className="font-hand text-lg text-muted-foreground">
            made for the plant people — v0.3
          </span>
        </div>
      </footer>
    </div>
  );
}
