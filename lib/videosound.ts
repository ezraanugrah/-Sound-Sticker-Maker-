import { decodeMono, mixDown, offlineContext, type AudioSource } from "./audio";
import { TARGETS } from "./limits";
import { t } from "./strings";
import type { VideoSource } from "./video";
import { isolateSoundTrack, soundTracks } from "./videofile";

const RATE = TARGETS.sampleRate;

/** Thrown when the video itself has no sound to take: no sound track, or one that is silent from start to end. */
export class NoSoundError extends Error {}

/** Quieter than this everywhere counts as no sound at all. */
const SILENCE = 1e-4;
const loudest = (samples: Float32Array) => samples.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);

/**
 * The video's own sound, as one channel at 48 kHz over the whole video, so that any clip of it can go into a sticker.
 *
 * The project owner wants the video's own sound to always come along ("suara aslinya harus tetap ada", 18 Dec 2026),
 * so it is read in up to three ways, each taken only when the one before it failed:
 *
 * 1. The whole file is decoded at once. Quick, and enough for most videos (sound in AAC, MP3, Opus, FLAC or PCM).
 * 2. Each sound track on its own. A browser only looks at the first sound track of a file, and gives up when that
 *    one is in a format it cannot decode, even when a later one is fine.
 * 3. The video is played, without being heard, and its sound is recorded as it plays. Whatever sound the device can
 *    play is caught this way, also formats a browser cannot decode by itself (AMR, AC-3, E-AC-3, ALAC, … which a
 *    phone plays with its own decoders). It runs at double speed, so it takes half as long as the video.
 *
 * [onProgress] hears how far step 3 is, from 0 to 1. Steps 1 and 2 take a moment and report nothing.
 */
export async function readVideoSound(video: VideoSource, onProgress?: (share: number) => void, signal?: AbortSignal): Promise<AudioSource> {
  const name = video.name;
  const tracks = await soundTracks(video.data).catch(() => null);
  if (tracks && tracks.length === 0) throw new NoSoundError(t.sound.ownNone);

  let silent = false;
  const attempts: (() => Promise<Blob | null>)[] = [async () => video.data];
  // A file with one sound track gains nothing from trying it alone.
  if (tracks && tracks.length > 1) tracks.forEach((_, index) => attempts.push(() => isolateSoundTrack(video.data, index)));
  for (const attempt of attempts) {
    signal?.throwIfAborted();
    try {
      const data = await attempt();
      if (!data) continue;
      const samples = await decodeMono(await data.arrayBuffer());
      if (samples.length === 0) continue;
      if (loudest(samples) < SILENCE) {
        silent = true;
        continue;
      }
      return { name, duration: samples.length / RATE, samples };
    } catch (problem) {
      if (signal?.aborted) throw problem;
    }
  }
  // A sound track that decodes to silence is silence: playing it would only record the same silence, more slowly.
  if (silent) throw new NoSoundError(t.sound.ownSilent);

  let samples: Float32Array;
  try {
    samples = await recordSound(video.url, video.duration, onProgress, signal);
  } catch (problem) {
    if (signal?.aborted) throw problem;
    console.debug("[own sound] recording failed:", problem);
    throw new Error(t.sound.ownUnreadable);
  }
  if (loudest(samples) < SILENCE) throw new Error(t.sound.ownUnreadable);
  return { name, duration: samples.length / RATE, samples };
}

/** How much faster than normal the video is played while its sound is recorded. */
const SPEED = 2;
/** A recording that does not move on for this long while the page is in view has stalled. */
const STALL_MS = 10_000;
/** How long the player may take to start making sound. */
const START_MS = 3_000;
/** How long the device may take to start the audio clock and the player. */
const READY_MS = 15_000;

/** [promise], or a failure once [ms] have gone by without it settling. */
const within = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timed out")), ms))]);

/**
 * The recorder that runs on the audio thread: public/worklets/keep-sound.js. It is a file of its own because the page
 * only runs scripts it serves itself (see the content security policy in app/layout.tsx).
 */
const RECORDER_URL = "/worklets/keep-sound.js";

type Piece = { frame: number; samples: Float32Array };

/**
 * Plays the video at [url] (no picture, not heard) at double speed and records its sound. The device's own player
 * decodes it, so this works for every sound the device can play. Pitch is not kept while it plays fast, so the
 * recording is the sound itself played back faster, which turns back into the sound exactly when slowed down again;
 * only tones above 12 kHz are lost, which a sticker's sound does not miss.
 */
