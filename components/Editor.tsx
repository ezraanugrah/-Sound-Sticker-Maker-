"use client";

import { useEffect, useRef, useState } from "react";
import { Film, Music, Play, RotateCcw, Sparkles, Square, X } from "lucide-react";
import { encodeOpus, fitSound, loadAudio, playSound, renderSound, SOUND_MIN_SECONDS, stopFile, stopSound, type AudioSource, type SoundSettings } from "@/lib/audio";
import { blobOf } from "@/lib/bridge";
import { CLIP_MAX_SECONDS, FRAME_RATES, framePlan, seriesPlan, speedPlan, TARGETS } from "@/lib/limits";
import { encodeSticker, LOW_QUALITY } from "@/lib/sticker";
import type { PackRecord } from "@/lib/store";
import { t } from "@/lib/strings";
import { checkSound, checkSticker, type SoundFacts, type StickerFacts } from "@/lib/validate";
import { captureFrames, DEFAULT_CROP, loadVideo, MAX_ZOOM, whyNot, type Crop, type VideoSource } from "@/lib/video";
import ClipPicker from "./ClipPicker";
import ResultPanel from "./ResultPanel";
import VideoStage from "./VideoStage";
import Waveform from "./Waveform";
import { useDebounced } from "./hooks";
import { Button, Card, FilePicker, More, Notice, ProgressBar, SliderRow, StepTitle } from "./ui";

/** One finished sticker: the picture, its sound if it has one, and what the rule check found. */
export type DraftPart = {
  image: Blob;
  sound: Blob | null;
  sticker: StickerFacts;
  soundFacts: SoundFacts | null;
  problems: string[];
  lowQuality: boolean;
};

/** What was created but not saved yet: one sticker, or the stickers a long clip was cut into, in order. */
export type Draft = { id: number; parts: DraftPart[]; suggestedName: string };

const tenthDown = (seconds: number) => Math.floor(seconds * 10 + 1e-6) / 10;

