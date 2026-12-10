import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { schoolRouteAccess, collections, schoolCollection, schoolFields, schoolLocationFields, schoolProfile, schoolValues,
  type Role, type SchoolRole, type Values } from '@minha-escolinha/api-client';
import { brand, design, featureAccents, roleMessage } from '@minha-escolinha/ui';
import { AccessFrame, SignIn } from './access';
import { Records } from './records';
import { StudentClassrooms } from './student-classrooms';
import { useAccount } from './session';
import { Avatar, BrandMark, Button, Dialog, Form, LanguageButton, Loading, Notice, errorText, ui, type FormGroup } from './ui';

const sections = ['home', ...collections, 'settings'] as const;
const icons = {
  home: require('./direction-icons/home.png'),
  students: require('./direction-icons/students.png'),
  classrooms: require('./direction-icons/classrooms.png'),
  memberships: require('./direction-icons/memberships.png'),
  invitations: require('./direction-icons/invitations.png'),
  settings: require('./direction-icons/settings.png'),
};
type Section = typeof sections[number];
const c = design.color;
const schoolFormGroups: FormGroup[] = [
  { title: 'schoolDetailsHeading', fields: ['name', 'slug', 'locale'] },
  { title: 'schoolLocationHeading', help: 'schoolLocationHelp', fields: ['stateCode', 'cityCode'] },
  { title: 'schoolContactHeading', fields: ['email', 'phone', 'cnpj'] },
];
const schoolRoute = (schoolId: string, section: Section = 'home') =>
  ({ pathname: '/schools/[schoolId]/[section]' as const, params: { schoolId, section } });

function DirectionIcon({ section, size }: { section: Section; size: number }) {
  return <Image source={icons[section]} accessible={false} resizeMode="contain"
    style={{ width: size, height: size, borderRadius: size >= 40 ? 10 : 4 }} />;
}

function SchoolIllustration({ size }: { size: number }) {
  return <Image source={require('./direction-icons/school.png')} accessible={false} resizeMode="contain"
    style={{ width: size, height: size, borderRadius: size / 2 }} />;
}

function AccountActions() {
  const { locale, changeLanguage, logout, t, session } = useAccount();
  return <View style={ui.row}>{session && <Avatar name={session.user.displayName} locale={locale} />}
    <LanguageButton locale={locale} changeLanguage={changeLanguage} />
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
    {(memberships.data?.length ?? 0) > 1 &&
      <Button label={t('otherContext')} variant="line" onPress={() => router.replace('/')} />}
    <AccountActions />
  </AccessFrame>;
}

export function Home() {
  const { t, session, memberships, chooseContext, context } = useAccount();
  const router = useRouter();
  if (!session) return <SignIn />;
  if (memberships.isPending || memberships.isError) return <MembershipStatus />;
  const roles = memberships.data ?? [];
  if (roles.length === 1) return <SingleProfile profile={roles[0]} />;
  function select(schoolId: string, role: Role) {
    chooseContext(role);
    router.push(role === 'SCHOOL_ADMIN' ? schoolRoute(schoolId) : '/coming-soon');
  }
  return <AccessFrame>
    <Text style={ui.title} accessibilityRole="header">{t('chooseSchool')}</Text>
    {roles.length === 0 && <Text style={ui.muted}>{t('noSchool')}</Text>}
    {roles.map(role => <View style={ui.surface} key={role.schoolId + role.role}>
      <View style={ui.row}><SchoolIllustration size={42} /><Text style={[ui.label, { flex: 1 }]}>{role.schoolName}</Text></View>
      <Button variant={role.role === 'SCHOOL_ADMIN' ? 'primary' : 'line'} label={t(roleMessage(role.role))}
        selected={context === role.role} onPress={() => select(role.schoolId, role.role)} />
    </View>)}
    <AccountActions />
  </AccessFrame>;
}

function SingleProfile({ profile }: { profile: SchoolRole }) {
  const { chooseContext, context, t } = useAccount();
  useEffect(() => { if (context !== profile.role) chooseContext(profile.role); }, [chooseContext, context, profile.role]);
  if (context !== profile.role) return <AccessFrame><Loading t={t} /></AccessFrame>;
  return <Redirect href={profile.role === 'SCHOOL_ADMIN' ? schoolRoute(profile.schoolId) : '/coming-soon'} />;
}

