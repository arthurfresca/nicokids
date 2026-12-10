import { createRoot } from 'react-dom/client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, CircleCheck, Clock, Gauge, House, Menu, School as SchoolIcon, Users } from 'lucide-react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, collections, coreClient, fetchServiceStatus, loginFields, ownerFields, passwordChangeType,
  schoolCollection, schoolFields, schoolLocationFields, schoolProfile, schoolValues, userCollection,
  type Collection, type CoreClient, type Field, type Locale, type ManagedCollection, type RowStatus, type Session, type Values } from '@minha-escolinha/api-client';
import { brand, design, featureAccents, languageFlags, translator, type MessageKey, type Translate } from '@minha-escolinha/ui';
import { Avatar, Form, Notice, errorText } from './ui';
import { Confirm, Records } from './records-view';
import './styles.css';

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30000 } } });
const tokens = {
  ...Object.fromEntries(Object.entries(design.color).map(([key, value]) => ['--' + key, value])),
  '--control': design.size.control + 'px', '--rail-full': design.size.rail + 'px', '--rail-compact': design.size.compactRail + 'px',
  '--content-width': design.size.content + 'px', '--radius-field': design.radius.field + 'px',
  '--radius-panel': design.radius.panel + 'px', '--space-md': design.space.md + 'px', '--space-xl': design.space.xl + 'px',
  '--body-size': design.font.body + 'px', '--shadow': design.shadow.browser,
} as CSSProperties;
const services = [['school-core', 'core'], ['communication', 'communication'], ['digital-agenda', 'agenda'], ['billing', 'billing']] as const;
const tabs = ['home', 'schools', 'users', 'services'] as const;
const navIcons = [House, SchoolIcon, Users, Gauge];
const statIcons = [SchoolIcon, CircleCheck, Clock, Users];

function Health({ t }: { t: Translate }) {
  const health = useQuery({ queryKey: ['services'], queryFn: ({ signal }) =>
    Promise.all(services.map(async ([service, label]) => ({ label, status: await fetchServiceStatus(service, '', signal) }))) });
  return <section className="surface health"><div className="bar"><h2>{t('services')}</h2>
    <button className="secondary" disabled={health.isFetching} onClick={() => void health.refetch()}>{t('refresh')}</button></div>
    {health.isFetching && <div className="progress" role="status" aria-label={t('loading')} />}
    {health.data?.map(({ label, status }) => <div className="health-row" key={label}><strong>{t(label)}</strong>
      <span className={'badge ' + (status === 'available' ? 'active' : 'inactive')}>{t(status === 'available' ? 'serviceUp' : 'serviceDown')}</span></div>)}
  </section>;
}

function AdminAuth({ api, t, login, message }: { api: CoreClient; t: Translate; login: (session: Session) => void; message: string }) {
  const [temporary, setTemporary] = useState<Values>();
  async function submit(v: Values) {
    try {
      const session = temporary ? await api.replacePassword(v.email.trim(), v.password, v.newPassword) : await api.login(v.email.trim(), v.password);
      if (!session.user.platformAdmin) {
        await coreClient({ token: session.token, locale: 'pt-BR' }).logout().catch(() => undefined);
        throw new ApiError(403, t('forbidden'));
      }
      login(session);
    } catch (error) {
      if (!temporary && error instanceof ApiError && error.type === passwordChangeType) setTemporary(v);
      else throw error;
    }
  }
  return <><h1>{t(temporary ? 'passwordTitle' : 'welcome')}</h1><p>{t('adminIntro')}</p>
    <Form key={String(!!temporary)} initial={temporary} fields={temporary ? [...loginFields,
      { name: 'newPassword', kind: 'password', required: true, min: 12, max: 72 }] : loginFields}
      t={t} submit={submit} label={temporary ? 'changePassword' : 'signIn'} remote={message} passwordToggle /></>;
}

function Dashboard({ api, t, locale }: { api: CoreClient; t: Translate; locale: Locale }) {
  const schools = useQuery({ queryKey: ['schools', locale], queryFn: ({ signal }) => api.schools.list(signal) });
  const users = useQuery({ queryKey: ['users', 'count', locale], queryFn: ({ signal }) => api.users.list(signal) });
  const stats = [
    { label: 'schools', count: schools.data?.length, url: '#/schools' },
    { label: 'active', count: schools.data?.filter(s => s.status === 'ACTIVE').length, url: '#/schools' },
    { label: 'pending', count: schools.data?.filter(s => s.status === 'PENDING').length, url: '#/schools' },
    { label: 'users', count: users.data?.length, url: '#/users' },
  ] as const;
  const error = schools.error || users.error;
  return <>{error && <Notice error>{errorText(error, t)} <button className="secondary" onClick={() => { void schools.refetch(); void users.refetch(); }}>{t('retry')}</button></Notice>}
    <div className="stats">{stats.map((stat, index) => {
      const Icon = statIcons[index];
      const accent = featureAccents[index];
      return <a href={stat.url} key={stat.label} className="surface stat">
        <span className="stat-icon" style={{ backgroundColor: accent.background, color: accent.foreground }}>
          <Icon size={22} aria-hidden />
        </span>
        <span>{t(stat.label)}</span><strong>{stat.count === undefined ? '—' : new Intl.NumberFormat(locale).format(stat.count)}</strong>
      </a>;
    })}</div><Health t={t} /></>;
}

