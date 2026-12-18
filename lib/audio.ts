import { TARGETS } from "./limits";
import { opusHead, writeOggOpus } from "./ogg";
import { t } from "./strings";
import { soundFileProblem } from "./validate";

const RATE = TARGETS.sampleRate;
/**
 * Decoding keeps the whole file in memory, so very long recordings are refused instead of crashing the tab. This is
 * not a rule chosen for the user: 20 minutes already take several hundred megabytes once decoded.
 */
const MAX_AUDIO_MINUTES = 20;

export type AudioSource = { name: string; duration: number; samples: Float32Array };

function audioLength(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement("audio");
    const finish = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => finish(null);
    setTimeout(() => finish(null), 4000);
    audio.src = url;
  });
}

/** Opens an audio file as one channel at 48 kHz. The file is only read on this device. */
export async function loadAudio(file: File): Promise<AudioSource> {
  const sizeProblem = soundFileProblem(file.size);
  if (sizeProblem) throw new Error(sizeProblem);
  const length = await audioLength(file);
  if (length !== null && length > MAX_AUDIO_MINUTES * 60) {
    throw new Error(t.sound.tooLong(MAX_AUDIO_MINUTES));
  }
  let samples: Float32Array;
  try {
    samples = await decodeMono(await file.arrayBuffer());
  } catch {
    throw new Error(t.sound.cannotRead);
  }
  if (samples.length === 0) throw new Error(t.sound.empty);
  return { name: file.name, duration: samples.length / RATE, samples };
}

export const offlineContext = (): typeof OfflineAudioContext =>
  window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;

/** Decodes the sound in [bytes] (a sound file, or a video with sound) as one channel at 48 kHz. */
export async function decodeMono(bytes: ArrayBuffer): Promise<Float32Array> {
  const buffer = await new (offlineContext())(1, 1, RATE).decodeAudioData(bytes);
  return mixDown(buffer);
}

/** All channels of [buffer] mixed into one. */
export function mixDown(buffer: AudioBuffer): Float32Array {
  const samples = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < channel.length; i++) samples[i]! += channel[i]! / buffer.numberOfChannels;
  }
  return samples;
}

/** Loudest value in each of [buckets] slices, for drawing the waveform. */
export function waveform(samples: Float32Array, buckets: number): Float32Array {
  const out = new Float32Array(buckets);
  const size = samples.length / buckets;
  for (let b = 0; b < buckets; b++) {
    const from = Math.floor(b * size);
    const to = Math.min(samples.length, Math.max(from + 1, Math.floor((b + 1) * size)));
    // Looking at every sample of a long file is slow; a few hundred per slice is enough for a picture.
    const stride = Math.max(1, Math.floor((to - from) / 400));
    let peak = 0;
    for (let i = from; i < to; i += stride) peak = Math.max(peak, Math.abs(samples[i]!));
    out[b] = peak;
  }
  return out;
}

/** start and length choose the part of the audio; delay adds silence before it; volume 1 is normal. All in seconds. */
export type SoundSettings = { start: number; length: number; delay: number; volume: number };

/**
 * A stretch of the sound's timeline, in seconds. The timeline starts when the sticker is tapped: first the silence
 * asked for, then the chosen part of the audio.
 */
export type SoundWindow = { offset: number; length: number };

/** What one sticker can hold. */
const ONE_STICKER: SoundWindow = { offset: 0, length: TARGETS.soundSeconds };

/**
 * The exact sound that goes into a sticker: the chosen part, levelled so quiet recordings are audible, with the
 * chosen volume, a silent lead-in if asked for, and very short fades so it never starts or ends with a click.
 *
 * [window] is the stretch of the timeline wanted. One sticker holds the first 9.98 seconds; a clip cut into several
 * stickers asks for one stretch per sticker, and each gets the same loudness because the level is measured over the
 * whole chosen part. The result is empty when the stretch holds nothing to hear.
 */
export function renderSound(source: AudioSource, { start, length, delay, volume }: SoundSettings, window: SoundWindow = ONE_STICKER): Float32Array {
  const from = Math.min(source.samples.length, Math.max(0, Math.round(start * RATE)));
  const lead = Math.max(0, Math.round(delay * RATE));
  const count = Math.max(0, Math.min(Math.round(length * RATE), source.samples.length - from));
  const first = Math.max(0, Math.round(window.offset * RATE));
  const end = Math.min(lead + count, first + Math.max(0, Math.round(window.length * RATE)));
  // Where the audible part starts inside this stretch: after the silence, or right away when the stretch cuts into it.
  const audible = Math.max(first, lead);
  if (end <= audible) return new Float32Array(0);
  const out = new Float32Array(end - first);

  let peak = 0;
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(source.samples[from + i]!));
  const level = peak > 0.001 ? Math.min(0.89 / peak, 8) : 1;
  const gain = level * volume;
  const fade = Math.min(Math.round(RATE * 0.01), Math.floor((end - audible) / 2));

  for (let k = audible; k < end; k++) {
    let v = source.samples[from + k - lead]! * gain;
    if (k - audible < fade) v *= (k - audible) / fade;
    if (end - 1 - k < fade) v *= (end - 1 - k) / fade;
    const size = Math.abs(v);
    // Rounds off anything above 90% of full scale instead of cutting it flat.
    out[k - first] = size <= 0.9 ? v : Math.sign(v) * (0.9 + 0.1 * Math.tanh((size - 0.9) / 0.1));
  }
  return out;
}