export function RegisterSchool() {
  const { api, session, memberships, t, chooseContext, logout } = useAccount();
  const router = useRouter();
  if (!session) return <SignIn registerFirst />;
  if (session.user.platformAdmin) return <AccessFrame><Notice text={t('forbidden')} error /><AccountActions /></AccessFrame>;
  return <AccessFrame registration>
    <Text accessibilityRole="header" style={ui.title}>{t('createSchool')}</Text>
    <Text style={ui.muted}>{t('schoolDetailsHelp')}</Text>
    <SchoolForm submit={async values => {
      const school = await api.schools.create(schoolProfile(values));
      await memberships.refetch();
      chooseContext('SCHOOL_ADMIN');
      router.replace(schoolRoute(school.id));
    }} creating />
    <View style={{ alignSelf: 'flex-start' }}><Button label={t('signOut')} variant="line" onPress={logout} /></View>
  </AccessFrame>;
}

function SchoolForm({ initial, submit, creating }: { initial?: Values; submit: (values: Values) => Promise<void>; creating?: boolean }) {
  const { api, locale, t } = useAccount();
  const catalog = useQuery({ queryKey: ['locations', 'BR'], queryFn: ({ signal }) => api.locations(signal) });
  if (catalog.isPending) return <Loading t={t} />;
  if (catalog.error) return <><Notice text={errorText(catalog.error, t)} error />
    <Button label={t('retry')} onPress={() => void catalog.refetch()} /></>;
  return <Form fields={[...schoolFields, ...schoolLocationFields(catalog.data ?? [], locale)]}
    initial={initial} t={t} locale={locale} submit={submit} groups={schoolFormGroups} label={creating ? 'createSchool' : 'save'} />;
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
  const { api, t, locale, session, chooseContext, memberships } = useAccount();
  const { width } = useWindowDimensions();
  const wide = width >= design.size.desktop;
  const router = useRouter();
  const school = useQuery({ queryKey: ['school', session?.user.id, schoolId, locale], queryFn: ({ signal }) => api.schools.get(schoolId, signal) });
  const status = school.data?.status;
  const navigate = (target: Section) => router.replace(schoolRoute(schoolId, target));
  const menu = (variant: 'line' | 'rail') => sections.map(item => {
    if (variant === 'line') return <Pressable key={item} accessibilityRole="button" accessibilityLabel={t(item)}
      accessibilityState={{ selected: section === item }} onPress={() => navigate(item)}
      style={{ alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 48, paddingHorizontal: 10,
        borderRadius: design.radius.field, backgroundColor: section === item ? c.rose : c.surface }}>
      <DirectionIcon section={item} size={22} />
      <Text style={{ color: section === item ? c.roseInk : c.ink, fontSize: 12, fontWeight: '600' }}>{t(item)}</Text>
    </Pressable>;
    return <Button key={item} label={t(item)} selected={section === item} variant="rail"
      icon={<DirectionIcon section={item} size={22} />} onPress={() => navigate(item)} />;
  });
  function changeSchool() { chooseContext(undefined); router.replace('/'); }
  return <SafeAreaView style={[ui.background, { flexDirection: wide ? 'row' : 'column' }]}>
    {wide && <View style={{ width: design.size.rail, gap: 8, padding: 14, backgroundColor: c.rail }}>
      <View style={[ui.row, { padding: 8, marginBottom: 12 }]}>
        <BrandMark />
        <Text style={{ color: c.railText, fontWeight: '700' }}>{brand}</Text>
      </View>
      {menu('rail')}
      {(memberships.data?.length ?? 0) > 1 && <View style={{ marginTop: 'auto' }}><Button label={t('otherContext')} variant="rail" onPress={changeSchool} /></View>}
    </View>}
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={[ui.row, { backgroundColor: c.surface, borderBottomColor: c.line, borderBottomWidth: 1, padding: 10, justifyContent: 'space-between' }]}>
        <View style={[ui.row, { flexShrink: 1 }]}><SchoolIllustration size={34} />
          <Text style={[ui.label, { flexShrink: 1 }]} numberOfLines={2}>{school.data?.name ?? t('workspace')}</Text></View>
        <AccountActions />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>
        <Text accessibilityRole="header" style={ui.title}>{t(section)}</Text>
        {school.isFetching && <Loading t={t} />}
        {school.error && <><Notice text={errorText(school.error, t)} error /><Button label={t('retry')} variant="line" onPress={() => void school.refetch()} /></>}
        {status === 'BANNED' && <Notice text={t('forbidden')} error />}
        {(status === 'PENDING' || status === 'INACTIVE') && <Notice text={t('waiting')} />}
        {school.data && status !== 'BANNED' && <>
          {section === 'home' && <Overview schoolId={schoolId} schoolName={school.data.name} navigate={navigate} />}
          {section === 'settings' && <Settings key={schoolId} school={school.data} />}
          {section !== 'home' && section !== 'settings' && <>
            {section === 'memberships' && <Text style={ui.muted}>{t('membershipHint')}</Text>}
            {section === 'students' || section === 'classrooms'
              ? <StudentClassrooms key={section} schoolId={schoolId} section={section} wide={wide} />
              : <Records key={section} scope={[schoolId, section]} wide={wide} records={schoolCollection(api, schoolId, section, false)} />}
          </>}
        </>}
      </ScrollView>
      {!wide && <ScrollView horizontal style={{ flexGrow: 0, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.surface }}
        contentContainerStyle={{ alignItems: 'center', gap: 3, paddingHorizontal: 10, paddingVertical: 6 }}>
        {menu('line')}{(memberships.data?.length ?? 0) > 1 && <Button label={t('otherContext')} variant="line" onPress={changeSchool} />}
      </ScrollView>}
    </View>
  </SafeAreaView>;
}