function schoolRecords(api: CoreClient, locationFields?: Field[]): Collection {
  return {
    list: async signal => (await api.schools.list(signal)).map(s => ({
      id: s.id, title: s.name, subtitle: s.email ?? '', status: s.status.toLowerCase() as RowStatus, values: schoolValues(s),
    })),
    create: locationFields ? async v => {
      const result = await api.schools.create({ ...schoolProfile(v), owner: { email: v.ownerEmail.trim(), displayName: v.ownerName.trim() } });
      return { secret: result.temporaryAccess?.password, email: result.temporaryAccess?.email, expiresAt: result.temporaryAccess?.expiresAt };
    } : undefined,
    fields: () => [...schoolFields, ...(locationFields ?? []), ...ownerFields], deleteLabel: 'deactivate',
  };
}
function SchoolList({ api, t, locale }: { api: CoreClient; t: Translate; locale: Locale }) {
  const catalog = useQuery({ queryKey: ['locations', 'BR'], queryFn: ({ signal }) => api.locations(signal) });
  return <>
    {catalog.error && <Notice error>{errorText(catalog.error, t)} <button onClick={() => void catalog.refetch()}>{t('retry')}</button></Notice>}
    <Records t={t} locale={locale} cache={['schools', 'records']}
      records={schoolRecords(api, catalog.data && schoolLocationFields(catalog.data, locale))}
      view={row => <a className="button secondary" href={'#/schools/' + row.id}>{t('view')}</a>} />
  </>;
}
function SchoolDetail({ id, section, t, api, locale }: { id: string; section: string; t: Translate; api: CoreClient; locale: Locale }) {
  const query = useQuery({ queryKey: ['school', id, locale], queryFn: ({ signal }) => api.schools.get(id, signal) });
  const cache = useQueryClient();
  const catalog = useQuery({ queryKey: ['locations', 'BR'], queryFn: ({ signal }) => api.locations(signal),
    enabled: !collections.some(key => key === section) });
  const [action, setAction] = useState<'ban' | 'unban' | 'activate' | 'deactivate'>();
  const [saved, setSaved] = useState(false);
  const school = query.data;
  if (query.error) return <Notice error>{errorText(query.error, t)} <button onClick={() => void query.refetch()}>{t('retry')}</button></Notice>;
  if (!school) return <div className="progress" role="status" aria-label={t('loading')} />;
  const managed = collections.find(key => key === section);
  const items = ['settings', ...collections] as const;
  const pageUrl = '#/schools/' + id;
  async function refresh() {
    setSaved(true);
    await Promise.all([cache.invalidateQueries({ queryKey: ['school', id] }), cache.invalidateQueries({ queryKey: ['schools'] })]);
  }
  return <><div className="breadcrumbs"><a href="#/schools">{t('schools')}</a><span>›</span><span>{school.name}</span></div>
    <div className="page-heading"><div><h1>{school.name}</h1><span className={'badge ' + school.status.toLowerCase()}>{t(school.status.toLowerCase() as RowStatus)}</span></div></div>
    <nav className="sections" aria-label={t('navigate')}>{items.filter(key => school.status !== 'BANNED' || key === 'settings').map(key =>
      <a key={key} href={pageUrl + '/' + key} aria-current={(managed ?? 'settings') === key ? 'page' : undefined}>{t(key)}</a>)}</nav>
    {saved && <Notice>{t('success')}</Notice>}
    {managed && school.status !== 'BANNED'
      ? <Records key={managed} t={t} locale={locale} cache={['school-collection', id, managed]} records={schoolCollection(api, id, managed as ManagedCollection, true)} />
      : <><section className="surface panel"><h2>{t('status')}</h2><div className="toolbar">
        {school.status === 'BANNED' ? <button className="secondary" onClick={() => setAction('unban')}>{t('unban')}</button> : <>
          {!school.active && <button onClick={() => setAction('activate')}>{t('activate')}</button>}
          {school.status !== 'INACTIVE' && <button className="secondary destructive" onClick={() => setAction('deactivate')}>{t('deactivate')}</button>}
          <button className="secondary destructive" onClick={() => setAction('ban')}>{t('ban')}</button>
        </>}
      </div></section>
      {school.status !== 'BANNED' && <section className="surface panel"><h2>{t('settings')}</h2>
        {catalog.error && <Notice error>{errorText(catalog.error, t)} <button onClick={() => void catalog.refetch()}>{t('retry')}</button></Notice>}
        {catalog.isPending && <p role="status">{t('loading')}</p>}
        {catalog.data && <Form key={JSON.stringify(school)} fields={[...schoolFields, ...schoolLocationFields(catalog.data, locale)]} initial={schoolValues(school)} t={t}
          submit={async v => { await api.schools.update(id, schoolProfile(v)); await refresh(); }} />}
      </section>}</>}
    {action && <Confirm action={action} t={t} close={() => setAction(undefined)} run={async () => {
      if (action === 'activate') await api.schools.activate(id);
      else if (action === 'deactivate') await api.schools.remove(id);
      else await api.schools.ban(id, action === 'ban');
      await refresh();
    }} />}
  </>;
}

