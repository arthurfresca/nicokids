import { useState, type ReactNode } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import BookOpen from 'lucide-react-native/icons/book-open';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import House from 'lucide-react-native/icons/house';
import Mail from 'lucide-react-native/icons/mail';
import Settings2 from 'lucide-react-native/icons/settings-2';
import Users from 'lucide-react-native/icons/users';
import { schoolRouteAccess, collections, schoolCollection, schoolFields, schoolProfile, schoolValues, type Role } from '@minha-escolinha/api-client';
import { brand, design, roleMessage } from '@minha-escolinha/ui';
import { AccessFrame, SignIn } from './access';
import { Records } from './records';
import { useAccount } from './session';
import { Avatar, Button, Dialog, Form, Loading, Notice, errorText, ui } from './ui';

const sections = ['home', ...collections, 'settings'] as const;
const icons = { home: House, students: GraduationCap, classrooms: BookOpen, memberships: Users, invitations: Mail, settings: Settings2 };
type Section = typeof sections[number];
const c = design.color;
const schoolRoute = (schoolId: string, section: Section = 'home') =>
  ({ pathname: '/schools/[schoolId]/[section]' as const, params: { schoolId, section } });

function AccountActions() {
  const { locale, changeLanguage, logout, t, session } = useAccount();
  return <View style={ui.row}>{session && <Avatar name={session.user.displayName} locale={locale} />}
    <Button label={locale === 'en' ? 'PT-BR' : 'EN'} variant="line" onPress={changeLanguage} />
    <Button label={t('signOut')} variant="line" onPress={logout} /></View>;
}

export function MembershipStatus() {
  const { memberships, t } = useAccount();
  return <AccessFrame>{memberships.isError ? <>
    <Notice text={errorText(memberships.error, t)} error /><Button label={t('retry')} onPress={() => void memberships.refetch()} />
  </> : <Loading t={t} />}<AccountActions /></AccessFrame>;
}

export function Placeholder() {
  const { session, t, memberships } = useAccount();
  const router = useRouter();
  if (!session) return <SignIn />;
  if (memberships.isPending || memberships.isError) return <MembershipStatus />;
  return <AccessFrame><Text style={ui.title} accessibilityRole="header">{t('coming')}</Text>
    <Text style={ui.muted}>{t('comingDetail')}</Text>
    {memberships.data?.some(role => role.role === 'SCHOOL_ADMIN') &&
      <Button label={t('otherContext')} variant="line" onPress={() => router.replace('/')} />}
    <AccountActions />
  </AccessFrame>;
}

export function Home() {
  const { api, t, session, memberships, chooseContext, context } = useAccount();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  if (!session) return <SignIn />;
  if (memberships.isPending || memberships.isError) return <MembershipStatus />;
  const roles = memberships.data ?? [];
  if (roles.length && roles.every(role => role.role !== 'SCHOOL_ADMIN')) return <Placeholder />;
  function select(schoolId: string, role: Role) {
    chooseContext(role);
    router.push(role === 'SCHOOL_ADMIN' ? schoolRoute(schoolId) : '/coming-soon');
  }
  return <AccessFrame>
    <Text style={ui.title} accessibilityRole="header">{t('chooseSchool')}</Text>
    {roles.length === 0 && <Text style={ui.muted}>{t('noSchool')}</Text>}
    {roles.map(role => <View style={ui.surface} key={role.schoolId + role.role}>
      <Text style={ui.label}>{role.schoolName}</Text>
      <Button variant={role.role === 'SCHOOL_ADMIN' ? 'primary' : 'line'} label={t(roleMessage(role.role))}
        selected={context === role.role} onPress={() => select(role.schoolId, role.role)} />
    </View>)}
    {!session.user.platformAdmin && <Button label={t('createSchool')} variant="line" onPress={() => setCreating(true)} />}
    <AccountActions />
    {creating && <Dialog title={t('createSchool')} t={t} close={() => setCreating(false)}>
      <Form fields={schoolFields} t={t} submit={async values => {
        const school = await api.schools.create(schoolProfile(values));
        setCreating(false); await memberships.refetch(); select(school.id, 'SCHOOL_ADMIN');
      }} />
    </Dialog>}
  </AccessFrame>;
}

export function SchoolRoute({ schoolId, section }: { schoolId?: string; section?: string }) {
  const { session, memberships, context, t } = useAccount();
  if (!session) return <SignIn />;
  if (memberships.isPending || memberships.isError) return <MembershipStatus />;
  const access = schoolRouteAccess(schoolId, memberships.data ?? [], context);
  if (access === 'placeholder') return <Redirect href="/coming-soon" />;
  if (access !== 'allowed' || !schoolId) return <AccessFrame><Notice text={t('forbidden')} error />
    <BackButton /><AccountActions /></AccessFrame>;
  const page = sections.find(item => item === section);
  if (!page) return <Redirect href={schoolRoute(schoolId)} />;
  return <Workspace key={schoolId} schoolId={schoolId} section={page} />;
}
function BackButton() {
  const { t } = useAccount();
  const router = useRouter();
  return <Button label={t('back')} onPress={() => router.replace('/')} />;
}

