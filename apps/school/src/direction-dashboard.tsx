import { useId, useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueries } from '@tanstack/react-query';
import Bell from 'lucide-react-native/icons/bell';
import ChartNoAxesColumnIncreasing from 'lucide-react-native/icons/chart-no-axes-column-increasing';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import House from 'lucide-react-native/icons/house';
import Layers from 'lucide-react-native/icons/layers';
import Megaphone from 'lucide-react-native/icons/megaphone';
import Menu from 'lucide-react-native/icons/menu';
import Plus from 'lucide-react-native/icons/plus';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Users from 'lucide-react-native/icons/users';
import Utensils from 'lucide-react-native/icons/utensils';
import Zap from 'lucide-react-native/icons/zap';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { schoolCollection, type Role, type School } from '@nicokids/api-client';
import { design } from '@nicokids/ui';
import { useAccount } from './session';
import { Button, Dialog, Loading, Notice, SchoolBrand, errorText, ui } from './ui';

const palette = design.school;
const schoolArt = require('./direction-icons/dashboard-school.png');
const cloudArt = require('./direction-icons/dashboard-cloud.png');

type Destination = 'home' | 'students' | 'classrooms' | 'memberships' | 'invitations' | 'settings';
type Preview = 'dashboardAttendance' | 'dashboardMenus' | 'dashboardAnnouncements' | 'dashboardReports'
  | 'dashboardNotifications' | 'dashboardNewAnnouncement';
type DashboardProps = {
  schoolId: string;
  school?: School;
  pending: boolean;
  error: Error | null;
  retry: () => void;
  accountActions: ReactNode;
  changeSchool?: () => void;
  navigate: (section: Destination, options?: { role?: Role; create?: boolean }) => void;
  section: Destination;
  children?: ReactNode;
};

function Gradient({ colors }: { colors: readonly [string, string, string] }) {
  const id = useId();
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" accessible={false}>
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
        {colors.map((color, index) => <Stop key={color} offset={index / 2} stopColor={color} />)}
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
    </Svg>
  </View>;
}

