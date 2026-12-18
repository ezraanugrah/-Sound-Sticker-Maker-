"use client";

import { useEffect, useRef, useState, type CSSProperties, type TouchEvent } from "react";
import { ChevronRight, Film, Music, Play, RotateCcw, Sparkles, Square, Volume2, X } from "lucide-react";
import { encodeOpus, fitSound, loadAudio, playSound, renderSound, SOUND_MIN_SECONDS, stopFile, stopSound, type AudioSource, type SoundSettings } from "@/lib/audio";
import { blobOf } from "@/lib/bridge";
import { CLIP_MAX_SECONDS, FRAME_RATES, framePlan, seriesPlan, speedPlan, TARGETS } from "@/lib/limits";
import { encodeSticker, LOW_QUALITY } from "@/lib/sticker";
import type { PackRecord } from "@/lib/store";
import { t } from "@/lib/strings";
import { checkSound, checkSticker, type SoundFacts, type StickerFacts } from "@/lib/validate";
import { captureFrames, DEFAULT_CROP, loadVideo, MAX_ZOOM, whyNot, type Crop, type VideoSource } from "@/lib/video";
import { NoSoundError, readVideoSound } from "@/lib/videosound";
import ClipPicker from "./ClipPicker";
import ResultPanel from "./ResultPanel";
import VideoStage from "./VideoStage";
import Waveform from "./Waveform";
import { useDebounced } from "./hooks";
import { Button, Card, FilePicker, More, Notice, ProgressBar, SliderRow, StepTitle } from "./ui";

/** Where reading the video's own sound stands. [share] is how far it is, when that is known. */
type OwnSound =
  | { state: "reading"; share: number | null }
  | { state: "ready"; sound: AudioSource }
  | { state: "none"; message: string }
  | { state: "failed" };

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

/**
 * Where the sticker's sound comes from. The video's own sound is the default (the project owner, 18 Dec 2026: the
 * video may keep its sound, and choosing a sound is only for replacing it).
 */
type SoundChoice = "own" | "file" | "none";