function Workspace({ schoolId, section }: { schoolId: string; section: Section }) {
  const { api, t, locale, session, chooseContext } = useAccount();
  const { width } = useWindowDimensions();
  const wide = width >= design.size.desktop;
  const router = useRouter();
  const school = useQuery({ queryKey: ['school', session?.user.id, schoolId, locale], queryFn: ({ signal }) => api.schools.get(schoolId, signal) });
  const status = school.data?.status;
  const navigate = (target: Section) => router.replace(schoolRoute(schoolId, target));
  const menu = (variant: 'line' | 'rail') => sections.map(item => {
    const Icon = icons[item];
    return <Button key={item} label={t(item)} selected={section === item} variant={variant === 'rail' ? 'rail' : section === item ? 'primary' : 'line'}
      icon={variant === 'rail' ? <Icon size={17} color={c.railMuted} /> : undefined} onPress={() => navigate(item)} />;
  });
  function changeSchool() { chooseContext(undefined); router.replace('/'); }
  return <SafeAreaView style={[ui.background, { flexDirection: wide ? 'row' : 'column' }]}>
    {wide && <View style={{ width: design.size.rail, gap: 8, padding: 14, backgroundColor: c.rail }}>
      <View style={[ui.row, { padding: 8, marginBottom: 12 }]}>
        <Text style={{ color: c.rail, backgroundColor: c.citrus, fontSize: 19, fontWeight: '800', borderRadius: 6, padding: 7 }}>m</Text>
        <Text style={{ color: c.railText, fontWeight: '700' }}>{brand}</Text>
      </View>
      {menu('rail')}
      <View style={{ marginTop: 'auto' }}><Button label={t('otherContext')} variant="rail" onPress={changeSchool} /></View>
    </View>}
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={[ui.row, { backgroundColor: c.surface, borderBottomColor: c.line, borderBottomWidth: 1, padding: 10, justifyContent: 'space-between' }]}>
        <Text style={[ui.label, { flexShrink: 1 }]} numberOfLines={2}>{school.data?.name ?? t('workspace')}</Text>
        <AccountActions />
      </View>
      {!wide && <ScrollView horizontal keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}
        contentContainerStyle={{ alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 9 }}>
        <Button label={t('otherContext')} variant="line" onPress={changeSchool} />{menu('line')}
      </ScrollView>}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>
        <Text accessibilityRole="header" style={ui.title}>{t(section)}</Text>
        {school.isFetching && <Loading t={t} />}
        {school.error && <><Notice text={errorText(school.error, t)} error /><Button label={t('retry')} variant="line" onPress={() => void school.refetch()} /></>}
        {status === 'BANNED' && <Notice text={t('forbidden')} error />}
        {(status === 'PENDING' || status === 'INACTIVE') && <Notice text={t('waiting')} />}
        {school.data && status !== 'BANNED' && <>
          {section === 'home' && <Overview schoolId={schoolId} navigate={navigate} />}
          {section === 'settings' && <Settings key={schoolId} school={school.data} />}
          {section !== 'home' && section !== 'settings' && <>
            {section === 'memberships' && <Text style={ui.muted}>{t('membershipHint')}</Text>}
            <Records key={section} scope={[schoolId, section]} wide={wide} records={schoolCollection(api, schoolId, section, false)} />
          </>}
        </>}
      </ScrollView>
    </View>
  </SafeAreaView>;
}

function Overview({ schoolId, navigate }: { schoolId: string; navigate: (section: Section) => void }) {
  const { t } = useAccount();
  return <><Text style={ui.muted}>{t('schoolDashboardDetail')}</Text>
    <View style={ui.row}>{collections.map(item => <Metric key={item} schoolId={schoolId} item={item} open={() => navigate(item)} />)}</View>
  </>;
}
function Metric({ item, schoolId, open }: { item: typeof collections[number]; schoolId: string; open: () => void }) {
  const { api, t, locale, session } = useAccount();
  const records = schoolCollection(api, schoolId, item, false);
  const stat = useQuery({ queryKey: ['records', session?.user.id, schoolId, item, locale], queryFn: ({ signal }) => records.list(signal) });
  return <View style={[ui.surface, { flexGrow: 1, minWidth: 142 }]}>
    <Text style={ui.label}>{t(item)}</Text>
    {stat.error ? <Notice text={errorText(stat.error, t)} error />
      : stat.isPending ? <Loading t={t} /> : <Text style={ui.title}>{new Intl.NumberFormat(locale).format(stat.data?.length ?? 0)}</Text>}
    <Button variant="line" label={t(stat.error ? 'retry' : 'view')} onPress={stat.error ? () => void stat.refetch() : open} />
  </View>;
}
function Settings({ school }: { school: import('@minha-escolinha/api-client').School }) {
  const { t, api } = useAccount();
  const cache = useQueryClient();
  const [saved, setSaved] = useState(false);
  return <View style={ui.surface}>{saved && <Notice text={t('success')} />}
    <Form key={JSON.stringify(school)} fields={schoolFields} initial={schoolValues(school)} t={t} submit={async values => {
      setSaved(false);
      await api.schools.update(school.id, schoolProfile(values));
      setSaved(true);
      await Promise.all([cache.invalidateQueries({ queryKey: ['school'] }), cache.invalidateQueries({ queryKey: ['memberships'] })]);
    }} />
  </View>;
}
