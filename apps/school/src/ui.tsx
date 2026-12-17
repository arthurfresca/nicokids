import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Image, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text,
  TextInput, View, useWindowDimensions, type TextInputProps } from 'react-native';
import { ApiError, fieldOptions, initialValues, validate, type Field, type Values } from '@nicokids/api-client';
import { SvgXml } from 'react-native-svg';
import { DateField } from './date-field';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { brand, design, initials, languageFlags, roleMessage, type Language, type MessageKey, type Translate } from '@nicokids/ui';

const c = {
  ...design.color,
  background: design.school.background, surface: design.school.surface, ink: design.school.ink,
  primary: design.school.navy, tint: design.school.sky, sky: design.school.sky,
};
export function SchoolBrand({ t }: { t: Translate }) {
  return <View style={{ alignItems: 'center', flexShrink: 1 }}>
    <Image source={require('./direction-icons/dashboard-logo.png')} accessibilityLabel={brand}
      style={{ width: 200, height: 39, maxWidth: '100%' }} resizeMode="contain" />
    <Text style={ui.tagline}>{t('dashboardTagline')}</Text>
  </View>;
}
export function LanguageButton({ locale, changeLanguage }: { locale: Language; changeLanguage: () => void }) {
  const target = locale === 'en' ? 'pt-BR' : 'en';
  return <Button label={target === 'en' ? 'EN' : 'PT-BR'} variant="line" onPress={changeLanguage}
    icon={<SvgXml xml={languageFlags[target]} width={18} height={13} accessible={false} />} />;
}
export const ui = StyleSheet.create({
  background: { flex: 1, backgroundColor: c.background },
  surface: { backgroundColor: c.surface, borderRadius: design.radius.panel, borderColor: c.line, borderWidth: 1, padding: 16, gap: 12 },
  text: { color: c.ink, fontSize: design.font.body }, muted: { color: c.muted, fontSize: design.font.body },
  label: { color: c.ink, fontWeight: '600' },
  title: { color: c.ink, fontSize: 28, fontWeight: '700', letterSpacing: -.8 },
  tagline: { color: c.ink, fontSize: 12, fontWeight: '600', marginTop: -3, textAlign: 'center' },
  pageHeading: { padding: 18, gap: 4, backgroundColor: design.school.peach, borderRadius: design.radius.panel },
  section: { color: c.ink, fontSize: 18, fontWeight: '700' },
  field: { borderRadius: design.radius.field, borderWidth: 1, borderColor: c.line, color: c.ink, backgroundColor: c.surface, paddingHorizontal: 12, minHeight: design.size.control, fontSize: 16 },
  invalid: { color: c.danger },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { borderRadius: design.radius.field, minHeight: design.size.control, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  content: { width: '100%', maxWidth: 1100, alignSelf: 'center', padding: 16, gap: 16 },
});

export function errorText(error: unknown, t: Translate) {
  return error instanceof ApiError ? (error.status >= 500 ? t('serverError') : error.detail || t('forbidden')) : t('network');
}
export function Button({ label, onPress, disabled, variant = 'primary', selected, icon }: {
  label: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'line' | 'danger' | 'rail'; selected?: boolean; icon?: ReactNode;
}) {
  const fill = variant === 'line' ? c.surface : variant === 'danger' ? c.danger : variant === 'rail'
    ? (selected ? c.railSelected : c.rail) : design.school.action;
  const foreground = variant === 'rail' ? c.railText : variant === 'line' ? c.ink : c.white;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [ui.button, { backgroundColor: fill, borderColor: variant === 'line' ? c.line : fill, opacity: disabled ? .55 : pressed ? .8 : 1 }]}>
    <View style={[ui.row, variant === 'rail' && { alignSelf: 'stretch' }]}>
      {icon}<Text style={{ fontWeight: '600', color: foreground }}>{label}</Text>
    </View>
  </Pressable>;
}
export function Notice({ text, error }: { text: string; error?: boolean }) {
  return <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion={error ? 'assertive' : 'polite'}
    style={{ padding: 12, borderRadius: 7, backgroundColor: error ? c.dangerSurface : c.tint }}>
    <Text style={{ color: error ? c.danger : c.primary }}>{text}</Text>
  </View>;
}
export function Loading({ t }: { t: Translate }) {
  return <ActivityIndicator accessibilityLabel={t('loading')} color={c.primary} />;
}
export function Avatar({ name, locale }: { name: string; locale: string }) {
  return <View accessible accessibilityLabel={name}
    style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.tint }}>
    <Text importantForAccessibility="no" style={{ color: c.primary, fontWeight: '700' }}>{initials(name, locale)}</Text>
  </View>;
}
export function RecordSkeleton({ label }: { label: string }) {
  return <View accessible accessibilityLabel={label} accessibilityLiveRegion="polite" style={{ gap: 8 }}>
    {[0, 1, 2].map(row => <View key={row} style={ui.surface}>
      <View style={{ height: 12, width: '55%', borderRadius: 4, backgroundColor: c.tint }} />
      <View style={{ height: 9, width: '30%', borderRadius: 4, backgroundColor: c.background }} />
    </View>)}
  </View>;
}
export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={c.muted} {...props} style={[ui.field, props.style]} />;
}
type FieldPanel = { title: string; content: ReactNode };
const FieldPanelContext = createContext<((panel: FieldPanel | null) => void) | null>(null);

