import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import type { Language } from '@/api/types';
import { speechLocale } from '@/i18n';

/**
 * Speaks an answer. Prefers the server's Indian-language voice (Sarvam/BHASHINI) when the
 * reply carries audio — that voice matches the farmer's chosen voice and pace. Otherwise the
 * phone's own text-to-speech for that language is used, at the farmer's chosen pace.
 */
let player: AudioPlayer | null = null;
let replyFile: File | null = null;
let devicePace = 1;

/** Applied to the phone's own voice; the server voice already carries the pace. */
export function setSpeechPace(pace: number): void {
  devicePace = Math.min(Math.max(pace, 0.75), 1.25);
}

function audioSource(audioBase64: string): string {
  if (Platform.OS === 'web') return `data:audio/wav;base64,${audioBase64}`; // no file system in browsers
  replyFile = new File(Paths.cache, `reply-${Date.now()}.wav`);
  replyFile.create();
  replyFile.write(audioBase64, { encoding: 'base64' });
  return replyFile.uri;
}

export async function speak(
  text: string,
  language: Language,
  audioBase64: string | null,
  onDone: () => void,
): Promise<void> {
  await stopSpeaking();
  await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });

  if (audioBase64) {
    try {
      player = createAudioPlayer({ uri: audioSource(audioBase64) });
      player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          void stopSpeaking();
          onDone();
        }
      });
      player.play();
      return;
    } catch {
      await stopSpeaking(); // fall back to device speech below
    }
  }

  Speech.speak(text, {
    language: speechLocale(language),
    rate: 0.95 * devicePace,
    onDone,
    onStopped: onDone,
    onError: onDone,
  });
}

export async function stopSpeaking(): Promise<void> {
  Speech.stop();
  if (player) {
    player.remove();
    player = null;
  }
  if (replyFile?.exists) replyFile.delete();
  replyFile = null;
}
