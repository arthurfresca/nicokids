import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text,
  TextInput, View, type TextInputProps } from 'react-native';
import { ApiError, initialValues, validate, type Field, type Values } from '@minha-escolinha/api-client';
import { SvgXml } from 'react-native-svg';
import { DateField } from './date-field';
import BookOpen from 'lucide-react-native/icons/book-open';
import { design, initials, languageFlags, roleMessage, type Language, type MessageKey, type Translate } from '@minha-escolinha/ui';

const c = design.color;
export function BrandMark() {
  return <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: c.sky, alignItems: 'center', justifyContent: 'center' }}>
    <BookOpen size={21} color={c.skyInk} />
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
    ? (selected ? c.railSelected : c.rail) : c.primary;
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
export function Dialog({ title, t, children, close }: { title: string; t: Translate; children: ReactNode; close: () => void }) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [close]);
  return <Modal transparent animationType="none" visible onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: '#182b2277', justifyContent: 'center', padding: 16 }}>
      <View accessibilityViewIsModal style={[ui.surface, { width: '100%', maxWidth: 550, maxHeight: '90%', alignSelf: 'center' }]}>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text accessibilityRole="header" style={ui.section}>{title}</Text><Button label={t('close')} variant="line" onPress={close} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Form({ fields, initial, t, submit, label = 'save', locale = 'pt-BR' }: {
  fields: Field[]; initial?: Values; t: Translate; submit: (values: Values) => Promise<void>; label?: MessageKey; locale?: string;
}) {
  const [values, setValues] = useState(() => initialValues(fields, initial));
  const [errors, setErrors] = useState<Record<string, MessageKey>>({});
  const [remote, setRemote] = useState('');
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const inputRefs = useRef<Record<string, ComponentRef<typeof TextInput> | null>>({});
  const change = (key: string, value: string) => setValues(old => ({ ...old, [key]: value }));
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
  return <View style={{ gap: 12 }}>
    {fields.map(field => {
      const name = t(field.name as MessageKey);
      const choices = field.kind === 'role' ? field.choices?.map(role => [role, roleMessage(role)] as const)
        : field.kind === 'flag' ? [['true', 'active'], ['false', 'inactive']] as const : undefined;
      return <View key={field.name} style={{ gap: 5 }}>
        <Text style={ui.label}>{name}{field.required ? ' *' : ''}</Text>
        {field.kind === 'date' ? <DateField label={name} value={values[field.name] ?? ''} disabled={pending}
          locale={locale} t={t} onChange={value => change(field.name, value)} />
          : field.kind === 'select' ? <ChoiceField value={values[field.name] ?? ''} options={field.options ?? []}
            disabled={pending} t={t} onChange={value => change(field.name, value)} />
          : choices ? <View style={ui.row}>{choices.map(([value, key]) => <Button key={value} disabled={pending}
          label={t(key)} selected={values[field.name] === value} variant={values[field.name] === value ? 'primary' : 'line'}
          onPress={() => change(field.name, value)} />)}</View> :
          <TextInput ref={element => { inputRefs.current[field.name] = element; }} style={[ui.field, errors[field.name] && { borderColor: c.danger }]}
            accessibilityLabel={name} editable={!pending}
            placeholderTextColor={c.muted} secureTextEntry={field.kind === 'password'} value={values[field.name] ?? ''}
            keyboardType={field.kind === 'email' ? 'email-address' : field.kind === 'int' ? 'number-pad' : 'default'}
            autoCapitalize={field.kind === 'email' || field.kind === 'password' || field.name === 'slug' ? 'none' : 'sentences'}
            autoCorrect={field.kind !== 'email' && field.kind !== 'password'} onChangeText={value => change(field.name, value)}
            maxLength={field.kind === 'int' ? undefined : field.max} />}
        {errors[field.name] && <Text style={ui.invalid} accessibilityLiveRegion="polite">{t(errors[field.name])}</Text>}
      </View>;
    })}
    {remote && <Notice text={remote} error />}
    <Button label={t(pending ? 'loading' : label)} onPress={() => void save()} disabled={pending} />
  </View>;
}

function ChoiceField({ value, options, disabled, t, onChange }: {
  value: string; options: readonly { value: string; label: string }[]; disabled: boolean;
  t: Translate; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const filtered = options.filter(option => option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <View style={{ gap: 8 }}>
    <Button variant="line" label={(options.find(option => option.value === value)?.label ?? t('select')) + ' ▾'}
      disabled={disabled || !options.length} onPress={() => { setQuery(''); setOpen(!open); }} />
    {open && <>
      {options.length > 6 && <Input accessibilityLabel={t('search')} placeholder={t('search')} value={query} onChangeText={setQuery} />}
      {!filtered.length && <Notice text={t('emptySearch')} />}
      <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 5 }}>{filtered.map(option => <Button key={option.value} label={option.label}
          selected={option.value === value} disabled={disabled} variant={option.value === value ? 'primary' : 'line'}
          onPress={() => { onChange(option.value); setOpen(false); }} />)}</View>
      </ScrollView>
    </>}
  </View>;
}