function Overview({ schoolId, schoolName, navigate }: { schoolId: string; schoolName: string; navigate: (section: Section) => void }) {
  const { t, session } = useAccount();
  const { width } = useWindowDimensions();
  const columns = width < 360 ? 2 : 3;
  const shortcuts = [...collections, 'settings'] as const;
  return <><View style={[ui.surface, ui.row, { backgroundColor: c.lilac, padding: 16, gap: 12 }]}>
    <SchoolIllustration size={68} />
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={ui.section}>{t('schoolGreeting')} {session?.user.displayName}</Text>
      <Text style={ui.muted}>{schoolName}</Text>
    </View>
  </View>
    {Array.from({ length: Math.ceil(shortcuts.length / columns) }, (_, row) =>
      <View key={row} style={{ flexDirection: 'row', gap: 8 }}>
        {Array.from({ length: columns }, (_, col) => {
          const item = shortcuts[row * columns + col];
          if (!item) return <View key={col} style={{ flex: 1 }} />;
          if (item === 'settings') return <Shortcut key={item} section={item} open={() => navigate(item)} />;
          return <Metric key={item} schoolId={schoolId} item={item} open={() => navigate(item)} />;
        })}
      </View>)}
  </>;
}
function Shortcut({ section, open, children }: { section: Section; open: () => void; children?: ReactNode }) {
  const { t } = useAccount();
  return <Pressable accessibilityRole="button" accessibilityLabel={t(section)} onPress={open}
    style={({ pressed }) => [ui.surface, { flex: 1, minWidth: 0, minHeight: 118, alignItems: 'center',
      justifyContent: 'center', padding: 8, gap: 5, opacity: pressed ? .76 : 1,
      shadowColor: c.ink, shadowOpacity: design.shadow.opacity, shadowRadius: 7, elevation: 2 }]}>
    <DirectionIcon section={section} size={46} />
    {children}
    <Text style={[ui.label, { textAlign: 'center' }]}>{t(section)}</Text>
  </Pressable>;
}
function Metric({ item, schoolId, open }: { item: typeof collections[number]; schoolId: string; open: () => void }) {
  const { api, t, locale, session } = useAccount();
  const records = schoolCollection(api, schoolId, item, false);
  const stat = useQuery({ queryKey: ['records', session?.user.id, schoolId, item, locale], queryFn: ({ signal }) => records.list(signal) });
  const accent = featureAccents[collections.indexOf(item)];
  return <Shortcut section={item} open={open}>
    {stat.error ? <Text style={ui.invalid} accessibilityLabel={errorText(stat.error, t)}>—</Text>
      : stat.isPending ? <Loading t={t} />
      : <Text style={{ fontSize: 19, fontWeight: '700', color: accent.foreground }}>
        {new Intl.NumberFormat(locale).format(stat.data?.length ?? 0)}
      </Text>}
  </Shortcut>;
}
function Settings({ school }: { school: import('@minha-escolinha/api-client').School }) {
  const { t, api } = useAccount();
  const cache = useQueryClient();
  const [saved, setSaved] = useState(false);
  return <View style={ui.surface}>{saved && <Notice text={t('success')} />}
    <SchoolForm key={JSON.stringify(school)} initial={schoolValues(school)} submit={async values => {
      setSaved(false);
      await api.schools.update(school.id, schoolProfile(values));
      setSaved(true);
      await Promise.all([cache.invalidateQueries({ queryKey: ['school'] }), cache.invalidateQueries({ queryKey: ['memberships'] })]);
    }} />
  </View>;
}
