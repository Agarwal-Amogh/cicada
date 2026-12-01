import { File, Paths } from 'expo-file-system';

import type { Alignment } from './wordTimings';

// Reading an entry aloud with ElevenLabs (Decision 0013, sponsor bonus).
// This is the one place an entry's words leave the phone, so it is opt-in:
// the reader asks the first time, and the phone's own voice is the fallback.
// Only the entry's text is sent: no mood, no tags, no health data.
//
// The key comes from EXPO_PUBLIC_ELEVENLABS_API_KEY in app/.env.local (never
// committed). Note: a key in the app bundle can be pulled out of the APK;
// fine for a hackathon demo, not for a store release. Release builds also
// have no INTERNET permission (plugins/with-release-hardening.js), so this
// only works in development builds unless that changes.

const API = 'https://api.elevenlabs.io/v1/text-to-speech';
/** A calm default voice; override with EXPO_PUBLIC_ELEVENLABS_VOICE_ID. */
const DEFAULT_VOICE = '21m00Tcm4TlvDq8ikWAM';
const MODEL = 'eleven_multilingual_v2';

export function elevenLabsAvailable(): boolean {
  return !!process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY;
}

export type Spoken = { uri: string; alignment: Alignment | null };

/** Turns text into speech. Writes the audio to the cache and returns where, with the per-character timing. */
export async function speakWithElevenLabs(text: string, signal?: AbortSignal): Promise<Spoken> {
  const key = process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY;
  if (!key) throw new Error('No ElevenLabs key');
  const voice = process.env.EXPO_PUBLIC_ELEVENLABS_VOICE_ID || DEFAULT_VOICE;
  const res = await fetch(`${API}/${voice}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ text, model_id: MODEL }),
    signal,
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}`);
  const json = (await res.json()) as { audio_base64: string; alignment?: Alignment | null };
  const file = new File(Paths.cache, `read-aloud-${Date.now()}.mp3`);
  await file.write(json.audio_base64, { encoding: 'base64' });
  return { uri: file.uri, alignment: json.alignment ?? null };
}
