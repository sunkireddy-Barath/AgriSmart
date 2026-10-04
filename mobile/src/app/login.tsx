import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ApiError, api } from '@/api/client';
import type { TokenPair } from '@/api/types';
import { useSession } from '@/auth/session';
import { AppText, Button, Field, Notice, Screen, useErrorText } from '@/components/ui';
import { colors, spacing } from '@/theme';

/** Phone + one-time code. No passwords, no e-mail. */
export default function Login() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { signIn, language } = useSession();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = phone.replace(/\D/g, '').slice(-10);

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

  const requestCode = () =>
    run(async () => {
      const result = await api<{ dev_otp: string | null }>('/auth/otp', {
        method: 'POST',
        body: { phone: digits },
        auth: false,
      });
      setDevCode(result.dev_otp);
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      const tokens = await api<TokenPair>('/auth/login', {
        method: 'POST',
        body: { phone: digits, otp: code, language },
        auth: false,
      });
      await signIn(tokens);
    });

  return (
    <Screen back={false}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <MaterialCommunityIcons name="cellphone-message" size={64} color={colors.primary} />
        <AppText variant="headline" style={{ textAlign: 'center' }}>
          {step === 'phone' ? t('login.title') : t('login.codeTitle')}
        </AppText>
        <AppText muted style={{ textAlign: 'center' }}>
          {step === 'phone' ? t('login.noPassword') : t('login.codeSent', { phone: `+91 ${digits}` })}
        </AppText>
      </View>

      {step === 'phone' ? (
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
          <Button label={t('login.sendCode')} icon="send" onPress={requestCode} loading={busy} disabled={digits.length !== 10} />
        </>
      ) : (
        <>
          <Field
            label={t('login.codeTitle')}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, ''))}
            style={{ fontSize: 30, letterSpacing: 10, textAlign: 'center' }}
            autoFocus
          />
          {devCode ? <Notice>{t('login.devCode', { code: devCode })}</Notice> : null}
          {error ? <Notice tone="danger">{errorText(error)}</Notice> : null}
          <Button label={t('login.verify')} icon="check" onPress={verify} loading={busy} disabled={code.length !== 6} />
          <Button label={t('login.resend')} variant="ghost" onPress={requestCode} disabled={busy} />
          <Button
            label={t('login.changeNumber')}
            variant="ghost"
            onPress={() => {
              setStep('phone');
              setCode('');
              setError(null);
            }}
          />
        </>
      )}
    </Screen>
  );
}
