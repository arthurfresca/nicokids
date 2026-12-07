import { createRoot } from 'react-dom/client';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { brand, theme } from '@minha-escolinha/ui';
import { coreRequest, type Session, type School, type TemporaryAccess } from './core-api';
import { schoolProvisioning } from './school-provisioning-messages';
import { Records, classroomCollection, membershipCollection, schoolCollection, userCollection } from './records';
import { ServiceStatusPanel } from './ServiceStatus';
import './styles.css';
import './management.css';

type Tab = 'schools' | 'users' | 'services';
const tabs: { id: Tab; label: string }[] = [
  { id: 'schools', label: 'Escolas' },
  { id: 'users', label: 'Usuários' },
  { id: 'services', label: 'Serviços' },
];

const colors = Object.fromEntries(
  Object.entries(theme.colors).map(([name, color]) => ['--' + name, color]),
) as CSSProperties;

function LoginForm({ onLogin }: { onLogin: (session: Session) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      const session = await coreRequest<Session>('/session', { method: 'POST', data });
      if (!session.user.platformAdmin) {
        await coreRequest('/session', { method: 'DELETE', token: session.token });
        setError('Este painel requer acesso de administrador da plataforma.');
        return;
      }
      onLogin(session);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="signin">
      <h2>Entrar</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <form onSubmit={(event) => void signIn(event)}>
        <label>E-mail<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
        <label>Senha<input name="password" type="password" autoComplete="current-password" required maxLength={72} /></label>
        <button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </section>
  );
}

function Workspace({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('schools');
  const [school, setSchool] = useState<School | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const { token, user } = session;

  const [moderating, setModerating] = useState(false);
  const [moderationError, setModerationError] = useState('');
  const [schoolRevision, setSchoolRevision] = useState(0);
  const [temporaryAccess, setTemporaryAccess] = useState<TemporaryAccess>();

  async function activate(item: School) {
    if (!window.confirm(schoolProvisioning.confirmPayment(item.name))) return;
    setModerating(true);
    setModerationError('');
    try {
      await coreRequest('/schools/' + item.id + '/activation', { token, method: 'PUT' });
      setSchoolRevision(revision => revision + 1);
    } catch (error) {
      setModerationError(error instanceof Error ? error.message : schoolProvisioning.activationError);
    } finally {
      setModerating(false);
    }
  }

  async function setBanned(item: School) {
    const banned = item.status !== 'BANNED';
    if (!window.confirm((banned ? 'Banir ' : 'Remover o banimento de ') + item.name + '?')) return;
    setModerating(true);
    setModerationError('');
    try {
      await coreRequest('/schools/' + item.id + '/ban', { token, method: 'PUT', data: { banned } });
      setSchoolRevision(revision => revision + 1);
    } catch (error) {
      setModerationError(error instanceof Error ? error.message : 'Falha ao atualizar o banimento.');
    } finally {
      setModerating(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await coreRequest('/session', { method: 'DELETE', token });
    } finally {
      onLogout();
    }
  }

  return (
    <>
      <div className="toolbar">
        <nav aria-label="Administração">
          {tabs.map(({ id, label }) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined}
              onClick={() => { setTab(id); setSchool(null); }}>{label}</button>
          ))}
        </nav>
        <div className="actions account">
          <span>{user.displayName}</span>
          <button type="button" disabled={signingOut} onClick={() => { void signOut().catch(() => {}); }}>Sair</button>
        </div>
      </div>
      {tab === 'services' && <ServiceStatusPanel />}
      {tab === 'users' && <Records collection={userCollection} token={token} />}
      {tab === 'schools' && (school ? (
        <div className="school-detail">
          <button type="button" onClick={() => setSchool(null)}>Voltar para escolas</button>
          <h2>{school.name}</h2>
          <Records key={school.id + '-members'} collection={membershipCollection(school.id)} token={token} />
          <Records key={school.id + '-rooms'} collection={classroomCollection(school.id)} token={token} />
        </div>
      ) : (
        <>
          {moderationError && <p className="error" role="alert">{moderationError}</p>}
          {temporaryAccess && (
            <section className="records">
              <h2>{schoolProvisioning.temporaryAccess}</h2>
              <p>{schoolProvisioning.sharePrivately}</p>
              <p>{temporaryAccess.email}</p>
              <p><code>{temporaryAccess.password}</code></p>
              <p>{schoolProvisioning.expires(new Date(temporaryAccess.expiresAt).toLocaleString())}</p>
              <button type="button" onClick={() => setTemporaryAccess(undefined)}>{schoolProvisioning.dismiss}</button>
            </section>
          )}
          <Records key={schoolRevision} collection={schoolCollection} token={token}
            onCreated={item => setTemporaryAccess(item.temporaryAccess)}
            rowAction={(item) => (
              <>
                {item.status !== 'BANNED' && (
                  <button type="button" disabled={moderating} onClick={() => setSchool(item)}>Gerenciar</button>
                )}
                {!item.active && item.status !== 'BANNED' && (
                  <button type="button" disabled={moderating} onClick={() => void activate(item)}>
                    {schoolProvisioning.activate}
                  </button>
                )}
                <button type="button" disabled={moderating} onClick={() => void setBanned(item)}>
                  {item.status === 'BANNED' ? 'Remover banimento' : 'Banir'}
                </button>
              </>
            )} />
        </>
      ))}
    </>
  );
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  return (
    <main style={colors}>
      <header><p>{brand}</p><h1>Administração da plataforma</h1></header>
      {session ? <Workspace session={session} onLogout={() => setSession(null)} /> : <LoginForm onLogin={setSession} />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