export function useFieldDialog(t: Translate) {
  const showInParent = useContext(FieldPanelContext);
  const [panel, setPanel] = useState<FieldPanel | null>(null);
  const show = showInParent ?? setPanel;
  const close = () => show(null);
  return {
    open: (title: string, content: (close: () => void) => ReactNode) => {
      Keyboard.dismiss();
      show({ title, content: content(close) });
    },
    dialog: panel && <Dialog title={panel.title} t={t} close={close} scroll={false}>{panel.content}</Dialog>,
  };
}

export function Dialog({ title, t, children, close, scroll = true }: {
  title: string; t: Translate; children: ReactNode; close: () => void; scroll?: boolean;
}) {
  const [panel, setPanel] = useState<FieldPanel | null>(null);
  const dismiss = panel ? () => setPanel(null) : close;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [dismiss]);
  return <Modal transparent animationType="none" visible onRequestClose={dismiss}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: '#182b2277', justifyContent: 'center', padding: 16 }}>
      <View accessibilityViewIsModal style={[ui.surface, { width: '100%', maxWidth: 550, maxHeight: '90%', alignSelf: 'center' }]}>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text accessibilityRole="header" style={ui.section}>{panel?.title ?? title}</Text>
          <Button label={t(panel ? 'back' : 'close')} variant="line" onPress={dismiss} />
        </View>
        <FieldPanelContext.Provider value={setPanel}>
          {scroll ? <ScrollView style={panel ? { display: 'none' } : undefined} keyboardShouldPersistTaps="handled">{children}</ScrollView>
            : children}
          {panel?.content}
        </FieldPanelContext.Provider>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export interface FormGroup { title: MessageKey; help?: MessageKey; fields: string[] }

export function Form({ fields, initial, t, submit, label = 'save', locale = 'pt-BR', passwordToggle = false, groups }: {
  fields: Field[]; initial?: Values; t: Translate; submit: (values: Values) => Promise<void>; label?: MessageKey;
  locale?: string; passwordToggle?: boolean; groups?: FormGroup[];
}) {
  const [values, setValues] = useState(() => initialValues(fields, initial));
  const [errors, setErrors] = useState<Record<string, MessageKey>>({});
  const [remote, setRemote] = useState('');
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const busy = useRef(false);
  const inputRefs = useRef<Record<string, ComponentRef<typeof TextInput> | null>>({});
  const { width } = useWindowDimensions();
  const twoColumns = Platform.OS === 'web' && width >= 900;
  const change = (key: string, value: string, clear?: string) => setValues(old => ({
    ...old, ...(clear && old[key] !== value ? { [clear]: '' } : {}), [key]: value,
  }));
  async function save() {
    if (busy.current) return;
    setRemote('');
    const errors = validate(fields, values);
    setErrors(errors);
    if (Object.keys(errors).length) { inputRefs.current[Object.keys(errors)[0]]?.focus(); return; }
    busy.current = true; setPending(true);
    try { await submit(values); } catch (error) { setRemote(errorText(error, t)); }
    finally { busy.current = false; setPending(false); }
  }
  function renderField(field: Field, column = false) {
      const name = t(field.name as MessageKey);
      const canToggle = passwordToggle && field.kind === 'password';
      const placeholder = canToggle ? t(field.name === 'newPassword' ? 'newPasswordPlaceholder' : 'loginPasswordPlaceholder')
        : passwordToggle && field.kind === 'email' ? t('loginEmailPlaceholder') : undefined;
      const choices = field.kind === 'role' ? field.choices?.map(role => [role, roleMessage(role)] as const)
        : field.kind === 'flag' ? [['true', 'active'], ['false', 'inactive']] as const : undefined;
      return <View key={field.name} style={{ gap: 5, ...(column ? { width: '48.5%' as const } : {}) }}>
        <Text style={ui.label}>{name}{field.required ? ' *' : ''}</Text>
        {field.kind === 'date' ? <DateField label={name} value={values[field.name] ?? ''} disabled={pending}
          locale={locale} t={t} onChange={value => change(field.name, value)} />
          : field.kind === 'select' ? <ChoiceField name={field.name} value={values[field.name] ?? ''} options={fieldOptions(field, values)}
            disabled={pending} t={t} onChange={value => change(field.name, value, field.clearOnChange)} />
          : choices ? <View style={ui.row}>{choices.map(([value, key]) => <Button key={value} disabled={pending}
          label={t(key)} selected={values[field.name] === value} variant={values[field.name] === value ? 'primary' : 'line'}
          onPress={() => change(field.name, value)} />)}</View> :
          <View>
          <TextInput ref={element => { inputRefs.current[field.name] = element; }}
            style={[ui.field, canToggle && { paddingRight: design.size.control + 8 }, errors[field.name] && { borderColor: c.danger }]}
            accessibilityLabel={name} editable={!pending} placeholder={placeholder}
            placeholderTextColor={c.muted} secureTextEntry={field.kind === 'password' && !visible[field.name]} value={values[field.name] ?? ''}
            keyboardType={field.kind === 'email' ? 'email-address' : field.kind === 'int' ? 'number-pad' : 'default'}
            autoCapitalize={field.kind === 'email' || field.kind === 'password' || field.name === 'slug' ? 'none' : 'sentences'}
            autoCorrect={field.kind !== 'email' && field.kind !== 'password'} onChangeText={value => change(field.name, value)}
            maxLength={field.kind === 'int' ? undefined : field.max} />
          {canToggle && <Pressable accessibilityRole="button" accessibilityLabel={t(visible[field.name] ? 'hidePassword' : 'showPassword')}
            disabled={pending} onPress={() => setVisible(old => ({ ...old, [field.name]: !old[field.name] }))}
            style={({ pressed }) => [{ position: 'absolute', top: 1, bottom: 1, right: 1, width: design.size.control,
              alignItems: 'center', justifyContent: 'center', borderRadius: design.radius.field,
              backgroundColor: pressed ? c.tint : 'transparent', opacity: pending ? .65 : 1 }]}>
            {visible[field.name] ? <EyeOff size={19} color={c.ink} /> : <Eye size={19} color={c.ink} />}
          </Pressable>}
          </View>}
        {errors[field.name] && <Text style={ui.invalid} accessibilityLiveRegion="polite">{t(errors[field.name])}</Text>}
      </View>;
  }
  return <View style={{ gap: groups ? 20 : 12 }}>
    {groups ? groups.map(group => <View key={group.title} style={{ gap: 10, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 }}>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={ui.section}>{t(group.title)}</Text>
        {group.help && <Text style={ui.muted}>{t(group.help)}</Text>}
      </View>
      <View style={twoColumns ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: '3%', rowGap: 12 } : { gap: 12 }}>
        {group.fields.map(name => fields.find(field => field.name === name)).filter(field => field !== undefined)
          .map(field => renderField(field, twoColumns))}
      </View>
    </View>) : fields.map(field => renderField(field))}
    {remote && <Notice text={remote} error />}
    <View style={groups && twoColumns ? { alignSelf: 'flex-start' } : undefined}>
      <Button label={t(pending ? 'loading' : label)} onPress={() => void save()} disabled={pending} />
    </View>
  </View>;
}

