import { useEffect, useState } from 'react';
import { Image, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { schoolRouteAccess, collections, schoolCollection, schoolFields, schoolLocationFields, schoolProfile, schoolValues,
  type Role, type SchoolRole, type Values } from '@nicokids/api-client';
import { design, roleMessage } from '@nicokids/ui';
import { AccessFrame, SignIn } from './access';
import { DirectionDashboard } from './direction-dashboard';
import { Records } from './records';
import { StudentClassrooms } from './student-classrooms';
import { useAccount } from './session';
import { Avatar, Button, Form, LanguageButton, Loading, Notice, errorText, ui, type FormGroup } from './ui';

const sections = ['home', ...collections, 'settings'] as const;
type Section = typeof sections[number];
const schoolFormGroups: FormGroup[] = [
  { title: 'schoolDetailsHeading', fields: ['name', 'slug', 'locale'] },
  { title: 'schoolLocationHeading', help: 'schoolLocationHelp', fields: ['stateCode', 'cityCode'] },
  { title: 'schoolContactHeading', fields: ['email', 'phone', 'cnpj'] },
];
const schoolRoute = (schoolId: string, section: Section = 'home', query?: { role?: Role; create?: string }) =>
  ({ pathname: '/schools/[schoolId]/[section]' as const, params: { schoolId, section, ...query } });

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

export function SchoolRoute({ schoolId, section, role, create }: {
  schoolId?: string; section?: string; role?: string; create?: string;
}) {
  const { session, memberships, context, t } = useAccount();
  if (!session) return <SignIn />;
  if (memberships.isPending || memberships.isError) return <MembershipStatus />;
  const access = schoolRouteAccess(schoolId, memberships.data ?? [], context);
  if (access === 'placeholder') return <Redirect href="/coming-soon" />;
  if (access !== 'allowed' || !schoolId) return <AccessFrame><Notice text={t('forbidden')} error />
    <BackButton /><AccountActions /></AccessFrame>;
  const page = sections.find(item => item === section);
  if (!page) return <Redirect href={schoolRoute(schoolId)} />;
  const filterRole = page === 'memberships' && (role === 'TEACHER' || role === 'GUARDIAN') ? role : undefined;
  return <Workspace key={schoolId} schoolId={schoolId} section={page} filterRole={filterRole}
    openCreate={page === 'students' && create === '1'} />;
}
function BackButton() {
  const { t } = useAccount();
  const router = useRouter();
  return <Button label={t('back')} onPress={() => router.replace('/')} />;
}

function Workspace({ schoolId, section, filterRole, openCreate }: {
  schoolId: string; section: Section; filterRole?: 'TEACHER' | 'GUARDIAN'; openCreate: boolean;
}) {
  const { api, t, locale, session, chooseContext, memberships } = useAccount();
  const { width } = useWindowDimensions();
  const wide = width >= design.size.desktop;
  const router = useRouter();
  const school = useQuery({ queryKey: ['school', session?.user.id, schoolId, locale], queryFn: ({ signal }) => api.schools.get(schoolId, signal) });
  const status = school.data?.status;
  function changeSchool() { chooseContext(undefined); router.replace('/'); }
  const heading = filterRole === 'TEACHER' ? 'dashboardTeachers' : filterRole === 'GUARDIAN' ? 'dashboardGuardians' : section;
  return <DirectionDashboard key={section} section={section} schoolId={schoolId} school={school.data}
    pending={school.isPending} error={school.error} retry={() => void school.refetch()} accountActions={<AccountActions />}
    changeSchool={(memberships.data?.length ?? 0) > 1 ? changeSchool : undefined}
    navigate={(target, options) => router.replace(schoolRoute(schoolId, target,
      { role: options?.role, create: options?.create ? '1' : undefined }))}>
    {section !== 'home' && <>
      <View style={ui.pageHeading}>
        <Text style={ui.muted}>{school.data?.name ?? t('workspace')}</Text>
        <Text accessibilityRole="header" style={ui.title}>{t(heading)}</Text>
      </View>
      {(status === 'PENDING' || status === 'INACTIVE') && <Notice text={t('waiting')} />}
      {school.data && status !== 'BANNED' && (section === 'settings'
        ? <Settings key={schoolId} school={school.data} />
        : <>
          {section === 'memberships' && <Text style={ui.muted}>{t('membershipHint')}</Text>}
          {section === 'students' || section === 'classrooms'
            ? <StudentClassrooms key={section + String(openCreate)} schoolId={schoolId} section={section} wide={wide} openCreate={openCreate} />
            : <Records key={filterRole ?? section} scope={[schoolId, section]} wide={wide} role={filterRole}
                records={schoolCollection(api, schoolId, section, false)} />}
        </>)}
    </>}
  </DirectionDashboard>;
}

function Settings({ school }: { school: import('@nicokids/api-client').School }) {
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