function App() {
  const [locale, setLocale] = useState<Locale>(() => localStorage.getItem('admin-locale') === 'en' ? 'en' : 'pt-BR');
  const t = translator(locale);
  const [session, setSession] = useState<Session>();
  const currentToken = useRef<string | undefined>(undefined);
  const [expired, setExpired] = useState(false);
  const [location, setLocation] = useState(window.location.hash);
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState(false);
  const api = useMemo(() => coreClient({ locale, token: session?.token, onExpired: () => {
    if (currentToken.current !== session?.token) return;
    currentToken.current = undefined;
    client.clear(); setSession(undefined); setExpired(true);
  } }), [locale, session?.token]);
  useEffect(() => {
    const change = () => { setLocation(window.location.hash); setMenu(false); };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t('operations') + ' | ' + brand;
    localStorage.setItem('admin-locale', locale);
  }, [locale]);
  const [, area, school, section] = location.split('/');
  const tab = tabs.find(key => key === area) ?? 'home';
  const description: Partial<Record<typeof tab, MessageKey>> = { home: 'dashboardDetail', schools: 'schoolListDetail', users: 'userListDetail' };
  const overview = description[tab];
  const language = <div className="language" role="group" aria-label={t('language')}>
    {([['pt-BR', 'Português (Brasil)', 'PT'], ['en', 'English', 'EN']] as const).map(([code, name, short]) =>
      <button key={code} className="secondary" type="button" aria-label={name} aria-pressed={locale === code}
        onClick={() => setLocale(code)}>
        <img width="18" height="13" alt="" src={'data:image/svg+xml,' + encodeURIComponent(languageFlags[code])} /> {short}
      </button>)}
  </div>;
  const logotype = <span className="identity"><span className="brand-mark"><BookOpen size={21} aria-hidden /></span><span>{brand}<small>{t('platform')}</small></span></span>;
  if (!session) return <div className="auth-stage" style={tokens}><section className="auth-card surface">
    <div className="bar">{logotype}{language}</div><AdminAuth api={api} t={t} message={expired ? t('expiredSession') : ''}
      login={value => { currentToken.current = value.token; client.clear(); setExpired(false); setSession(value); }} />
    </section></div>;
  return <div className={'layout' + (compact ? ' compact' : '') + (menu ? ' menu-open' : '')} style={tokens}>
    <aside className="rail">{logotype}
      <nav aria-label={t('navigate')}>{tabs.map((item, i) => {
        const Icon = navIcons[i];
        return <a href={'#/' + item} key={item} aria-current={tab === item ? 'page' : undefined} aria-label={t(item)} title={t(item)}>
          <Icon size={18} aria-hidden /><span className="nav-label">{t(item)}</span>
        </a>;
      })}</nav>
      <button className="rail-control" onClick={() => setCompact(!compact)} title={t(compact ? 'expand' : 'collapse')} aria-label={t(compact ? 'expand' : 'collapse')}>
        {compact ? <ChevronRight size={18} /> : <ChevronLeft size={18} />} <span className="nav-label">{t('collapse')}</span>
      </button>
    </aside>
    <div className="work"><header className="top">
      <button className="secondary mobile-menu" aria-label={t('openNav')} aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={18} /></button>
      <span className="top-label">{t('operations')}</span>
      <span className="top-user"><Avatar name={session.user.displayName} locale={locale} />{session.user.displayName}</span>{language}
      <button className="secondary" onClick={() => {
        currentToken.current = undefined; void api.logout().catch(() => undefined); client.clear(); setSession(undefined);
      }}>{t('signOut')}</button>
    </header>
    <main>
      {tab === 'schools' && school ? <SchoolDetail key={school} id={school} section={section ?? ''} t={t} api={api} locale={locale} /> : <>
        <div className="page-heading"><div><h1>{t(tab)}</h1>{overview && <p>{t(overview)}</p>}</div></div>
        {tab === 'home' && <Dashboard api={api} t={t} locale={locale} />}
        {tab === 'services' && <Health t={t} />}
        {tab === 'users' && <Records key="users" t={t} locale={locale} cache={['users', 'records']} records={userCollection(api)} />}
        {tab === 'schools' && <SchoolList api={api} t={t} locale={locale} />}
      </>}
    </main></div>
  </div>;
}

createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
