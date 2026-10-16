import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ApiError, api } from '@/api/client';
import type { TokenPair } from '@/api/types';
import { useSession } from '@/auth/session';
import { AppText, Button, Field, Notice, Screen, useErrorText } from '@/components/ui';
import { config, saveServerAddress } from '@/config';
import { colors, spacing } from '@/theme';

type Method = 'phone' | 'email';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A one-time code by SMS (phone number) or by e-mail. No passwords. */
export default function Login() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { signIn, language } = useSession();
  const [method, setMethod] = useState<Method>('phone');
  const [offered, setOffered] = useState<Record<Method, boolean>>({ phone: true, email: true });
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'identity' | 'code'>('identity');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showServer, setShowServer] = useState(false);
  const [server, setServer] = useState(config.apiUrl);

  const digits = phone.replace(/\D/g, '').slice(-10);
  const address = email.trim().toLowerCase();
  const identity = method === 'phone' ? { phone: digits } : { email: address };
  const ready = method === 'phone' ? digits.length === 10 : EMAIL_PATTERN.test(address);

  // Offer only the sign-in methods this server supports (e.g. e-mail only, when SMS is not set up).
  useEffect(() => {
    api<Record<Method, boolean>>('/auth/methods', { auth: false })
      .then((methods) => {
        setOffered(methods);
        setMethod((current) => (methods[current] ? current : methods.phone ? 'phone' : 'email'));
      })
      .catch(() => undefined);
  }, [server]);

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
      const result = await api<{ dev_otp: string | null }>('/auth/otp', { method: 'POST', body: identity, auth: false });
      setDevCode(result.dev_otp);
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      const tokens = await api<TokenPair>('/auth/login', {
        method: 'POST',
        body: { ...identity, otp: code, language },
        auth: false,
      });
      await signIn(tokens);
    });

  const applyServer = () =>
    run(async () => {
      setServer(await saveServerAddress(server));
    });

  const switchMethod = (next: Method) => {
    setMethod(next);
    setError(null);
  };

  const both = offered.phone && offered.email;

  return (
    <Screen back={false}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <MaterialCommunityIcons
          name={method === 'phone' ? 'cellphone-message' : 'email-fast-outline'}
          size={64}
          color={colors.primary}
        />
        <AppText variant="headline" style={{ textAlign: 'center' }}>
          {step === 'identity' ? (method === 'phone' ? t('login.title') : t('login.titleEmail')) : t('login.codeTitle')}
        </AppText>
        <AppText muted style={{ textAlign: 'center' }}>
          {step === 'identity'
            ? method === 'phone'
              ? t('login.noPassword')
              : t('login.noPasswordEmail')
            : method === 'phone'
              ? t('login.codeSent', { phone: `+91 ${digits}` })
              : t('login.codeSentEmail', { email: address })}
        </AppText>
      </View>

      {step === 'identity' ? (
        <>
          {method === 'phone' ? (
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
          ) : (
            <Field
              label={t('login.email')}
              placeholder={t('login.emailPlaceholder')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              maxLength={120}
              value={email}
              onChangeText={setEmail}
            />
          )}
          {error ? <Notice tone="danger">{errorText(error)}</Notice> : null}
          <Button label={t('login.sendCode')} icon="send" onPress={requestCode} loading={busy} disabled={!ready} />
          {both ? (
            <Button
              label={method === 'phone' ? t('login.useEmail') : t('login.usePhone')}
              variant="ghost"
              onPress={() => switchMethod(method === 'phone' ? 'email' : 'phone')}
            />
          ) : null}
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
            label={method === 'phone' ? t('login.changeNumber') : t('login.changeEmail')}
            variant="ghost"
            onPress={() => {
              setStep('identity');
              setCode('');
              setError(null);
            }}
          />
        </>
      )}

      <Button
        label={t('login.server')}
        icon="server-network"
        variant="ghost"
        onPress={() => setShowServer((open) => !open)}
      />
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