async function recordSound(url: string, duration: number, onProgress?: (share: number) => void, signal?: AbortSignal): Promise<Float32Array> {
  const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context || typeof AudioWorkletNode === "undefined") throw new Error(t.sound.ownUnreadable);
  let context: AudioContext;
  try {
    context = new Context({ sampleRate: RATE });
  } catch {
    context = new Context();
  }
  const rate = context.sampleRate;
  const player = document.createElement("audio");
  const pitch = player as HTMLAudioElement & { webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
  pitch.preservesPitch = false;
  pitch.webkitPreservesPitch = false;
  pitch.mozPreservesPitch = false;
  player.preload = "auto";
  const pieces: Piece[] = [];
  // Pairs of (audio clock, video time), read while it plays, to place the recording on the video's timeline.
  const clock: [number, number][] = [];
  let recorder: AudioWorkletNode | null = null;
  try {
    await context.audioWorklet.addModule(RECORDER_URL);
    const node = new AudioWorkletNode(context, "keep-sound", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    recorder = node;
    node.port.onmessage = (event: MessageEvent<Piece | string>) => {
      if (typeof event.data !== "string") pieces.push(event.data);
    };
    // The recording is not heard: what reaches the speaker is turned all the way down.
    const silence = context.createGain();
    silence.gain.value = 0;
    context.createMediaElementSource(player).connect(node);
    node.connect(silence);
    silence.connect(context.destination);

    player.src = url;
    player.defaultPlaybackRate = SPEED;
    player.playbackRate = SPEED;
    // Sound may only start after the user has touched the page; choosing the video counts, and so does Coba lagi.
    await within(context.resume(), READY_MS);
    if (context.state !== "running") throw new Error("audio clock did not start");
    await within(player.play(), READY_MS);
    player.playbackRate = SPEED;

    await new Promise<void>((resolve, reject) => {
      const began = performance.now();
      let last = -1;
      let moved = performance.now();
      let over = false;
      const stop = (problem?: unknown) => {
        if (over) return;
        over = true;
        clearInterval(timer);
        player.onended = null;
        player.onerror = null;
        if (problem) reject(problem);
        else resolve();
      };
      const decoded = () => (player as HTMLAudioElement & { webkitAudioDecodedByteCount?: number }).webkitAudioDecodedByteCount;
      const timer = setInterval(() => {
        if (signal?.aborted) return stop(signal.reason ?? new DOMException("Aborted", "AbortError"));
        if (player.ended) return stop();
        const now = player.currentTime;
        if (!player.paused && now > 0) clock.push([context.currentTime, now]);
        onProgress?.(Math.min(1, now / duration));
        if (document.hidden) {
          // A phone stops sound in an app that is not in view; the recording goes on when it is back.
          moved = performance.now();
          return;
        }
        if (player.paused && !player.ended) void player.play().catch(() => undefined);
        if (now !== last) {
          last = now;
          moved = performance.now();
        } else if (performance.now() - moved > STALL_MS) return stop(new Error(t.sound.ownUnreadable));
        // Where the browser tells how much sound it has decoded, none after a few seconds means none will come.
        if (performance.now() - began > START_MS && now > 0.5 && decoded() === 0) return stop(new Error(t.sound.ownUnreadable));
      }, 100);
      player.onended = () => setTimeout(() => stop(), 300);
      player.onerror = () => stop(new Error(t.sound.ownUnreadable));
    });

    // Whatever is still in the recorder comes out before it is read.
    await new Promise<void>((resolve) => {
      const done = setTimeout(resolve, 1000);
      node.port.addEventListener("message", (event) => {
        if (event.data === "flushed") {
          clearTimeout(done);
          resolve();
        }
      });
      node.port.postMessage("flush");
    });
  } finally {
    player.pause();
    player.removeAttribute("src");
    player.load();
    recorder?.disconnect();
    await context.close().catch(() => undefined);
  }
  return placeOnTimeline(pieces, clock, rate, duration);
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/**
 * Turns the recorded pieces back into the sound at normal speed, placed on the video's timeline: sample k of the
 * result is the sound at second k / 48000 of the video.
 */
async function placeOnTimeline(pieces: Piece[], clock: [number, number][], rate: number, duration: number): Promise<Float32Array> {
  const total = Math.round(duration * RATE);
  const out = new Float32Array(total);
  if (pieces.length === 0 || clock.length === 0) return out;
  // Video time = offset + SPEED × audio clock. The offset is read many times while playing; the middle value is kept.
  const offset = median(clock.map(([audio, media]) => media - SPEED * audio));
  const first = pieces[0]!.frame;
  const last = pieces[pieces.length - 1]!;
  const recorded = new Float32Array(last.frame + last.samples.length - first);
  for (const piece of pieces) recorded.set(piece.samples, piece.frame - first);

  // Played at double speed, the recording holds the sound at half the sample rate. Read at that rate, it is the
  // sound at its own speed, and the browser's resampler brings it back to 48 kHz.
  const slowRate = rate / SPEED;
  const length = Math.ceil((recorded.length / slowRate) * RATE);
  const render = new (offlineContext())(1, length, RATE);
  const buffer = render.createBuffer(1, recorded.length, slowRate);
  buffer.copyToChannel(recorded, 0);
  const play = render.createBufferSource();
  play.buffer = buffer;
  play.connect(render.destination);
  play.start();
  const normal = mixDown(await render.startRendering());

  // Where the recording starts on the video's timeline.
  const start = Math.round((offset + (SPEED * first) / rate) * RATE);
  for (let k = Math.max(0, start); k < total && k - start < normal.length; k++) out[k] = normal[k - start]!;
  return out;
}
