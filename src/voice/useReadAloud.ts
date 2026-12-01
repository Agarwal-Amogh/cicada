import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';

import { speakWithElevenLabs } from './elevenLabs';
import { wordAt, type WordTiming, wordTimings } from './wordTimings';

export type Voice = 'elevenlabs' | 'phone';
export type ReadState = 'idle' | 'loading' | 'playing';

/** How often the highlighted word is checked while ElevenLabs reads. */
const TICK_MS = 120;

/**
 * Reads a text aloud, with ElevenLabs or the phone's own voice. While
 * ElevenLabs reads, `word` is the index of the word being spoken (the phone
 * voice gives no word timing on Android, so it stays -1). If ElevenLabs
 * fails (no key, no network), it falls back to the phone's voice.
 */
export function useReadAloud(text: string) {
  const [state, setState] = useState<ReadState>('idle');
  const [word, setWord] = useState(-1);
  const [elapsed, setElapsed] = useState(0);
  const [usedVoice, setUsedVoice] = useState<Voice | null>(null);
  const [words, setWords] = useState<WordTiming[]>([]);
  const player = useRef<AudioPlayer | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const abort = useRef<AbortController | null>(null);
  /** The spoken audio on disk; deleted as soon as reading stops, so no copy of the entry lingers. */
  const audioUri = useRef<string | null>(null);

  const stop = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    player.current?.remove();
    player.current = null;
    if (audioUri.current) {
      try {
        new File(audioUri.current).delete();
      } catch {}
      audioUri.current = null;
    }
    Speech.stop().catch(() => {});
    setState('idle');
    setWord(-1);
    setElapsed(0);
  }, []);

  const speakOnPhone = useCallback(() => {
    setUsedVoice('phone');
    setState('playing');
    const t0 = Date.now();
    timer.current = setInterval(() => setElapsed((Date.now() - t0) / 1000), 500);
    Speech.speak(text, { language: 'en-IN', onDone: stop, onStopped: stop, onError: stop });
  }, [text, stop]);

  const start = useCallback(
    async (voice: Voice) => {
      stop();
      if (voice === 'phone') {
        speakOnPhone();
        return;
      }
      setState('loading');
      const ctrl = new AbortController();
      abort.current = ctrl;
      try {
        const spoken = await speakWithElevenLabs(text, ctrl.signal);
        if (ctrl.signal.aborted) return;
        audioUri.current = spoken.uri;
        const timed = wordTimings(text, spoken.alignment);
        setWords(timed);
        const p = createAudioPlayer({ uri: spoken.uri });
        player.current = p;
        setUsedVoice('elevenlabs');
        setState('playing');
        p.play();
        timer.current = setInterval(() => {
          const now = p.currentTime;
          setElapsed(now);
          setWord(wordAt(timed, now));
          if (p.duration > 0 && now >= p.duration - 0.05 && !p.playing) stop();
        }, TICK_MS);
      } catch {
        if (ctrl.signal.aborted) return;
        // No key, no network, or a refused request: read it on the phone instead.
        speakOnPhone();
      }
    },
    [text, stop, speakOnPhone],
  );

  useEffect(() => stop, [stop]);

  return { state, word, elapsed, usedVoice, words, start, stop };
}