type Choice = { value: string; label: string };

function ChoiceField({ name, value, options, disabled, t, onChange }: {
  name: string; value: string; options: readonly Choice[]; disabled: boolean;
  t: Translate; onChange: (value: string) => void;
}) {
  const { open, dialog } = useFieldDialog(t);
  const placeholder = name === 'stateCode' ? 'selectState' : name === 'cityCode'
    ? (options.length ? 'selectCity' : 'selectStateFirst') : 'select';
  const selected = options.find(option => option.value === value)?.label;
  const label = selected ?? t(placeholder);
  return <View style={{ gap: 8 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ' ▾'}
      accessibilityState={{ disabled: disabled || !options.length }}
      disabled={disabled || !options.length} onPress={() => open(t(name as MessageKey), close =>
        <ChoiceOptions value={value} options={options} t={t} select={next => { onChange(next); close(); }} />)}
      style={({ pressed }) => [ui.field, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        gap: 8, opacity: pressed || disabled ? .7 : 1, backgroundColor: options.length ? c.surface : c.background }]}>
      <Text style={[selected ? ui.text : ui.muted, { flex: 1 }]}>{label}</Text>
      <ChevronDown color={c.muted} size={18} />
    </Pressable>
    {dialog}
  </View>;
}

function ChoiceOptions({ value, options, t, select }: {
  value: string; options: readonly Choice[]; t: Translate; select: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
  const search = fold(query.trim());
  const filtered = search ? options.filter(option => fold(option.label).includes(search)) : options;
  return <View style={{ gap: 8, flexShrink: 1 }}>
    {options.length > 6 && <Input accessibilityLabel={t('search')} placeholder={t('search')} value={query}
      autoCorrect={false} onChangeText={setQuery} />}
    <FlatList data={filtered} keyExtractor={option => option.value} keyboardShouldPersistTaps="handled"
      style={{ maxHeight: 340 }} ListEmptyComponent={<Notice text={t('emptySearch')} />}
      renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: item.value === value }}
        onPress={() => select(item.value)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, padding: 12,
          borderBottomWidth: 1, borderBottomColor: c.line,
          backgroundColor: pressed || item.value === value ? c.tint : c.surface })}>
        <Text style={[ui.text, { flex: 1 }]}>{item.label}</Text>
        {item.value === value && <Check color={c.primary} size={18} />}
      </Pressable>} />
  </View>;
}