export function DirectionDashboard({ schoolId, school, pending, error, retry, accountActions, changeSchool, navigate, section, children }: DashboardProps) {
  const { api, locale, session, t } = useAccount();
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= design.size.desktop;
  const home = section === 'home';
  const [dialog, setDialog] = useState<Preview | 'dashboardMore'>();
  const canManage = !!school && school.status !== 'BANNED' && !error;
  // Keep the query keys shared with their management screens so edits refresh these counts.
  const records = useQueries({ queries: (['students', 'classrooms', 'memberships'] as const).map(kind => ({
    queryKey: ['records', session?.user.id, schoolId, kind, locale],
    queryFn: ({ signal }: { signal: AbortSignal }) => schoolCollection(api, schoolId, kind, false).list(signal),
    enabled: canManage && home,
  })) });
  const number = new Intl.NumberFormat(locale);
  const activeCount = (index: number, role?: Role) => {
    const rows = records[index].data;
    return rows ? number.format(rows.filter(row => row.status === 'active' && (!role || row.role === role)).length) : '—';
  };
  const open = (section: Destination, options?: { role?: Role; create?: boolean }) => {
    setDialog(undefined);
    navigate(section, options);
  };
  const preview = (feature: Preview) => () => setDialog(feature);

  const students = { label: 'students', icon: Users, color: palette.blue, action: () => open('students') } as const;
  const classrooms = { label: 'classrooms', icon: Layers, color: palette.pink, action: () => open('classrooms') } as const;
  const teachers = { label: 'dashboardTeachers', icon: GraduationCap, color: palette.violet,
    action: () => open('memberships', { role: 'TEACHER' }) } as const;
  const reports = { label: 'dashboardReports', icon: ChartNoAxesColumnIncreasing, color: palette.violet,
    action: preview('dashboardReports') } as const;
  const metrics = [
    { ...students, value: activeCount(0) },
    { ...classrooms, icon: Users, value: activeCount(1) },
    { ...teachers, value: activeCount(2, 'TEACHER') },
    { label: 'dashboardAttendance', icon: CircleCheck, color: palette.green, value: '97%', action: preview('dashboardAttendance') },
  ] as const;
  const rows = [
    [students, { label: 'dashboardGuardians', icon: Users, color: palette.pink,
      action: () => open('memberships', { role: 'GUARDIAN' }) }, teachers],
    [classrooms, { label: 'dashboardPermissions', icon: ShieldCheck, color: palette.blue, action: () => open('memberships') },
      { label: 'dashboardMenus', icon: Utensils, color: palette.violet, action: preview('dashboardMenus') }],
    [{ label: 'dashboardAnnouncements', icon: Megaphone, color: palette.pink, action: preview('dashboardAnnouncements') }, reports],
  ] as const;
  const tabs = [
    { label: 'dashboardHome', icon: House, action: () => open('home'), selected: home },
    { ...students, selected: section === 'students' },
    { ...classrooms, selected: section === 'classrooms' },
    { ...reports, selected: false },
    { label: 'dashboardMore', icon: Ellipsis, action: () => setDialog('dashboardMore'),
      selected: !home && section !== 'students' && section !== 'classrooms' },
  ] as const;

  return <SafeAreaView style={styles.screen}>
    <View style={[styles.frame, wide && styles.wideFrame]}>
      <Gradient colors={palette.gradient} />
      <View style={[styles.header, wide && styles.wideHeader]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('openNav')} onPress={() => setDialog('dashboardMore')} style={styles.headerButton}>
          <Menu color={palette.navy} size={24} />
        </Pressable>
        <SchoolBrand t={t} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('dashboardNotifications')}
          onPress={preview('dashboardNotifications')} style={styles.headerButton}>
          <Bell color={palette.navy} size={24} /><View style={styles.notificationDot} />
        </Pressable>
      </View>
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, wide && styles.wideContent]}>
        {pending && <Loading t={t} />}
        {error && <><Notice text={errorText(error, t)} error /><Button label={t('retry')} variant="line" onPress={retry} /></>}
        {school?.status === 'BANNED' && <Notice text={t('forbidden')} error />}
        {!home && children}
        {canManage && home && session && <>
          <View style={styles.greeting}>
            <Gradient colors={palette.banner} />
            <Image source={schoolArt} accessible={false} style={styles.schoolArt} resizeMode="contain" />
            <View style={styles.greetingCopy}>
              <Text accessibilityRole="header" style={styles.greetingTitle}>
                {t('dashboardGreeting').replace('{name}', () => session.user.displayName)}
              </Text>
              <Text style={styles.welcome}>{t('dashboardWelcome').replace('{school}', () => school.name)}</Text>
            </View>
            <Image source={cloudArt} accessible={false} style={styles.cloudArt} resizeMode="contain" />
          </View>
          <View style={styles.row}>
            {metrics.map(({ label, icon: Icon, value, color, action }) =>
              <Pressable key={label} accessibilityRole="button" accessibilityLabel={t(label) + ', ' + value}
                accessibilityHint={label === 'dashboardAttendance' ? t('dashboardPreview') : undefined}
                onPress={action} style={({ pressed }) => [styles.tile, styles.metric, pressed && styles.pressed]}>
                <Icon color={color} size={24} />
                <Text style={styles.value}>{value}</Text>
                <Text style={[styles.label, styles.metricLabel]}>{t(label)}</Text>
              </Pressable>)}
          </View>
          <View style={[styles.dashboardActions, wide && styles.wideActions]}>
            <View style={[styles.categories, wide && styles.wideCategories]}>
              {rows.map((row, index) => <View style={styles.row} key={index}>
                {row.map(({ label, icon: Icon, color, action }) =>
                  <Pressable key={label} accessibilityRole="button" accessibilityLabel={t(label)} onPress={action}
                    style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
                    <Icon color={color} size={29} strokeWidth={1.8} />
                    <Text style={styles.label}>{t(label)}</Text>
                  </Pressable>)}
              </View>)}
            </View>
            <View style={[styles.quick, wide && styles.wideQuick]}>
              <View style={styles.quickHeader}>
                <Gradient colors={['#fff0f7', '#f9eaf9', '#f0e4fc']} />
                <View><Zap color={palette.orange} size={19} /></View>
                <Text accessibilityRole="header" style={styles.quickTitle}>{t('dashboardQuickActions')}</Text>
              </View>
              <View style={styles.quickBody}>
                <View style={styles.row}>
                  <QuickAction label={t('dashboardCreateStudent')} background="#f462a8" foreground="#fff"
                    icon={<Plus color="#fff" size={17} />} action={() => open('students', { create: true })} />
                  <QuickAction label={t('dashboardNewAnnouncement')} background={palette.sky}
                    icon={<Plus color={palette.navy} size={17} />} action={preview('dashboardNewAnnouncement')} />
                </View>
                <QuickAction label={t('dashboardViewReports')} background={palette.lilac}
                  icon={<ChartNoAxesColumnIncreasing color={palette.violet} size={17} />} action={reports.action} />
              </View>
            </View>
          </View>
        </>}
      </ScrollView>
      {canManage && <View style={[styles.tabs, wide && styles.wideTabs]}>
        {tabs.map(tab => {
          const { selected } = tab;
          return <Pressable key={tab.label} accessibilityRole="button" accessibilityLabel={t(tab.label === 'dashboardHome' && !home ? 'home' : tab.label)}
            accessibilityState={{ selected }} onPress={tab.action}
            style={({ pressed }) => [styles.tab, selected && styles.selectedTab, pressed && styles.pressed]}>
            <tab.icon color={selected ? palette.pink : palette.navy} size={23}
              fill={selected && tab.label === 'dashboardHome' ? palette.pink : 'none'} />
            <Text style={[styles.tabLabel, selected && styles.selectedLabel]}>{t(tab.label)}</Text>
          </Pressable>;
        })}
      </View>}
      {dialog && <Dialog title={t(dialog)} t={t} close={() => setDialog(undefined)}>
        {dialog === 'dashboardMore' ? <View style={styles.more}>
          {school && <Text style={ui.label}>{school.name}</Text>}
          {(school?.status === 'PENDING' || school?.status === 'INACTIVE') && <Notice text={t('waiting')} />}
          {canManage && (['memberships', 'invitations', 'settings'] as const).map(section =>
            <Button key={section} label={t(section)} variant="line" onPress={() => open(section)} />)}
          {changeSchool && <Button label={t('otherContext')} variant="line" onPress={changeSchool} />}
          {accountActions}
        </View> : <Notice text={t('dashboardPreview')} />}
      </Dialog>}
    </View>
  </SafeAreaView>;
}

