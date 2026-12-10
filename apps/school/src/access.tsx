import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { ApiError, loginFields, passwordChangeType, registrationFields, type Provider, type Session, type Values } from '@minha-escolinha/api-client';
import { brand, design } from '@minha-escolinha/ui';
import { publicClient, useAccount } from './session';
import { BrandMark, Button, Form, LanguageButton, Loading, Notice, errorText, ui } from './ui';

const invitationKey = 'school-social-invitation';
export function AccessFrame({ children, registration = false }: { children: ReactNode; registration?: boolean }) {
  const { locale, changeLanguage, t } = useAccount();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const identity = <View style={ui.row}><BrandMark /><Text style={ui.label}>{brand}</Text></View>;
  const language = <LanguageButton locale={locale} changeLanguage={changeLanguage} />;
  if (registration && Platform.OS === 'web') return <SafeAreaView style={ui.background}>
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        {wide && <View style={{ width: '36%', maxWidth: 470, backgroundColor: design.color.rail, gap: 24, padding: 40,
          borderRightWidth: 1, borderRightColor: design.color.line }}>
          {identity}
          <View style={{ marginTop: 72, gap: 14 }}>
            <Image source={require('./direction-icons/school.png')} accessible={false}
              style={{ width: 74, height: 74, borderRadius: 37 }} />
            <Text style={ui.title}>{t('schoolSetupTitle')}</Text>
            <Text style={[ui.muted, { fontSize: 16, lineHeight: 24 }]}>{t('schoolSetupHelp')}</Text>
          </View>
        </View>}
        <View style={{ flex: 1, minWidth: 0, backgroundColor: design.color.surface, paddingHorizontal: wide ? 36 : 20,
          paddingVertical: wide ? 30 : 20, gap: 24 }}>
          <View style={[ui.row, { width: '100%', maxWidth: 680, alignSelf: 'center', justifyContent: wide ? 'flex-end' : 'space-between' }]}>
            {!wide && identity}{language}
          </View>
          <View style={{ gap: 16, width: '100%', maxWidth: 660, alignSelf: 'center', paddingBottom: 20 }}>{children}</View>
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
  return <SafeAreaView style={ui.background}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 }} keyboardShouldPersistTaps="handled">
        <View style={[ui.surface, { width: '100%', maxWidth: 490, padding: 24 }]}>
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            {identity}{language}
          </View>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
