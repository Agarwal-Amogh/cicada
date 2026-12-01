import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useState } from 'react';

export type DictationState = 'idle' | 'listening' | 'unavailable' | 'denied';

/**
 * Speaking instead of typing, on the phone only (Decision 0013). Recognition
 * must run on device: Cicada never sends a voice to a server, so if the phone
 * has no offline model for the language, dictation says so instead of going
 * online. Each finished phrase is handed to `onPhrase`; `partial` is the
 * phrase still being heard, shown as a preview.
 */
export function useDictation(onPhrase: (text: string) => void, onProblem: (problem: 'unavailable' | 'denied') => void) {
  const [state, setState] = useState<DictationState>('idle');
  const [partial, setPartial] = useState('');

  useSpeechRecognitionEvent('result', (e) => {
    const text = e.results[0]?.transcript?.trim() ?? '';
    if (e.isFinal) {
      setPartial('');
      if (text) onPhrase(text);
    } else setPartial(text);
  });
  useSpeechRecognitionEvent('end', () => {
    setPartial('');
    setState((s) => (s === 'listening' ? 'idle' : s));
  });
  useSpeechRecognitionEvent('error', (e) => {
    setPartial('');
    const problem = e.error === 'not-allowed' ? 'denied' : e.error === 'language-not-supported' ? 'unavailable' : null;
    setState(problem ?? 'idle');
    if (problem) onProblem(problem);
  });

  const start = useCallback(async () => {
    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
      setState('unavailable');
      onProblem('unavailable');
      return;
    }
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      setState('denied');
      onProblem('denied');
      return;
    }
    setState('listening');
    ExpoSpeechRecognitionModule.start({
      lang: 'en-IN',
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      requiresOnDeviceRecognition: true,
    });
  }, [onProblem]);

  const stop = useCallback(() => {
    ExpoSpeechRecognitionModule.stop();
    setState('idle');
  }, []);

  return { state, partial, start, stop };
}
