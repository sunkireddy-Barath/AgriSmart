import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ApiError, api } from '@/api/client';
import { useSession } from '@/auth/session';
import { PIN_LENGTH, PinField } from '@/components/PinField';
import { AppText, Button, Notice, Screen, useErrorText } from '@/components/ui';
import { colors, spacing } from '@/theme';

/** Shown over the app every time it is opened, until the PIN is entered. */
export function LockScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { unlock, signOut } = useSession();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      await api('/auth/pin/unlock', { method: 'POST', body: { pin } });
      unlock();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      // No PIN on the account (reset by the team): sign in again to choose one.
      if (code === 'pin_not_set') await signOut();
      setError(code);
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back={false}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <MaterialCommunityIcons name="lock-outline" size={64} color={colors.primary} />
        <AppText variant="headline" style={{ textAlign: 'center' }}>{t('login.pinTitle')}</AppText>
      </View>
      <PinField label={t('login.pin')} value={pin} onChange={setPin} autoFocus />
      {error ? <Notice tone="danger">{errorText(error)}</Notice> : null}
      <Button label={t('login.unlock')} icon="lock-open-variant-outline" onPress={open} loading={busy}
              disabled={pin.length !== PIN_LENGTH} />
      <Notice>{t('login.forgotHelp')}</Notice>
      <Button label={t('profile.signOut')} variant="ghost" onPress={signOut} />
    </Screen>
  );
}
