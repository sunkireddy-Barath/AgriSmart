import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ApiError, api } from '@/api/client';
import type { TokenPair } from '@/api/types';
import { useSession } from '@/auth/session';
import { PIN_LENGTH, PinField } from '@/components/PinField';
import { AppText, Button, Field, Notice, Screen, useErrorText } from '@/components/ui';
import { config, saveServerAddress } from '@/config';
import { colors, spacing } from '@/theme';

/** Mobile number, then a 4-digit PIN: chosen (twice) the first time, entered afterwards. */
export default function Login() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { signIn, language } = useSession();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [repeat, setRepeat] = useState('');
  // null until the server has said whether this number already has a PIN.
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showServer, setShowServer] = useState(false);
  const [server, setServer] = useState(config.apiUrl);

  const digits = phone.replace(/\D/g, '').slice(-10);
  const mismatch = hasPin === false && repeat.length === PIN_LENGTH && repeat !== pin;
  const ready = pin.length === PIN_LENGTH && (hasPin === true || repeat === pin);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof ApiError ? e.code : 'generic');
    } finally {
      setBusy(false);
    }
  }

  const next = () =>
    run(async () => {
      const result = await api<{ has_pin: boolean }>('/auth/pin/status', {
        method: 'POST',
        body: { phone: digits },
        auth: false,
      });
      setHasPin(result.has_pin);
    });

  const submit = () =>
    run(async () => {
      const tokens = await api<TokenPair>('/auth/pin', {
        method: 'POST',
        body: { phone: digits, pin, language },
        auth: false,
      });
      await signIn(tokens);
    });

  const changeNumber = () => {
    setHasPin(null);
    setPin('');
    setRepeat('');
    setError(null);
  };

  const applyServer = () =>
    run(async () => {
      setServer(await saveServerAddress(server));
      changeNumber();
    });

  return (
    <Screen back={false}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <MaterialCommunityIcons name={hasPin === null ? 'cellphone' : 'lock-outline'} size={64} color={colors.primary} />
        <AppText variant="headline" style={{ textAlign: 'center' }}>
          {hasPin === null ? t('login.title') : hasPin ? t('login.pinTitle') : t('login.createPin')}
        </AppText>
        {hasPin === null ? null : <AppText muted>+91 {digits}</AppText>}
      </View>

      {hasPin === null ? (
        <>
          <Field
            label={t('login.phone')}
            placeholder={t('login.phonePlaceholder')}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            maxLength={14}
            value={phone}
            onChangeText={setPhone}
            style={{ fontSize: 26, letterSpacing: 2 }}
          />
          {error ? <Notice tone="danger">{errorText(error)}</Notice> : null}
          <Button label={t('common.continue')} icon="arrow-right" onPress={next} loading={busy} disabled={digits.length !== 10} />
        </>
      ) : (
        <>
          <PinField label={t('login.pin')} value={pin} onChange={setPin} autoFocus />
          {hasPin ? null : <PinField label={t('login.confirmPin')} value={repeat} onChange={setRepeat} />}
          {mismatch ? <Notice tone="warning">{t('login.pinMismatch')}</Notice> : null}
          {error ? <Notice tone="danger">{errorText(error)}</Notice> : null}
          <Button label={t('common.continue')} icon="check" onPress={submit} loading={busy} disabled={!ready} />
          {hasPin ? <Notice>{t('login.forgotHelp')}</Notice> : null}
          <Button label={t('login.changeNumber')} variant="ghost" onPress={changeNumber} />
        </>
      )}

      <Button label={t('login.server')} icon="server-network" variant="ghost" onPress={() => setShowServer((open) => !open)} />
      {showServer ? (
        <View style={{ gap: spacing.sm }}>
          <Field
            label={t('login.server')}
            hint={t('login.serverHint')}
            placeholder="https://"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={server}
            onChangeText={setServer}
          />
          <Button label={t('login.saveServer')} icon="content-save" variant="secondary" onPress={applyServer} loading={busy} />
        </View>
      ) : null}
    </Screen>
  );
}