function QuickAction({ label, background, foreground = palette.ink, icon, action }: {
  label: string; background: string; foreground?: string; icon: ReactNode; action: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={action}
    style={({ pressed }) => [styles.pill, { backgroundColor: background }, pressed && styles.pressed]}>
    {icon}<Text style={[styles.pillLabel, { color: foreground }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  frame: { flex: 1, width: '100%', maxWidth: 530, alignSelf: 'center', backgroundColor: '#f9f7fc' },
  wideFrame: { maxWidth: '100%' },
  wideHeader: { width: '100%', maxWidth: design.size.content, alignSelf: 'center', paddingHorizontal: 32 },
  header: { minHeight: 80, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  notificationDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fd6caf', position: 'absolute', top: 9, right: 9 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 12, paddingBottom: 14, gap: 14 },
  wideContent: { width: '100%', maxWidth: design.size.content, alignSelf: 'center', paddingHorizontal: 32, gap: 20 },
  dashboardActions: { gap: 14 },
  wideActions: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  wideCategories: { flex: 2 },
  wideQuick: { flex: 1 },
  greeting: { flexDirection: 'row', alignItems: 'center', minHeight: 90, paddingHorizontal: 10, paddingVertical: 8,
    gap: 8, borderRadius: 20, overflow: 'hidden' },
  greetingCopy: { flex: 1 },
  schoolArt: { width: 66, height: 58 },
  cloudArt: { width: 68, height: 56 },
  greetingTitle: { fontSize: 21, fontWeight: '800', color: palette.ink, letterSpacing: -.45 },
  welcome: { fontSize: 11, marginTop: 3, color: palette.ink },
  row: { flexDirection: 'row', gap: 8 },
  categories: { gap: 9 },
  tile: { flex: 1, minWidth: 0, minHeight: 78, justifyContent: 'center', alignItems: 'center', gap: 4, paddingHorizontal: 3,
    borderRadius: 15, backgroundColor: palette.surface, shadowColor: '#55388c', shadowOpacity: .15,
    shadowOffset: { width: 0, height: 3 }, shadowRadius: 5, elevation: 3 },
  metric: { minHeight: 84, paddingVertical: 5, gap: 0 },
  value: { color: palette.ink, fontSize: 19, fontWeight: '800', lineHeight: 23 },
  label: { color: palette.ink, fontSize: 12, textAlign: 'center', fontWeight: '700' },
  metricLabel: { fontSize: 10 },
  quick: { backgroundColor: palette.surface, borderRadius: 20, overflow: 'hidden', borderWidth: 3, borderColor: '#fff' },
  quickHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, minHeight: 40 },
  quickTitle: { color: palette.ink, fontSize: 15, fontWeight: '800' },
  quickBody: { padding: 7, gap: 7 },
  pill: { flexGrow: 1, flexBasis: 0, minHeight: 39, borderRadius: 22, paddingHorizontal: 5,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 },
  pillLabel: { fontWeight: '700', fontSize: 11, flexShrink: 1, textAlign: 'center' },
  tabs: { flexDirection: 'row', marginHorizontal: 7, marginBottom: 6, padding: 5, gap: 3,
    minHeight: 61, borderRadius: 22, backgroundColor: '#ffffffed' },
  wideTabs: { alignSelf: 'center', width: '100%', maxWidth: 680, marginBottom: 14 },
  tab: { flex: 1, minWidth: 0, justifyContent: 'center', alignItems: 'center', gap: 4, borderRadius: 14 },
  selectedTab: { backgroundColor: palette.peach },
  tabLabel: { color: palette.ink, fontSize: 10, fontWeight: '600', textAlign: 'center' },
  selectedLabel: { color: palette.action },
  more: { gap: 10 },
  pressed: { opacity: .68 },
});
