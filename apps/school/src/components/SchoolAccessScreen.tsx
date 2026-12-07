import { Link, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Button, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '@minha-escolinha/ui';
import { temporaryPasswordMessages } from './temporary-password-messages';

type SocialProvider = 'google' | 'facebook';
type Role = 'SCHOOL_ADMIN' | 'TEACHER' | 'GUARDIAN';
type SchoolRole = { schoolId: string; schoolName: string; role: Role; schoolActive: boolean };
type School = { id: string; name: string; status: 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'BANNED' };
type Session = { token: string; roles: SchoolRole[]; schools: School[] };

const roleLabels: Record<Role, string> = {
  SCHOOL_ADMIN: 'Administração',
  TEACHER: 'Professor',
  GUARDIAN: 'Responsável',
};

const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

class CoreProblem extends Error {
  constructor(message: string, readonly type?: string) {
    super(message);
  }
}

async function coreRequest<T>(path: string, options: { token?: string; body?: object } = {}): Promise<T> {
  const response = await fetch(apiBase + '/api/school-core/v1' + path, {
    method: options.body ? 'POST' : 'GET',
    headers: {
      ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null) as { detail?: string; type?: string } | null;
    throw new CoreProblem(problem?.detail ?? 'Não foi possível concluir a solicitação.', problem?.type);
  }
  return response.json() as Promise<T>;
}

async function loadSession(token: string): Promise<Session> {
  const [roles, schools] = await Promise.all([
    coreRequest<SchoolRole[]>('/session/memberships', { token }),
    coreRequest<School[]>('/schools', { token }),
  ]);
  return { token, roles, schools };
}

export function SchoolAccessScreen({ invitationToken }: { invitationToken?: string }) {
  const [pendingInvitation, setPendingInvitation] = useState(invitationToken);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changeRequired, setChangeRequired] = useState(false);
  const [session, setSession] = useState<Session>();
  const [selected, setSelected] = useState<SchoolRole>();
  const [inviteEmail, setInviteEmail] = useState('');
  const [creatingSchool, setCreatingSchool] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [schoolSlug, setSchoolSlug] = useState('');
  const [shareLink, setShareLink] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [providers, setProviders] = useState<SocialProvider[]>([]);
  const socialHandled = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || socialHandled.current) return;
    socialHandled.current = true;
    void coreRequest<SocialProvider[]>('/social/providers').then(setProviders).catch(() => setProviders([]));
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get('social');
    if (!outcome) return;
    url.searchParams.delete('social');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    const savedInvitation = window.sessionStorage.getItem('school-social-invitation');
    window.sessionStorage.removeItem('school-social-invitation');
    if (savedInvitation) setPendingInvitation(savedInvitation);
    if (outcome !== 'complete') {
      setError('Não foi possível entrar com a conta social.');
      return;
    }
    setPending(true);
    void (async () => {
      try {
        const response = await fetch(apiBase + '/api/school-core/v1/social/exchange', {
          method: 'POST',
          headers: { 'X-Core-Social-Exchange': 'true' },
        });
        const result = await response.json().catch(() => null) as { token?: string; detail?: string } | null;
        if (!response.ok || !result?.token) throw new Error(result?.detail ?? 'Não foi possível concluir a entrada.');
        if (savedInvitation) {
          await coreRequest('/invitations/accept', { token: result.token, body: { token: savedInvitation } });
          setPendingInvitation(undefined);
        }
        setSession(await loadSession(result.token));
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Falha ao acessar a conta.');
      } finally {
        setPending(false);
      }
    })();
  }, []);

  function startSocial(provider: SocialProvider) {
    if (pendingInvitation) {
      window.sessionStorage.setItem('school-social-invitation', pendingInvitation);
    } else {
      window.sessionStorage.removeItem('school-social-invitation');
    }
    window.location.assign(apiBase + '/api/school-core/oauth2/authorization/' + provider);
  }

  function finishInvitation() {
    setPendingInvitation(undefined);
    if (typeof window !== 'undefined' && window.location?.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }

  async function submit() {
    setPending(true);
    setError('');
    try {
      let loginEmail = email.trim();
      if (pendingInvitation && mode === 'register') {
        const membership = await coreRequest<{ email: string }>('/invitations/accept', {
          body: { token: pendingInvitation, account: { displayName: name.trim(), password } },
        });
        loginEmail = membership.email;
        setEmail(loginEmail);
        setMode('signin');
        finishInvitation();
      }
      if (!pendingInvitation && mode === 'register') {
        await coreRequest('/registration', { body: { email: loginEmail, displayName: name.trim(), password } });
        setMode('signin');
      }
      const login = changeRequired
        ? await coreRequest<{ token: string }>('/session/temporary-password', {
            body: { email: loginEmail, temporaryPassword: password, newPassword },
          })
        : await coreRequest<{ token: string }>('/session', { body: { email: loginEmail, password } });
      if (changeRequired) setPassword(newPassword);
      setNewPassword('');
      setChangeRequired(false);
      if (pendingInvitation && mode === 'signin') {
        await coreRequest('/invitations/accept', { token: login.token, body: { token: pendingInvitation } });
        finishInvitation();
      }
      setSession(await loadSession(login.token));
      setPassword('');
    } catch (failure) {
      if (failure instanceof CoreProblem && failure.type === 'urn:minha-escolinha:password-change-required') {
        setChangeRequired(true);
      }
      setError(failure instanceof Error ? failure.message : 'Falha ao acessar a conta.');
    } finally {
      setPending(false);
    }
  }

  async function createSchool() {
    if (!session) return;
    setPending(true);
    setError('');
    try {
      const school = await coreRequest<School>('/schools', {
        token: session.token,
        body: { name: schoolName.trim(), slug: schoolSlug.trim(), locale: 'pt-BR',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
      });
      setSession({ ...session, schools: [...session.schools, school] });
      setCreatingSchool(false);
      setSchoolName('');
      setSchoolSlug('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Falha ao cadastrar escola.');
    } finally {
      setPending(false);
    }
  }

  async function issueInvite() {
    if (!session || selected?.role !== 'SCHOOL_ADMIN') return;
    setPending(true);
    setError('');
    setShareLink('');
    try {
      const issued = await coreRequest<{ link: string }>('/schools/' + selected.schoolId + '/invitations', {
        token: session.token,
        body: { email: inviteEmail.trim(), role: 'SCHOOL_ADMIN' },
      });
      setShareLink(issued.link);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Falha ao emitir convite.');
    } finally {
      setPending(false);
    }
  }

  const title = session ? 'Escolha como acessar' : changeRequired ? temporaryPasswordMessages.title :
    pendingInvitation ? 'Aceitar convite' : 'Entrar';
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title }} />
      <Text style={styles.heading}>{title}</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {!session ? (
        <>
          {mode === 'register' ? (
            <TextInput accessibilityLabel="Nome" placeholder="Nome" style={styles.input} value={name} onChangeText={setName} />
          ) : null}
          {mode === 'signin' || !pendingInvitation ? (
            <TextInput accessibilityLabel="E-mail" placeholder="E-mail" style={styles.input} value={email}
              keyboardType="email-address" autoCapitalize="none" onChangeText={setEmail} />
          ) : null}
          <TextInput accessibilityLabel="Senha" placeholder="Senha" style={styles.input} secureTextEntry
            value={password} onChangeText={setPassword} />
          {changeRequired && (
            <TextInput accessibilityLabel={temporaryPasswordMessages.newPassword}
              placeholder={temporaryPasswordMessages.newPassword} style={styles.input} secureTextEntry
              value={newPassword} onChangeText={setNewPassword} />
          )}
          <Button title={changeRequired ? temporaryPasswordMessages.submit : mode === 'register' ? (pendingInvitation ? 'Criar conta e aceitar' : 'Cadastrar') :
            pendingInvitation ? 'Entrar e aceitar' : 'Entrar'}
            disabled={pending || !password || (changeRequired && !newPassword) || (mode === 'register' && !name.trim())
              || ((mode === 'signin' || !pendingInvitation) && !email.trim())} onPress={submit} />
          <Button title={mode === 'signin' ? 'Criar conta local' : 'Já tenho uma conta'} disabled={pending}
            onPress={() => { setError(''); setChangeRequired(false); setMode(mode === 'signin' ? 'register' : 'signin'); }} />
          {providers.map(provider => (
            <Button key={provider} title={provider === 'google' ? 'Continuar com Google' : 'Continuar com Facebook'}
              disabled={pending} onPress={() => startSocial(provider)} />
          ))}
        </>
      ) : (
        <>
          {session.schools.filter(school => school.status === 'PENDING').map(school => (
            <Text key={school.id}>{school.name} · Aguardando confirmação do pagamento</Text>
          ))}
          {session.roles.length === 0 ? <Text>Nenhum vínculo ativo com uma escola.</Text> : null}
          {creatingSchool ? (
            <View style={styles.area}>
              <TextInput accessibilityLabel="Nome da escola" placeholder="Nome da escola" style={styles.input}
                value={schoolName} onChangeText={setSchoolName} />
              <TextInput accessibilityLabel="Identificador da escola" placeholder="Identificador (ex. escola-sol)"
                style={styles.input} value={schoolSlug} autoCapitalize="none" onChangeText={setSchoolSlug} />
              <Button title="Cadastrar escola" disabled={pending || !schoolName.trim() || !schoolSlug.trim()}
                onPress={createSchool} />
              <Button title="Cancelar" disabled={pending} onPress={() => setCreatingSchool(false)} />
            </View>
          ) : (
            <Button title="Cadastrar nova escola" disabled={pending} onPress={() => setCreatingSchool(true)} />
          )}
          {session.roles.map(role => (
            <Button key={role.schoolId + role.role} title={role.schoolName + ' · ' + roleLabels[role.role]}
              disabled={pending} onPress={() => { setShareLink(''); setError(''); setSelected(role); }} />
          ))}
          {selected ? (
            <View style={styles.area}>
              {selected.role === 'SCHOOL_ADMIN' ? (
                <Link href={{ pathname: '/management', params: { schoolId: selected.schoolId, role: selected.role } }}>Gestão escolar</Link>
              ) : null}
              {selected.schoolActive ? (
                <>
                  <Link href={{ pathname: '/communication', params: { schoolId: selected.schoolId, role: selected.role } }}>Comunicação</Link>
                  <Link href={{ pathname: '/agenda', params: { schoolId: selected.schoolId, role: selected.role } }}>Agenda Digital</Link>
                </>
              ) : (
                <Text>Agenda Digital e Comunicação aguardam a ativação da escola.</Text>
              )}
              {selected.role === 'SCHOOL_ADMIN' ? (
                <>
                  <TextInput accessibilityLabel="E-mail do novo administrador" placeholder="E-mail do novo administrador"
                    style={styles.input} value={inviteEmail} keyboardType="email-address" autoCapitalize="none"
                    onChangeText={setInviteEmail} />
                  <Button title="Gerar link para outro administrador" disabled={pending || !inviteEmail.trim()}
                    onPress={issueInvite} />
                  {shareLink ? <Text selectable accessibilityLabel="Link de convite">{shareLink}</Text> : null}
                </>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.lg, gap: theme.spacing.md, width: '100%', maxWidth: 600, alignSelf: 'center' },
  heading: { fontSize: 24, fontWeight: '700', color: theme.colors.text },
  input: { padding: theme.spacing.md, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius,
    backgroundColor: theme.colors.surface, color: theme.colors.text },
  area: { gap: theme.spacing.md },
  error: { color: theme.colors.text },
});
