import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { serverSpeech, useUpdateProfile, useVoices } from '@/api/hooks';
import type { VoiceGender, VoicePreferences } from '@/api/types';
import { useSession } from '@/auth/session';
import { colors, radius, spacing, touch } from '@/theme';
import { setSpeechPace, speak, stopSpeaking } from '@/voice/speech';

import { AppText, Button, Card, Choice, Notice } from './ui';

const PACES = [
  { value: '0.85', key: 'slow' },
  { value: '1', key: 'normal' },
  { value: '1.15', key: 'fast' },
] as const;

/** Lets a farmer pick how AgriSmart sounds: voice and speed, with an instant preview. */
export function VoiceSettings({ preferences }: { preferences: VoicePreferences }) {
  const { t } = useTranslation();
  const { language } = useSession();
  const catalog = useVoices();
  const update = useUpdateProfile();
  const [previewing, setPreviewing] = useState(false);

  const save = (next: Partial<VoicePreferences>) => {
    const merged = { ...preferences, ...next };
    setSpeechPace(merged.pace);
    update.mutate({ voice_preferences: merged });
  };

  async function preview() {
    if (previewing) {
      await stopSpeaking();
      setPreviewing(false);
      return;
    }
    setPreviewing(true);
    const text = t('voice.sampleText');
    await speak(text, language, await serverSpeech(text), () => setPreviewing(false));
  }

  const voices = (catalog.data?.voices ?? []).filter((v) => v.gender === preferences.gender);
  const paceValue = PACES.reduce((best, p) =>
    Math.abs(Number(p.value) - preferences.pace) < Math.abs(Number(best.value) - preferences.pace) ? p : best,
  ).value;

  return (
    <Card>
      <Choice<VoiceGender>
        options={[
          { value: 'female', label: t('voice.female') },
          { value: 'male', label: t('voice.male') },
        ]}
        value={preferences.gender}
        onChange={(gender) => save({ gender, voice: null })}
      />

      {voices.length ? (
        <>
          <AppText variant="bodyStrong" style={{ marginTop: spacing.sm }}>{t('voice.choose')}</AppText>
          {voices.map((voice) => {
            const selected = (preferences.voice ?? voices[0]?.id) === voice.id;
            return (
              <Pressable
                key={voice.id}
                onPress={() => save({ voice: voice.id })}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.voice, selected && styles.voiceSelected]}
              >
                <AppText variant="bodyStrong" style={selected ? { color: colors.primary } : undefined}>{voice.label}</AppText>
                <AppText variant="caption" muted>{voice.description}</AppText>
              </Pressable>
            );
          })}
        </>
      ) : null}

      <AppText variant="bodyStrong" style={{ marginTop: spacing.sm }}>{t('voice.pace')}</AppText>
      <Choice
        options={PACES.map((p) => ({ value: p.value, label: t(`voice.${p.key}`) }))}
        value={paceValue}
        onChange={(value) => save({ pace: Number(value) })}
      />

      {catalog.data && !catalog.data.speech_synthesis ? <Notice>{t('voice.deviceVoice')}</Notice> : null}
      <View style={{ marginTop: spacing.sm }}>
        <Button label={previewing ? t('common.stop') : t('voice.sample')} icon={previewing ? 'stop' : 'play'}
                variant="secondary" onPress={preview} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  voice: {
    minHeight: touch.min,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  voiceSelected: { borderColor: colors.primary, backgroundColor: colors.successSurface },
});