type FrameRate = "auto" | number;

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function Editor({
  active,
  canWebp,
  canOpus,
  packs,
  onSaved,
  onOpenPack,
}: {
  /** False while another tab is shown: previews stop, but the work is kept. */
  active: boolean;
  canWebp: boolean;
  canOpus: boolean;
  packs: PackRecord[];
  onSaved: () => void;
  onOpenPack: (packId: string) => void;
}) {
  const [video, setVideo] = useState<VideoSource | null>(null);
  const [audio, setAudio] = useState<AudioSource | null>(null);
  const [opening, setOpening] = useState<"video" | "audio" | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>(DEFAULT_CROP);
  const [clip, setClip] = useState({ start: 0, length: 1 });
  const [frameRate, setFrameRate] = useState<FrameRate>("auto");
  // What a clip longer than one sticker becomes: several stickers in a row, or one sticker that plays it faster.
  const [longMode, setLongMode] = useState<"series" | "speed">("series");
  const [sound, setSound] = useState<SoundSettings>({ start: 0, length: 1, delay: 0, volume: 1 });
  // True until the user sets the sound's length themself: until then the sound is as long as the video clip.
  const [follow, setFollow] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [restart, setRestart] = useState(0);
  const [work, setWork] = useState<{ label: string; value: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resultBox = useRef<HTMLDivElement>(null);
  const videoUrl = useRef<string | null>(null);
  // The preview's own player: the sticker's pictures are taken from it.
  const player = useRef<HTMLVideoElement>(null);

  // A clip longer than one sticker may last becomes several stickers in a row.
  const series = seriesPlan(clip.length);
  const long = series.parts > 1;
  const sped = long && longMode === "speed";
  const many = long && !sped;
  const plan = sped ? speedPlan(clip.length, frameRate) : { ...framePlan(series.partSeconds, frameRate), sampleFps: null, speed: 1 };
  // One sticker holds up to 10 s of sound whatever the clip's length; a row of stickers holds as much as the clip lasts.
  const soundRoom = many ? clip.length : TARGETS.clipSeconds;
  const snd = audio ? fitSound(sound, audio.duration, soundRoom, follow ? (video ? clip.length : 5) : null) : sound;
  const soundOn = audio !== null && canOpus;

  // While sliders move, the preview restarts only once they settle.
  const settled = useDebounced(`${snd.start}|${snd.length}|${snd.delay}|${snd.volume}|${clip.start}|${clip.length}`, 250);

  useEffect(() => {
    if (!playing) return;
    if (audio) playSound(renderSound(audio, snd, { offset: 0, length: soundRoom }), () => !video && setPlaying(false));
    return stopSound;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, restart, settled, audio, video]);

  useEffect(() => {
    if (!active) setPlaying(false);
  }, [active]);

  useEffect(() => {
    if (draft) resultBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [draft]);

  useEffect(
    () => () => {
      abort.current?.abort();
      stopSound();
      if (videoUrl.current) URL.revokeObjectURL(videoUrl.current);
    },
    [],
  );

  const togglePlay = (next: boolean) => {
    stopFile();
    setPlaying(next);
    setRestart((n) => n + 1);
  };

  const chooseVideo = async (file: File) => {
    setOpening("video");
    setVideoError(null);
    setPlaying(false);
    try {
      const next = await loadVideo(file);
      if (videoUrl.current) URL.revokeObjectURL(videoUrl.current);
      videoUrl.current = next.url;
      setVideo(next);
      setCrop(DEFAULT_CROP);
      setClip({ start: 0, length: Math.round(Math.min(next.duration, 5, TARGETS.clipSeconds) * 10) / 10 || next.duration });
    } catch (problem) {
      setVideoError(messageOf(problem));
    } finally {
      setOpening(null);
    }
  };

  const chooseAudio = async (file: File) => {
    setOpening("audio");
    setAudioError(null);
    setPlaying(false);
    try {
      const next = await loadAudio(file);
      setAudio(next);
      setSound({ start: 0, length: next.duration, delay: 0, volume: 1 });
      setFollow(true);
    } catch (problem) {
      setAudioError(messageOf(problem));
    } finally {
      setOpening(null);
    }
  };

  const reset = () => {
    abort.current?.abort();
    setPlaying(false);
    stopFile();
    if (videoUrl.current) URL.revokeObjectURL(videoUrl.current);
    videoUrl.current = null;
    setVideo(null);
    setAudio(null);
    setVideoError(null);
    setAudioError(null);
    setError(null);
    setDraft(null);
    setFrameRate("auto");
    setFollow(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const create = async () => {
    const screen = player.current;
    if (!video || !screen) return;
    setPlaying(false);
    stopFile();
    setError(null);
    setDraft(null);
    const controller = new AbortController();
    abort.current = controller;
    const { signal } = controller;
    const total = many ? series.parts : 1;
    const parts: DraftPart[] = [];
    try {
      for (let index = 0; index < total; index++) {
        const offset = index * series.partSeconds;
        const prefix = many ? `${t.create.part(index + 1, total)} · ` : "";
        const progress = (label: string, value: number) => setWork({ label: prefix + label, value: (index + value) / total });
        progress(t.create.frames, 0);
        const frames = await captureFrames(screen, video, {
          start: clip.start + offset,
          frames: plan.frames,
          // A sped-up sticker takes its pictures across the whole clip, further apart than they are shown.
          fps: plan.sampleFps ?? plan.fps,
          crop,
          signal,
          onProgress: (done, all) => progress(t.create.frames, (done / all) * 0.4),
        });
        let encoded;
        try {
          encoded = await encodeSticker(frames, plan.frameMs, {
            signal,
            onProgress: (done, all) => progress(t.create.fit, 0.4 + (done / all) * 0.5),
          });
        } finally {
          frames.forEach((frame) => frame.close());
        }
        let soundBytes: Uint8Array | null = null;
        if (audio && canOpus) {
          progress(t.create.sound, 0.93);
          // Each sticker gets the sound of its own stretch, ending just inside what one sticker may hold.
          const pcm = renderSound(audio, snd, many ? { offset, length: Math.min(series.partSeconds, TARGETS.soundSeconds) } : undefined);
          // In a row of stickers, one that comes after the sound has ended is simply a silent sticker.
          if (!many || pcm.length > 0) soundBytes = await encodeOpus(pcm);
        }
        signal.throwIfAborted();
        progress(t.create.check, 0.98);
        // The finished files are read back and measured the way WhatsApp measures them.
        const stickerCheck = checkSticker(encoded.bytes);
        const soundCheck = soundBytes ? checkSound(soundBytes) : null;
        if (!stickerCheck.facts) throw new Error(stickerCheck.problems[0]);
        parts.push({
          image: blobOf(encoded.bytes, "image/webp"),
          sound: soundBytes ? blobOf(soundBytes, "audio/ogg") : null,
          sticker: stickerCheck.facts,
          soundFacts: soundCheck?.facts ?? null,
          problems: [...stickerCheck.problems, ...(soundCheck?.problems ?? [])],
          lowQuality: encoded.quality < LOW_QUALITY,
        });
      }
      setDraft({ id: Date.now(), parts, suggestedName: video.name.replace(/\.[^.]+$/, "").slice(0, 40) });
    } catch (problem) {
      if (!signal.aborted) setError(many ? `${t.create.part(parts.length + 1, total)}: ${messageOf(problem)}` : messageOf(problem));
    } finally {
      setWork(null);
      abort.current = null;
    }
  };

  const summary = many ? t.create.summaryMany(series.parts, series.partSeconds) : sped ? t.create.summarySpeed(clip.length, plan.speed) : t.create.summary(clip.length);
  const changeSoundClip = (start: number, length: number) => {
    // Moving the window keeps the sound following the clip; choosing a length ends that.
    if (Math.abs(length - snd.length) > 0.005) setFollow(false);
    setSound({ ...snd, start, length });
  };
  const delayMax = Math.max(0, tenthDown(soundRoom - (follow ? SOUND_MIN_SECONDS : snd.length)));

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <Card>
          <StepTitle step={1} title={t.video.title} hint={video ? video.name : t.video.hint} />
          {!video ? (
            <>
              <FilePicker testId="video-input" accept="video/*" label={opening === "video" ? t.video.loading : t.video.pick} hint={t.video.pickHint} icon={<Film size={22} />} onFile={chooseVideo} />
              {videoError && <Notice tone="error" className="mt-3" testId="video-error">{videoError}</Notice>}
            </>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              <VideoStage
                video={video}
                crop={crop}
                onCrop={setCrop}
                start={clip.start}
                length={clip.length}
                playing={playing}
                onPlaying={togglePlay}
                restartKey={`${restart}|${settled}`}
                player={player}
                busy={work !== null}
                rate={plan.speed}
                onProblem={(detail) => setVideoError(detail === null ? null : whyNot(video.kind, detail))}
              />
              <ClipPicker
                testId="video-clip"
                show={{ track: true, length: true }}
                name={t.video.clipName}
                duration={video.duration}
                start={clip.start}
                length={clip.length}
                maxLength={CLIP_MAX_SECONDS}
                onChange={(start, length) => setClip({ start, length })}
              />
              {long ? (
                <div className="grid grid-cols-1 gap-2">
                  <p className="text-sm text-muted">{t.video.longMode}</p>
                  <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={t.video.longMode} data-testid="long-mode">
                    {(["series", "speed"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={longMode === mode}
                        onClick={() => setLongMode(mode)}
                        data-testid={`long-mode-${mode}`}
                        className={`min-h-11 rounded-xl px-2 text-sm font-semibold transition ${longMode === mode ? "bg-brand text-white" : "bg-surface-2 text-muted hover:text-fg"}`}
                      >
                        {mode === "series" ? t.video.modeSeries(series.parts) : t.video.modeSpeed}
                      </button>
                    ))}
                  </div>
                  {sped ? (
                    <Notice testId="speed-note">{t.video.speed(clip.length, plan.speed)}</Notice>
                  ) : (
                    <Notice testId="series-note">{t.video.series(series.parts, series.partSeconds)}</Notice>
                  )}
                </div>
              ) : (
                video.duration > TARGETS.clipSeconds && <p className="-mt-2 text-xs leading-relaxed text-muted">{t.video.lengthHint(Math.min(CLIP_MAX_SECONDS, tenthDown(video.duration)), TARGETS.clipSeconds)}</p>
              )}
              <More label={t.common.more} testId="video-more">
                <SliderRow testId="video-zoom" label={t.video.zoom} value={crop.zoom} display={t.common.times(crop.zoom)} min={1} max={MAX_ZOOM} step={0.05} onChange={(zoom) => setCrop({ ...crop, zoom })} />
                <ClipPicker
                  show={{ fine: true }}
                  name={t.video.clipName}
                  duration={video.duration}
                  start={clip.start}
                  length={clip.length}
                  maxLength={CLIP_MAX_SECONDS}
                  onChange={(start, length) => setClip({ start, length })}
                />
                <div>
                  <div className="mb-2 flex items-baseline justify-between text-sm">
                    <span className="text-muted">{t.video.smoothness}</span>
                    <span className="tabular-nums text-muted">{t.video.smoothnessNow(plan.fps, plan.frames)}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={t.video.smoothness}>
                    {(["auto", ...[...FRAME_RATES].reverse()] as FrameRate[]).map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        role="radio"
                        aria-checked={frameRate === rate}
                        onClick={() => setFrameRate(rate)}
                        className={`min-h-10 rounded-xl text-sm font-semibold transition ${frameRate === rate ? "bg-brand text-white" : "bg-surface-2 text-muted hover:text-fg"}`}
                      >
                        {rate === "auto" ? t.video.auto : rate}
                      </button>
                    ))}
                  </div>
                </div>
              </More>
              <label className="-my-1 cursor-pointer justify-self-center whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold text-brand-soft hover:text-fg">
                {opening === "video" ? t.video.loading : t.video.change}
                <input
                  data-testid="video-input"
                  type="file"
                  accept="video/*"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void chooseVideo(file);
                  }}
                />
              </label>
              {videoError && <Notice tone="error" testId="video-error">{videoError}</Notice>}
            </div>
          )}
        </Card>

        <div className="grid grid-cols-1 gap-4">
          <Card>
            <StepTitle step={2} title={t.sound.title} hint={audio ? audio.name : t.sound.hint} />
            {!audio ? (
              <>
                <FilePicker
                  testId="audio-input"
                  accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.mp4,.mov,.webm"
                  label={opening === "audio" ? t.sound.loading : t.sound.pick}
                  hint={t.sound.pickHint}
                  icon={<Music size={22} />}
                  onFile={chooseAudio}
                />
                <p className="mt-3 text-xs text-muted">{t.sound.none}</p>
                {audioError && <Notice tone="error" className="mt-3" testId="audio-error">{audioError}</Notice>}
              </>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                <ClipPicker
                  testId="sound-clip"
                  show={{ track: true }}
                  name={t.sound.clipName}
                  duration={audio.duration}
                  start={snd.start}
                  length={snd.length}
                  minLength={SOUND_MIN_SECONDS}
                  maxLength={Math.max(SOUND_MIN_SECONDS, soundRoom - snd.delay)}
                  onChange={changeSoundClip}
                  background={<Waveform samples={audio.samples} />}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" small onClick={() => togglePlay(!playing)}>
                    {playing ? <Square size={15} /> : <Play size={15} />}
                    {playing ? t.sound.stop : t.sound.play}
                  </Button>
                  <Button
                    variant="ghost"
                    small
                    onClick={() => {
                      setPlaying(false);
                      setAudio(null);
                    }}
                  >
                    <X size={15} />
                    {t.sound.remove}
                  </Button>
                </div>
                <More label={t.common.more} testId="sound-more">
                  <ClipPicker
                    testId="sound-clip"
                    show={{ fine: true, length: true }}
                    name={t.sound.clipName}
                    duration={audio.duration}
                    start={snd.start}
                    length={snd.length}
                    minLength={SOUND_MIN_SECONDS}
                    maxLength={Math.max(SOUND_MIN_SECONDS, soundRoom - snd.delay)}
                    onChange={changeSoundClip}
                  />
                  <SliderRow
                    testId="sound-delay"
                    label={t.sound.delay}
                    value={snd.delay}
                    display={t.common.seconds(snd.delay)}
                    min={0}
                    max={delayMax}
                    step={0.1}
                    disabled={delayMax < 0.1}
                    onChange={(delay) => setSound({ ...snd, delay })}
                  />
                  <SliderRow label={t.sound.volume} value={snd.volume} display={`${Math.round(snd.volume * 100)}%`} min={0} max={2} step={0.05} onChange={(volume) => setSound({ ...snd, volume })} />
                </More>
                {!canOpus && <Notice tone="warn">{t.unsupported.opus}</Notice>}
              </div>
            )}
          </Card>

          <Card>
            <StepTitle
              step={3}
              title={t.create.title}
              hint={video ? `${summary} · ${soundOn ? t.create.withSound(snd.delay + snd.length) : t.create.silent}` : t.create.needVideo}
            />
            {work ? (
              <div className="grid grid-cols-1 gap-3">
                <ProgressBar value={work.value} label={work.label} />
                <Button variant="secondary" onClick={() => abort.current?.abort()} data-testid="cancel">
                  {t.common.cancel}
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button className="flex-1" disabled={!video || !canWebp} onClick={create} data-testid="create">
                  <Sparkles size={18} />
                  {many ? t.create.buttonMany(series.parts) : t.create.button}
                </Button>
                <Button variant="secondary" disabled={!video && !audio && !draft} onClick={reset} aria-label={t.create.reset} data-testid="reset">
                  <RotateCcw size={18} />
                  <span className="hidden sm:inline">{t.create.reset}</span>
                </Button>
              </div>
            )}
            {!canWebp && <Notice tone="warn" className="mt-3">{t.unsupported.webp}</Notice>}
            {error && <Notice tone="error" className="mt-3" testId="create-error">{error}</Notice>}
          </Card>
        </div>
      </div>

      {draft && (
        <div ref={resultBox} className="scroll-mt-20">
          <ResultPanel key={draft.id} draft={draft} packs={packs} onSaved={onSaved} onOpenPack={onOpenPack} onAnother={() => setDraft(null)} />
        </div>
      )}
    </div>
  );
}