export function SignIn({ token, registerFirst = false }: { token?: string; registerFirst?: boolean }) {
  const { api, t, locale, login, session, expired, memberships } = useAccount();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register' | 'invite'>(token ? 'invite' : registerFirst ? 'register' : 'login');
  const [temporary, setTemporary] = useState<Values>();
  const [suggestedEmail, setSuggestedEmail] = useState('');
  const [feedback, setFeedback] = useState('');
  const [remote, setRemote] = useState('');
  const [exchangeBusy, setExchangeBusy] = useState(false);
  const handled = useRef(false);
  const queued = useRef(token);
  const lock = useRef(false);
  const providers = useQuery({ queryKey: ['providers'], queryFn: api.providers, enabled: Platform.OS === 'web' && !session });
  async function complete(data: Session, invitation?: string) {
    if (invitation) {
      try { await publicClient(locale, data.token).acceptInvitation(invitation); }
      catch (error) { await publicClient(locale, data.token).logout().catch(() => undefined); throw error; }
    }
    login(data);
    if (token || invitation) router.replace('/');
  }
  useEffect(() => {
    if (Platform.OS !== 'web' || handled.current) return;
    handled.current = true;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('social')) return;
    const outcome = url.searchParams.get('social');
    url.searchParams.delete('social');
    window.history.replaceState(null, '', url);
    const invitation = window.sessionStorage.getItem(invitationKey) ?? undefined;
    const returnToRegistration = window.sessionStorage.getItem('school-social-registration') === 'true';
    window.sessionStorage.removeItem(invitationKey);
    window.sessionStorage.removeItem('school-social-registration');
    if (outcome !== 'complete') { setRemote(t('socialError')); return; }
    queued.current = invitation;
    setExchangeBusy(true);
    void api.exchange().then(async data => {
      await complete(data, invitation);
      if (returnToRegistration) router.replace('/cadastrar-escola');
    })
      .catch(error => setRemote(errorText(error, t))).finally(() => setExchangeBusy(false));
  }, []);
  function social(provider: Provider) {
    if (queued.current) window.sessionStorage.setItem(invitationKey, queued.current);
    if (registerFirst) window.sessionStorage.setItem('school-social-registration', 'true');
    window.location.assign(api.socialUrl(provider));
  }
  async function submit(v: Values) {
    const payload = { displayName: v.displayName?.trim() ?? '', email: v.email?.trim() ?? '', password: v.password };
    setRemote('');
    if (mode === 'invite' && !session && queued.current) {
      const membership = await api.acceptInvitation(queued.current, { displayName: payload.displayName, password: payload.password });
      queued.current = undefined;
      setSuggestedEmail(membership.email);
      setFeedback(t('success'));
      setMode('login');
      return;
    }
    if (mode === 'register') {
      await api.register({ ...payload, phone: v.phone.trim() || undefined, cpf: v.cpf.trim() || undefined });
      setSuggestedEmail(payload.email);
      setFeedback(t('success')); setMode('login'); return;
    }
    try {
      const data = temporary ? await api.replacePassword(payload.email, v.password, v.newPassword) : await api.login(payload.email, payload.password);
      await complete(data, queued.current);
    } catch (error) {
      if (!temporary && error instanceof ApiError && error.type === passwordChangeType) setTemporary(v);
      else throw error;
    }
  }
  const title = temporary ? 'passwordTitle' : mode === 'invite' || (session && token) ? 'schoolInvite' : mode === 'register' ? 'signUp' : 'welcome';
  return <AccessFrame registration={registerFirst}><Text style={ui.title} accessibilityRole="header">{t(title)}</Text>
    {mode === 'login' && !temporary && <Text style={ui.muted}>{t('schoolIntro')}</Text>}
    {expired && <Notice text={t('expiredSession')} error />}
    {feedback && <Notice text={feedback} />}{remote && <Notice text={remote} error />}
    {exchangeBusy ? <Loading t={t} /> : session && token ? <>
      <Button label={t('accept')} onPress={() => {
        if (lock.current) return;
        lock.current = true; setExchangeBusy(true);
        void api.acceptInvitation(token).then(async () => { await memberships.refetch(); router.replace('/'); })
          .catch(e => setRemote(errorText(e, t))).finally(() => { lock.current = false; setExchangeBusy(false); });
      }} /><Button label={t('cancel')} variant="line" onPress={() => router.replace('/')} />
    </> : <>
      <Form key={mode + String(!!temporary)} initial={temporary ?? (mode === 'login' ? { email: suggestedEmail } : undefined)}
        t={t} fields={temporary ? [...loginFields, { name: 'newPassword', kind: 'password', required: true, min: 12, max: 72 }]
          : mode === 'invite' ? registrationFields.filter(field => field.name === 'displayName' || field.name === 'password')
            : mode === 'register' ? registrationFields : loginFields}
        label={temporary ? 'changePassword' : mode === 'invite' ? 'accept' : mode === 'register' ? 'signUp' : 'signIn'}
        passwordToggle={mode === 'login'} submit={submit} />
      <Button variant="line" label={t(mode === 'login' && !temporary ? (queued.current ? 'schoolInvite' : 'signUp') : 'haveAccount')}
        onPress={() => { setMode(mode === 'login' && !temporary ? (queued.current ? 'invite' : 'register') : 'login'); setTemporary(undefined); }} />
      {!temporary && providers.data?.map(provider => <Button key={provider} variant="line" label={t(provider)}
        icon={provider === 'google' ? <Image source={require('./google-g.png')} accessible={false}
          resizeMode="contain" style={{ width: 18, height: 18 }} /> : undefined}
        onPress={() => social(provider)} />)}
    </>}
  </AccessFrame>;

}
