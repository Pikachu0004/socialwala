"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Video,
} from "lucide-react";
import type { DailyBatch } from "@/lib/types";
import { auditCopy } from "@/lib/humanizer";
import {
  buildVideoProjectFromBatch,
  getTotalDuration,
  type VideoProject,
  type VideoScene,
  type VideoTheme,
  type VideoTrack,
} from "@/lib/video/types";
import {
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  buildSceneJsonDownload,
  downloadVideoBlob,
  exportVideoWebM,
  getActiveSceneAtTime,
  renderVideoFrame,
} from "@/lib/video/renderer";

interface VideoStudioProps {
  batch: DailyBatch;
  onNotify: (msg: string) => void;
}

const TRACK_OPTIONS: { id: VideoTrack; label: string }[] = [
  { id: "opportunity", label: "Opportunity" },
  { id: "tool", label: "Private Tool" },
  { id: "repo", label: "Free Repo" },
];

const THEME_OPTIONS: { id: VideoTheme; label: string; dot: string }[] = [
  { id: "cream", label: "Cream", dot: "bg-[#FAF8F5] border-[#D97757]" },
  { id: "obsidian", label: "Obsidian", dot: "bg-[#0E0F12] border-[#7CE2B2]" },
];

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export default function VideoStudio({ batch, onNotify }: VideoStudioProps) {
  const [track, setTrack] = useState<VideoTrack>("opportunity");
  const [project, setProject] = useState<VideoProject>(() =>
    buildVideoProjectFromBatch(batch, "opportunity")
  );
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [tagsDraft, setTagsDraft] = useState(() => project.youtubeTags.join(", "));
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const timeRef = useRef<number>(0);
  const lastBatchIdRef = useRef<string>(batch.id);

  useEffect(() => {
    timeRef.current = currentTime;
  }, [currentTime]);

  // Sync project only when batch ID changes
  useEffect(() => {
    if (lastBatchIdRef.current !== batch.id) {
      lastBatchIdRef.current = batch.id;
      const fresh = buildVideoProjectFromBatch(batch, track);
      setProject(fresh);
      setTagsDraft(fresh.youtubeTags.join(", "));
      setSelectedSceneIdx(0);
      setCurrentTime(0);
      setIsPlaying(false);
    }
  }, [batch, track]);

  const totalDuration = useMemo(() => getTotalDuration(project), [project]);

  const sceneStartTimes = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const scene of project.scenes) {
      starts.push(acc);
      acc += Math.max(1, scene.durationSeconds);
    }
    return starts;
  }, [project.scenes]);

  // Draw frame whenever project, time, or safe-zone toggle changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== VIDEO_WIDTH) canvas.width = VIDEO_WIDTH;
    if (canvas.height !== VIDEO_HEIGHT) canvas.height = VIDEO_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderVideoFrame(ctx, project, currentTime, { showSafeZones });
  }, [project, currentTime, showSafeZones]);

  // Smooth playback loop
  useEffect(() => {
    if (!isPlaying) {
      lastTsRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = now;
      }
      const dt = Math.min(0.1, (now - lastTsRef.current) / 1000);
      lastTsRef.current = now;

      const next = timeRef.current + dt;
      if (next >= totalDuration) {
        timeRef.current = 0;
        setCurrentTime(0);
        setIsPlaying(false);
        return;
      }

      timeRef.current = next;
      setCurrentTime(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, totalDuration]);

  // Keep active pill indicator synced when playing
  const activePlayScene = useMemo(
    () => getActiveSceneAtTime(project, currentTime).sceneIndex,
    [project, currentTime]
  );

  const selectedScene = project.scenes[selectedSceneIdx] || project.scenes[0];

  const sceneAudit = useMemo(
    () =>
      auditCopy(
        `${selectedScene.headline} ${selectedScene.body} ${selectedScene.spokenLine}`
      ),
    [selectedScene.headline, selectedScene.body, selectedScene.spokenLine]
  );

  const spokenWords = useMemo(
    () => countWords(selectedScene.spokenLine),
    [selectedScene.spokenLine]
  );

  const handleTrackSwitch = useCallback(
    (nextTrack: VideoTrack) => {
      setTrack(nextTrack);
      const fresh = buildVideoProjectFromBatch(batch, nextTrack);
      setProject((prev) => ({ ...fresh, theme: prev.theme }));
      setTagsDraft(fresh.youtubeTags.join(", "));
      setSelectedSceneIdx(0);
      setCurrentTime(0);
      setIsPlaying(false);
      onNotify(`Loaded ${TRACK_OPTIONS.find((t) => t.id === nextTrack)?.label} track`);
    },
    [batch, onNotify]
  );

  const handleThemeSwitch = useCallback((nextTheme: VideoTheme) => {
    setProject((prev) => ({ ...prev, theme: nextTheme }));
  }, []);

  const handleResetFromBatch = useCallback(() => {
    const fresh = buildVideoProjectFromBatch(batch, track);
    setProject(fresh);
    setTagsDraft(fresh.youtubeTags.join(", "));
    setSelectedSceneIdx(0);
    setCurrentTime(0);
    setIsPlaying(false);
    setExportError(null);
    onNotify("Reset video from today's batch");
  }, [batch, track, onNotify]);

  const updateScene = useCallback(
    (index: number, patch: Partial<Pick<VideoScene, "headline" | "body" | "spokenLine">>) => {
      setProject((prev) => ({
        ...prev,
        scenes: prev.scenes.map((s, i) => (i === index ? { ...s, ...patch } : s)),
      }));
    },
    []
  );

  const handleSelectScene = useCallback(
    (index: number) => {
      setSelectedSceneIdx(index);
      const jumpTime = sceneStartTimes[index] ?? 0;
      setCurrentTime(jumpTime + 0.35);
      setIsPlaying(false);
    },
    [sceneStartTimes]
  );

  const handleCopy = useCallback(
    async (key: string, text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        onNotify(`Copied ${label}`);
        setTimeout(() => setCopiedKey(null), 1600);
      } catch {
        onNotify("Clipboard permission blocked");
      }
    },
    [onNotify]
  );

  const handleExportWebM = async () => {
    setIsPlaying(false);
    setExportError(null);
    setExporting(true);
    setExportPct(0);
    try {
      const result = await exportVideoWebM(project, (pct) => setExportPct(pct));
      downloadVideoBlob(result.blob, result.filename);
      onNotify(`Exported ${result.filename}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "WebM export failed.";
      setExportError(msg);
      onNotify(msg);
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = () => {
    const bundle = buildSceneJsonDownload(project);
    bundle.download();
    onNotify(`Downloaded ${bundle.filename}`);
  };

  const titleLen = project.youtubeTitle.length;
  const parsedTags = tagsDraft
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4">
      {/* Preset Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1f2a40] bg-[#111827] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white mr-1">
            <Video className="h-4 w-4 text-indigo-400" />
            9:16 Studio
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-[#243047] bg-[#0b0f19] p-1">
            {TRACK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTrackSwitch(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  track === opt.id
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#243047] bg-[#0b0f19] p-1">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleThemeSwitch(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  project.theme === opt.id
                    ? "bg-slate-800 text-white border border-slate-600/60"
                    : "text-slate-400 hover:text-slate-200 border border-transparent"
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full border ${opt.dot}`} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetFromBatch}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#2a3856] bg-[#0b0f19] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1a2234] transition"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset from Today&apos;s Batch
        </button>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Live 9:16 Preview */}
        <div className="lg:col-span-5 flex flex-col items-center gap-3 rounded-2xl border border-[#1f2a40] bg-[#111827] p-4">
          <div className="w-full max-w-[250px] sm:max-w-[320px] aspect-[9/16] overflow-hidden rounded-2xl border border-[#2a3856] bg-black shadow-2xl">
            <canvas
              ref={canvasRef}
              width={VIDEO_WIDTH}
              height={VIDEO_HEIGHT}
              className="h-full w-full block object-contain"
            />
          </div>

          {/* Scrubber with Scene Markers */}
          <div className="w-full max-w-[250px] sm:max-w-[320px] space-y-2">
            <div className="relative flex items-center">
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.05}
                value={currentTime}
                aria-label="Video timeline scrubber"
                onChange={(e) => {
                  setIsPlaying(false);
                  const val = parseFloat(e.target.value);
                  setCurrentTime(val);
                  const idx = getActiveSceneAtTime(project, val).sceneIndex;
                  setSelectedSceneIdx(idx);
                }}
                className="w-full accent-indigo-500 cursor-pointer h-1.5 rounded-lg bg-[#243047]"
              />
            </div>

            {/* Scene marker ticks */}
            <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
              <span>{currentTime.toFixed(1)}s</span>
              <div className="flex items-center gap-1">
                {project.scenes.map((sc, i) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScene(i)}
                    className={`rounded px-1.5 py-0.5 transition ${
                      activePlayScene === i
                        ? "bg-indigo-500/30 text-indigo-200 font-bold"
                        : "bg-[#0b0f19] text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <span>{totalDuration.toFixed(0)}s</span>
            </div>

            {/* Playback & Safe Zone Controls */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (currentTime >= totalDuration - 0.1) setCurrentTime(0);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? "Pause" : "Play Preview"}
              </button>

              <button
                type="button"
                onClick={() => setShowSafeZones((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  showSafeZones
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-[#2a3856] bg-[#0b0f19] text-slate-300 hover:bg-[#1a2234]"
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Safe Zones
              </button>
            </div>
          </div>
        </div>

        {/* Right: Scene Editor, Metadata Pack, Dual Export */}
        <div className="lg:col-span-7 space-y-4">
          {/* 5-Pill Scene Editor */}
          <section className="rounded-2xl border border-[#1f2a40] bg-[#111827] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {project.scenes.map((sc, idx) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScene(idx)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      selectedSceneIdx === idx
                        ? "bg-indigo-600 text-white shadow"
                        : "bg-[#0b0f19] text-slate-400 border border-[#243047] hover:text-slate-200"
                    }`}
                  >
                    <span>{idx + 1}</span>
                    <span className="hidden sm:inline text-[10px] opacity-80">{sc.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="rounded-md bg-[#0b0f19] border border-[#243047] px-2 py-0.5 text-[10px] font-mono text-slate-300">
                  {spokenWords} words · {selectedScene.durationSeconds}s
                </span>
                <span
                  title={
                    sceneAudit.clean
                      ? "No banned AI phrases detected"
                      : `Flagged: ${sceneAudit.flagged.join(", ")}`
                  }
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                    sceneAudit.clean
                      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                  }`}
                >
                  {sceneAudit.clean ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  {sceneAudit.clean ? "Human" : `${sceneAudit.flagged.length} flag`}
                </span>
              </div>
            </div>

            {!sceneAudit.clean && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                Avoid AI clichés: <strong>{sceneAudit.flagged.join(", ")}</strong>
              </div>
            )}

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Headline
                </span>
                <input
                  type="text"
                  value={selectedScene.headline}
                  onChange={(e) => updateScene(selectedSceneIdx, { headline: e.target.value })}
                  className="w-full rounded-xl border border-[#243047] bg-[#0b0f19] px-3 py-2 text-sm text-white focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Card Body
                </span>
                <textarea
                  rows={2}
                  value={selectedScene.body}
                  onChange={(e) => updateScene(selectedSceneIdx, { body: e.target.value })}
                  className="w-full rounded-xl border border-[#243047] bg-[#0b0f19] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Spoken Line (Animated Captions + Edge-TTS)
                </span>
                <textarea
                  rows={2}
                  value={selectedScene.spokenLine}
                  onChange={(e) => updateScene(selectedSceneIdx, { spokenLine: e.target.value })}
                  className="w-full rounded-xl border border-[#243047] bg-[#0b0f19] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-indigo-500/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </label>
            </div>
          </section>

          {/* Metadata Pack */}
          <section className="rounded-2xl border border-[#1f2a40] bg-[#111827] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                Metadata Pack (Shorts &amp; Reels)
              </h3>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    "all-meta",
                    `TITLE:\n${project.youtubeTitle}\n\nTAGS:\n${tagsDraft}\n\nIG CAPTION:\n${project.igCaption}`,
                    "full metadata pack"
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#2a3856] bg-[#0b0f19] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-[#1a2234]"
              >
                {copiedKey === "all-meta" ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy All
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">YouTube Shorts Title</span>
                <span className={titleLen > 60 ? "text-rose-400 font-semibold" : "text-slate-500"}>
                  {titleLen}/60
                </span>
              </div>
              <input
                type="text"
                value={project.youtubeTitle}
                onChange={(e) =>
                  setProject((prev) => ({ ...prev, youtubeTitle: e.target.value }))
                }
                className="w-full rounded-xl border border-[#243047] bg-[#0b0f19] px-3 py-2 text-xs text-white focus:border-cyan-500/50 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">Tags (comma-ready)</span>
                <button
                  type="button"
                  onClick={() => handleCopy("tags", tagsDraft, "tags")}
                  className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                >
                  {copiedKey === "tags" ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
              </div>
              <input
                type="text"
                value={tagsDraft}
                onChange={(e) => {
                  const raw = e.target.value;
                  setTagsDraft(raw);
                  setProject((prev) => ({
                    ...prev,
                    youtubeTags: raw
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean),
                  }));
                }}
                className="w-full rounded-xl border border-[#243047] bg-[#0b0f19] px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500/50 focus:outline-none"
              />
              <p className="text-[10px] text-slate-500">{parsedTags.length} tags ready</p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400 font-medium">IG Reels Caption</span>
                <button
                  type="button"
                  onClick={() => handleCopy("ig", project.igCaption, "IG caption")}
                  className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                >
                  {copiedKey === "ig" ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
              </div>
              <textarea
                rows={4}
                value={project.igCaption}
                onChange={(e) =>
                  setProject((prev) => ({ ...prev, igCaption: e.target.value }))
                }
                className="w-full rounded-xl border border-[#243047] bg-[#0b0f19] p-2.5 text-xs leading-relaxed text-slate-200 focus:border-cyan-500/50 focus:outline-none"
              />
            </div>
          </section>

          {/* Dual Export Bar */}
          <section className="rounded-2xl border border-[#1f2a40] bg-[#111827] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportWebM}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 disabled:opacity-60 transition"
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {exporting ? `Rendering WebM… ${exportPct}%` : "Export Video (WebM)"}
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2a3856] bg-[#0b0f19] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#1a2234] disabled:opacity-50 transition"
              >
                <FileJson className="h-4 w-4 text-cyan-300" />
                Export Scene JSON
              </button>
            </div>

            {exporting && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0b0f19]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-150"
                  style={{ width: `${exportPct}%` }}
                />
              </div>
            )}

            {exportError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                {exportError}
              </div>
            )}

            <p className="text-[11px] text-slate-400">
              Need an H.264 MP4 with free Edge-TTS voiceover? Upload the Scene JSON to{" "}
              <code className="rounded bg-[#0b0f19] px-1.5 py-0.5 text-[10px] text-cyan-300">
                .github/workflows/render-video.yml
              </code>{" "}
              (zero paid APIs, Ubuntu free runner).
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