/** The shortest sound the editor lets the user choose, in seconds. */
export const SOUND_MIN_SECONDS = 0.5;

const tenthDown = (seconds: number) => Math.floor(seconds * 10 + 1e-6) / 10;

/**
 * The sound settings as they can really be used: silence and sound together fit in [room] seconds, and the sound
 * does not run past the end of the audio. While the user has not chosen a length themself, [follow] is the length of
 * the video clip and the sound is made as long as that, so a longer clip gets a longer sound without another step.
 */
export function fitSound(settings: SoundSettings, audioSeconds: number, room: number, follow: number | null): SoundSettings {
  const delay = Math.min(settings.delay, Math.max(0, tenthDown(room - SOUND_MIN_SECONDS)));
  const longest = Math.max(0, Math.min(audioSeconds - settings.start, room - delay));
  const length = follow === null ? Math.min(settings.length, longest) : tenthDown(Math.min(follow, longest)) || longest;
  return { ...settings, delay, length };
}

const OPUS_CONFIG: AudioEncoderConfig = { codec: "opus", sampleRate: RATE, numberOfChannels: 1, bitrate: TARGETS.soundBitrate };

/** Whether this browser can encode Opus sound. */
export async function canEncodeOpus(): Promise<boolean> {
  try {
    return typeof AudioEncoder !== "undefined" && (await AudioEncoder.isConfigSupported(OPUS_CONFIG)).supported === true;
  } catch {
    return false;
  }
}

/** Encodes sound (one channel, 48 kHz) into an Ogg Opus file with the browser's own encoder. */
export async function encodeOpus(pcm: Float32Array): Promise<Uint8Array> {
  if (pcm.length === 0) throw new Error(t.create.emptySound);
  const packets: Uint8Array[] = [];
  let head: Uint8Array | null = null;
  let failure: Error | null = null;
  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      packets.push(bytes);
      const description = metadata?.decoderConfig?.description;
      if (description && !head) {
        head = ArrayBuffer.isView(description)
          ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength).slice()
          : new Uint8Array(description).slice();
      }
    },
    error: (error) => {
      failure = error;
    },
  });
  encoder.configure(OPUS_CONFIG);
  // A little silence after the sound, so the encoder's own delay never cuts the ending off.
  const padded = new Float32Array(pcm.length + 960 * 4);
  padded.set(pcm);
  for (let i = 0; i < padded.length; i += RATE) {
    const part = padded.subarray(i, Math.min(padded.length, i + RATE));
    const data = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round((i / RATE) * 1e6), data: part as Float32Array<ArrayBuffer> });
    encoder.encode(data);
    data.close();
  }
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  return writeOggOpus(packets, { head: head ?? opusHead(1, 312, RATE), samples: pcm.length });
}

let playback: { context: AudioContext; node: AudioBufferSourceNode } | null = null;

/** Stops whatever [playSound] is playing. */
export function stopSound() {
  try {
    playback?.node.stop();
  } catch {
    /* already stopped */
  }
  playback = null;
}

/** Plays sound through the speakers. Returns when it ends or is stopped. */
export function playSound(pcm: Float32Array, onEnded?: () => void) {
  stopSound();
  if (pcm.length === 0) return;
  const context = sharedContext();
  void context.resume();
  const buffer = context.createBuffer(1, pcm.length, RATE);
  buffer.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
  const node = context.createBufferSource();
  node.buffer = buffer;
  node.connect(context.destination);
  const mine = { context, node };
  node.onended = () => {
    if (playback === mine) playback = null;
    onEnded?.();
  };
  playback = mine;
  node.start();
}

let context: AudioContext | null = null;
function sharedContext(): AudioContext {
  context ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return context;
}

let filePlayer: { audio: HTMLAudioElement; url: string } | null = null;

/** Stops whatever [playFile] is playing. */
export function stopFile() {
  if (!filePlayer) return;
  filePlayer.audio.pause();
  URL.revokeObjectURL(filePlayer.url);
  filePlayer = null;
}

/** Plays a finished sound file exactly as it was saved, so what is heard is what WhatsApp gets. */
export function playFile(blob: Blob, onEnded?: () => void) {
  stopFile();
  stopSound();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  const mine = { audio, url };
  filePlayer = mine;
  const finish = () => {
    if (filePlayer === mine) stopFile();
    onEnded?.();
  };
  audio.onended = finish;
  audio.onerror = finish;
  void audio.play().catch(finish);
}