/** The editor's steps: video, sound, create. On a phone one is shown at a time, side by side on a wide screen. */
type Step = 0 | 1 | 2;
const STEPS: Step[] = [0, 1, 2];

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A touch that starts on a control belongs to that control, not to a sideways swipe between steps. */
const OWN_TOUCH = "input,button,select,textarea,summary,a,label,[data-noswipe]";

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
  // The video's own sound, read alongside the video. Null before a video is chosen.
  const [ownSound, setOwnSound] = useState<OwnSound | null>(null);
  const [soundChoice, setSoundChoice] = useState<SoundChoice>("own");
  // A sound file chosen to replace the video's own sound.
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
  const [step, setStep] = useState<Step>(0);
  // Which side the shown step slides in from: 1 when moving on, -1 when going back.
  const [direction, setDirection] = useState(1);
  const abort = useRef<AbortController | null>(null);
  const resultBox = useRef<HTMLDivElement>(null);
  const videoUrl = useRef<string | null>(null);
  // Counts the videos chosen, so the sound of a video that was replaced in the meantime is dropped.
  const ownToken = useRef(0);
  const ownAbort = useRef<AbortController | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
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
  const own = ownSound?.state === "ready" ? ownSound.sound : null;
  const source = soundChoice === "file" ? audio : soundChoice === "own" ? own : null;
  // The video's own sound is the sound of the chosen clip, from its first moment, so picture and sound stay together.
  const snd: SoundSettings =
    soundChoice === "file" && audio
      ? fitSound(sound, audio.duration, soundRoom, follow ? (video ? clip.length : 5) : null)
      : soundChoice === "own" && own
        ? { start: clip.start, length: Math.max(0, Math.min(clip.length, soundRoom, own.duration - clip.start)), delay: 0, volume: sound.volume }
        : sound;
  const audible = source !== null && snd.length >= SOUND_MIN_SECONDS;
  const soundOn = audible && canOpus;
  const readingOwn = soundChoice === "own" && ownSound?.state === "reading";
  // The video's own sound was chosen but there is none to take: the sticker is not made silent behind the user's back.
  const ownLacking = soundChoice === "own" && video !== null && (ownSound?.state === "none" || ownSound?.state === "failed");

  // While sliders move, the preview restarts only once they settle.
  const settled = useDebounced(`${snd.start}|${snd.length}|${snd.delay}|${snd.volume}|${clip.start}|${clip.length}`, 250);

  useEffect(() => {
    if (!playing) return;
    if (source && audible) playSound(renderSound(source, snd, { offset: 0, length: soundRoom }), () => !video && setPlaying(false));
    return stopSound;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, restart, settled, source, video]);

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

  const goTo = (next: number) => {
    const target = Math.min(2, Math.max(0, next)) as Step;
    if (target === step) return;
    setDirection(target > step ? 1 : -1);
    setStep(target);
  };

  // Sideways swipes move between the steps, as the step buttons do.
  const swipe = {
    onTouchStart: (event: TouchEvent) => {
      const point = event.touches[0];
      touch.current = point && !(event.target as HTMLElement).closest(OWN_TOUCH) ? { x: point.clientX, y: point.clientY } : null;
    },
    onTouchEnd: (event: TouchEvent) => {
      const from = touch.current;
      const point = event.changedTouches[0];
      touch.current = null;
      if (!from || !point) return;
      const dx = point.clientX - from.x;
      const dy = point.clientY - from.y;
      if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(step + (dx < 0 ? 1 : -1));
    },
  };
  /** A step's own place: shown on a phone only while it is the chosen step, always shown on a wide screen. */
  const shown = (index: Step) => (step === index ? "max-lg:animate-slide" : "max-lg:hidden");

  const togglePlay = (next: boolean) => {
    stopFile();
    setPlaying(next);
    setRestart((n) => n + 1);
  };

  // Reading the sound stops when the editor goes away.
  useEffect(() => () => ownAbort.current?.abort(), []);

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
      // The video's own sound is read alongside, so it can go into the sticker as it is.
      readOwn(next);
    } catch (problem) {
      setVideoError(messageOf(problem));
    } finally {
      setOpening(null);
    }
  };

  /** Reads the sound of [source], from the copy the editor opened: a phone may let the chosen file be read only once. */
  const readOwn = (source: VideoSource) => {
    ownAbort.current?.abort();
    const controller = new AbortController();
    ownAbort.current = controller;
    const token = ++ownToken.current;
    const current = () => token === ownToken.current;
    let percent = -1;
    setOwnSound({ state: "reading", share: null });
    readVideoSound(
      source,
      (share) => {
        // The screen is redrawn once per whole percent, not on every report.
        if (!current() || Math.floor(share * 100) === percent) return;
        percent = Math.floor(share * 100);
        setOwnSound({ state: "reading", share });
      },
      controller.signal,
    ).then(
      (sound) => current() && setOwnSound({ state: "ready", sound }),
      (problem) => current() && setOwnSound(problem instanceof NoSoundError ? { state: "none", message: problem.message } : { state: "failed" }),
    );
  };

  const chooseAudio = async (file: File) => {
    setOpening("audio");
    setAudioError(null);
    setPlaying(false);
    try {
      const next = await loadAudio(file);
      setAudio(next);
      setSoundChoice("file");
      setSound({ start: 0, length: next.duration, delay: 0, volume: 1 });
      setFollow(true);
    } catch (problem) {
      setAudioError(messageOf(problem));
    } finally {
      setOpening(null);
    }
  };

  const chooseSound = (choice: SoundChoice) => {
    setPlaying(false);
    setSoundChoice(choice);
  };

  const reset = () => {
    abort.current?.abort();
    setPlaying(false);
    stopFile();
    if (videoUrl.current) URL.revokeObjectURL(videoUrl.current);
    videoUrl.current = null;
    ownToken.current++;
    ownAbort.current?.abort();
    setVideo(null);
    setOwnSound(null);
    setSoundChoice("own");
    setAudio(null);
    setVideoError(null);
    setAudioError(null);
    setError(null);
    setDraft(null);
    setFrameRate("auto");
    setFollow(true);
    setDirection(-1);
    setStep(0);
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
        if (source && soundOn) {
          progress(t.create.sound, 0.93);
          // Each sticker gets the sound of its own stretch, ending just inside what one sticker may hold.
          const pcm = renderSound(source, snd, many ? { offset, length: Math.min(series.partSeconds, TARGETS.soundSeconds) } : undefined);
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
  const soundSummary = readingOwn ? t.sound.ownReading : ownLacking ? t.create.noOwnSound : soundOn ? t.create.withSound(snd.delay + snd.length) : t.create.silent;
  const changeSoundClip = (start: number, length: number) => {
    // Moving the window keeps the sound following the clip; choosing a length ends that.
    if (Math.abs(length - snd.length) > 0.005) setFollow(false);
    setSound({ ...snd, start, length });
  };
  const delayMax = Math.max(0, tenthDown(soundRoom - (follow ? SOUND_MIN_SECONDS : snd.length)));
  const stepNames = [t.steps.video, t.steps.sound, t.steps.create];
  const next = (to: Step) => (
    <Button variant="secondary" className="w-full lg:hidden" onClick={() => goTo(to)} data-testid={`next-${to + 1}`}>
      {t.steps.next}: {stepNames[to]}
      <ChevronRight size={18} />
    </Button>
  );
  const choiceClass = (on: boolean) => `min-h-11 whitespace-nowrap rounded-xl px-1 text-sm font-semibold transition ${on ? "bg-brand text-white" : "bg-surface-2 text-muted hover:text-fg"}`;

  return (
    // On a phone: the video on top, then the three steps side by side, one shown at a time (tap a step, tap Lanjut,
    // or swipe sideways). On a wide screen: three columns next to each other. The video preview is never hidden,
    // because the sticker's pictures are taken from it.
    <div
      className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:items-start lg:gap-4"
      style={{ "--slide-from": `${direction * 28}px` } as CSSProperties}
    >
      <Card className="lg:col-start-1 lg:row-start-1">
        <StepTitle step={1} title={t.video.title} hint={video ? video.name : t.video.hint} />
        {!video ? (
          <>
            <FilePicker testId="video-input" accept="video/*" label={opening === "video" ? t.video.loading : t.video.pick} hint={t.video.pickHint} icon={<Film size={22} />} onFile={chooseVideo} />
            {videoError && <Notice tone="error" className="mt-3" testId="video-error">{videoError}</Notice>}
          </>
        ) : (
          <div className="grid grid-cols-1 gap-2">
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
            <label className="cursor-pointer justify-self-center whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-semibold text-brand-soft hover:text-fg">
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

      <nav aria-label={t.steps.label} title={t.steps.swipe} className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1 lg:hidden" data-testid="steps">
        {STEPS.map((index) => (
          <button
            key={index}
            type="button"
            aria-current={step === index ? "step" : undefined}
            onClick={() => goTo(index)}
            data-testid={`step-${index + 1}`}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${step === index ? "bg-brand text-white" : "text-muted hover:text-fg"}`}
          >
            <span className={`grid size-5 flex-none place-items-center rounded-full text-[11px] ${step === index ? "bg-white/25" : "bg-surface-2"}`}>{index + 1}</span>
            {stepNames[index]}
          </button>
        ))}
      </nav>

      {video && (
        <Card className={`${shown(0)} lg:col-start-1 lg:row-start-2`}>
          <div className="grid grid-cols-1 gap-4" {...swipe} data-testid="step-video">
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
                      className={choiceClass(longMode === mode)}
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
            {next(1)}
          </div>
        </Card>
      )}

      <Card className={`${shown(1)} lg:col-start-2 lg:row-span-2 lg:row-start-1`}>
        <div className="grid grid-cols-1 gap-3" {...swipe} data-testid="step-sound">
          <StepTitle step={2} title={t.sound.title} hint={soundChoice === "file" && audio ? audio.name : t.sound.hint} />
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t.sound.choice} data-testid="sound-choice">
            {(["own", "file", "none"] as const).map((choice) => (
              <button key={choice} type="button" role="radio" aria-checked={soundChoice === choice} onClick={() => chooseSound(choice)} data-testid={`sound-${choice}`} className={choiceClass(soundChoice === choice)}>
                {choice === "own" ? t.sound.own : choice === "file" ? t.sound.replace : t.sound.off}
              </button>
            ))}
          </div>

          {soundChoice === "own" &&
            (!video ? (
              <p className="text-sm text-muted">{t.sound.ownNeedVideo}</p>
            ) : ownSound?.state === "reading" ? (
              ownSound.share === null ? (
                <p className="text-sm text-muted" data-testid="own-reading">
                  {t.sound.ownReading}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5" data-testid="own-reading">
                  <ProgressBar value={ownSound.share} label={t.sound.ownRecording(Math.round(ownSound.share * 100))} />
                  <p className="text-xs text-muted">{t.sound.ownRecordingHint}</p>
                </div>
              )
            ) : ownSound?.state === "none" ? (
              <Notice tone="warn" testId="own-none">
                {ownSound.message}
              </Notice>
            ) : !own ? (
              <div className="grid grid-cols-1 gap-2">
                <Notice tone="warn" testId="own-missing">
                  {t.sound.ownUnreadable}
                </Notice>
                <Button variant="secondary" small className="justify-self-start" onClick={() => video && readOwn(video)} data-testid="own-retry">
                  <RotateCcw size={15} />
                  {t.sound.ownRetry}
                </Button>
              </div>
            ) : (
              <>
                <p className="flex items-start gap-2 text-sm leading-relaxed" data-testid="own-on">
                  <Volume2 size={16} className="mt-0.5 flex-none text-brand-soft" />
                  {sped ? t.sound.ownSpeed : t.sound.ownOn}
                </p>
                <Button variant="secondary" small className="justify-self-start" onClick={() => togglePlay(!playing)}>
                  {playing ? <Square size={15} /> : <Play size={15} />}
                  {playing ? t.sound.stop : t.sound.play}
                </Button>
                <More label={t.common.more} testId="own-more">
                  <SliderRow label={t.sound.volume} value={snd.volume} display={`${Math.round(snd.volume * 100)}%`} min={0} max={2} step={0.05} onChange={(volume) => setSound({ ...sound, volume })} />
                </More>
              </>
            ))}

          {soundChoice === "file" &&
            (!audio ? (
              <>
                <FilePicker
                  testId="audio-input"
                  accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.mp4,.mov,.webm"
                  label={opening === "audio" ? t.sound.loading : t.sound.pick}
                  hint={t.sound.pickHint}
                  icon={<Music size={22} />}
                  onFile={chooseAudio}
                />
                {audioError && <Notice tone="error" testId="audio-error">{audioError}</Notice>}
              </>
            ) : (
              <>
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
                      setSoundChoice("own");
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
              </>
            ))}

          {soundChoice === "none" && <p className="text-sm text-muted">{t.sound.offOn}</p>}
          {!canOpus && soundChoice !== "none" && <Notice tone="warn">{t.unsupported.opus}</Notice>}
          {next(2)}
        </div>
      </Card>

      <div className={`${shown(2)} grid grid-cols-1 gap-4 lg:col-start-3 lg:row-span-2 lg:row-start-1`} {...swipe} data-testid="step-create">
        <Card>
          <StepTitle step={3} title={t.create.title} hint={video ? `${summary} · ${soundSummary}` : t.create.needVideo} />
          {work ? (
            <div className="grid grid-cols-1 gap-3">
              <ProgressBar value={work.value} label={work.label} />
              <Button variant="secondary" onClick={() => abort.current?.abort()} data-testid="cancel">
                {t.common.cancel}
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button className="flex-1" disabled={!video || !canWebp || readingOwn || ownLacking} onClick={create} data-testid="create">
                <Sparkles size={18} />
                {many ? t.create.buttonMany(series.parts) : t.create.button}
              </Button>
              <Button variant="secondary" disabled={!video && !audio && !draft} onClick={reset} aria-label={t.create.reset} title={t.create.reset} data-testid="reset">
                <RotateCcw size={18} />
              </Button>
            </div>
          )}
          {ownLacking && !work && (
            <div className="mt-3 grid grid-cols-1 gap-2" data-testid="own-lacking">
              <Notice tone="warn">{ownSound?.state === "none" ? t.create.ownNone : t.create.ownFailed}</Notice>
              <Button variant="secondary" small className="justify-self-start lg:hidden" onClick={() => goTo(1)}>
                {t.create.toSound}
              </Button>
            </div>
          )}
          {!canWebp && <Notice tone="warn" className="mt-3">{t.unsupported.webp}</Notice>}
          {error && <Notice tone="error" className="mt-3" testId="create-error">{error}</Notice>}
        </Card>

        {draft && (
          <div ref={resultBox} className="scroll-mt-20">
            <ResultPanel key={draft.id} draft={draft} packs={packs} onSaved={onSaved} onOpenPack={onOpenPack} onAnother={() => setDraft(null)} />
          </div>
        )}
      </div>
    </div>
  );
}
