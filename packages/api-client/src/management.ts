import { roles, type CoreClient, type Role, type SchoolProfile, type StateLocations } from './core';

export type FieldKind = 'text' | 'email' | 'password' | 'int' | 'date' | 'flag' | 'role' | 'select';
export interface Field {
  name: string; kind: FieldKind; required?: boolean; initial?: string; max?: number; min?: number;
  pattern?: RegExp; choices?: readonly Role[];
  options?: readonly { value: string; label: string }[];
  optionsFor?: (values: Values) => readonly { value: string; label: string }[];
  clearOnChange?: string;
}
export type Values = Record<string, string>;
export type Validation = 'required' | 'invalid' | 'validEmail' | 'validPassword' | 'validDate' | 'validNumber';
export type RowStatus = 'active' | 'inactive' | 'pending' | 'banned' | 'revoked' | 'accepted' | 'expired';
export interface Row {
  id: string; title: string; subtitle: string; status: RowStatus; role?: Role; date?: string; values: Values;
}
export interface Collection {
  list: (signal?: AbortSignal) => Promise<Row[]>;
  create?: (values: Values) => Promise<{ secret?: string; email?: string; expiresAt?: string }>;
  update?: (id: string, values: Values) => Promise<void>;
  remove?: (id: string) => Promise<void>;
  fields: (editing: boolean) => Field[];
  deleteLabel: 'deactivate' | 'revoke';
}
export type ManagedCollection = 'students' | 'classrooms' | 'memberships' | 'invitations';
export const collections = ['students', 'classrooms', 'memberships', 'invitations'] as const;

export function editorFields(collection: Collection, row?: Row) {
  const fields = collection.fields(!!row);
  // Active records use the explicit, confirmed deactivate or revoke action.
  return row?.status === 'active' && collection.remove ? fields.filter(field => field.name !== 'active') : fields;
}

const nameField: Field = { name: 'name', kind: 'text', required: true, max: 150 };
const emailField: Field = { name: 'email', kind: 'email', required: true, max: 254 };
const activeField: Field = { name: 'active', kind: 'flag', initial: 'true' };
const memberRole: Field = { name: 'role', kind: 'role', initial: 'TEACHER', choices: roles };
const activeStatus = (active: boolean) => active ? 'active' : 'inactive';
export const schoolFields: Field[] = [
  nameField, { name: 'slug', kind: 'text', required: true, max: 80, pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/ },
  { name: 'locale', kind: 'text', required: true, initial: 'pt-BR', max: 32 },
  { ...emailField, required: false }, { name: 'phone', kind: 'text', max: 32 },
  { name: 'cnpj', kind: 'text', max: 14, pattern: /^[A-Z0-9]{12}[0-9]{2}$/ },
];
export function schoolLocationFields(states: StateLocations[], locale: string): Field[] {
  const order = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label, locale);
  return [
    { name: 'stateCode', kind: 'select', required: true, clearOnChange: 'cityCode',
      options: states.map(state => ({ value: state.code, label: state.name })).sort(order) },
    { name: 'cityCode', kind: 'select', required: true, optionsFor: values => (states.find(state => state.code === values.stateCode)?.cities ?? [])
      .map(city => ({ value: String(city.code), label: city.name })).sort(order) },
  ];
}

export function fieldOptions(field: Field, values: Values) {
  return field.optionsFor?.(values) ?? field.options ?? [];
}
export const ownerFields: Field[] = [
  { name: 'ownerName', kind: 'text', required: true, max: 120 },
  { ...emailField, name: 'ownerEmail' },
];
export const loginFields: Field[] = [emailField, { name: 'password', kind: 'password', required: true, max: 72 }];
export const newPasswordField: Field = { name: 'newPassword', kind: 'password', required: true, min: 10, max: 72 };
export const registrationFields: Field[] = [
  { name: 'displayName', kind: 'text', required: true, max: 120 },
  emailField, { ...newPasswordField, name: 'password' },
  { name: 'phone', kind: 'text', max: 32 }, { name: 'cpf', kind: 'text', max: 11, pattern: /^\d{11}$/ },
];

export function initialValues(fields: readonly Field[], values?: Values): Values {
  return Object.fromEntries(fields.map(field => [field.name, values?.[field.name] ?? field.initial ?? '']));
}

export function validate(fields: readonly Field[], values: Values): Record<string, Validation> {
  const errors: Record<string, Validation> = {};
  for (const field of fields) {
    const raw = values[field.name] ?? '';
    const value = field.kind === 'password' ? raw : raw.trim();
    if (!value) { if (field.required) errors[field.name] = 'required'; continue; }
    if (field.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[field.name] = 'validEmail';
    else if (field.kind === 'password' && ((field.min ?? 0) > value.length || byteLength(value) > 72)) errors[field.name] = 'validPassword';
    else if (field.kind === 'int' && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))
      || Number(value) < (field.min ?? 0) || Number(value) > (field.max ?? 2147483647))) errors[field.name] = 'validNumber';
    else if (field.kind === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value)
      || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value
      || value > localDateString(new Date()))) errors[field.name] = 'validDate';
    else if (field.kind === 'select' && !fieldOptions(field, values).some(option => option.value === value)) errors[field.name] = 'invalid';
    else if ((field.kind !== 'int' && field.max !== undefined && value.length > field.max)
      || (field.pattern && !field.pattern.test(value))) errors[field.name] = 'invalid';
  }
  return errors;
}

export function localDateString(date: Date): string {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}

export function ageInYears(birthDate: string, today: Date): number {
  const [year, month, day] = birthDate.split('-').map(Number);
  const hadBirthday = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

function byteLength(value: string) {
  return [...value].reduce((length, character) => {
    const code = character.codePointAt(0) ?? 0;
    return length + (code <= 127 ? 1 : code <= 2047 ? 2 : code <= 65535 ? 3 : 4);
  }, 0);
}

const optional = (value: string | undefined) => value?.trim() || null;
const enabled = (values: Values) => values.active === 'true';
function strings(values: object): Values {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value ?? '')]));
}
function selectedRole(values: Values): Role {
  return roles.find(role => values.role === role) ?? 'TEACHER';
}
export function schoolProfile(values: Values): SchoolProfile {
  return { name: values.name.trim(), slug: values.slug.trim(),
    location: values.stateCode && values.cityCode ? { countryCode: 'BR', stateCode: values.stateCode, cityCode: Number(values.cityCode) } : undefined,
    locale: values.locale.trim(), email: optional(values.email), phone: optional(values.phone), cnpj: optional(values.cnpj) };
}
export function schoolValues(school: SchoolProfile) {
  return { ...strings(school),
    stateCode: school.location?.stateCode ?? '', cityCode: school.location ? String(school.location.cityCode) : '' };
}

export function userCollection(api: CoreClient): Collection {
  const input = (v: Values) => ({
    displayName: v.displayName.trim(), email: v.email.trim(), phone: optional(v.phone), cpf: optional(v.cpf),
    active: enabled(v), password: v.password || undefined,
  });
  return {
    list: async signal => (await api.users.list(signal)).map(u =>
      ({ id: u.id, title: u.displayName, subtitle: u.email, status: activeStatus(u.active), values: strings(u) })),
    create: async v => { await api.users.create(input(v)); return {}; },
    update: async (id, v) => { await api.users.update(id, input(v)); },
    remove: api.users.remove, deleteLabel: 'deactivate',
    fields: editing => [
      registrationFields[0], emailField, { name: 'phone', kind: 'text', max: 32 },
      { name: 'cpf', kind: 'text', max: 11, pattern: /^\d{11}$/ },
      { ...registrationFields[2], required: !editing }, activeField,
    ],
  };
}

export function schoolCollection(api: CoreClient, school: string, kind: ManagedCollection, platform: boolean): Collection {
  if (kind === 'students') {
    const endpoint = api.students(school);
    const input = (v: Values) => ({ name: v.name.trim(), birthDate: optional(v.birthDate), active: enabled(v) });
    return {
      list: async signal => (await endpoint.list(signal)).map(u =>
        ({ id: u.id, title: u.name, subtitle: '', date: u.birthDate ?? undefined, status: activeStatus(u.active), values: strings(u) })),
      create: async v => {
        await endpoint.create({ ...input(v), classroomId: v.classroomId?.trim() || undefined });
        return {};
      },
      update: async (id, v) => { await endpoint.update(id, input(v)); },
      remove: endpoint.remove, deleteLabel: 'deactivate',
      fields: () => [nameField, { name: 'birthDate', kind: 'date', max: 10 }, activeField],
    };
  }
  if (kind === 'classrooms') {
    const endpoint = api.classrooms(school);
    const input = (v: Values) => ({ name: v.name.trim(), schoolYear: Number(v.schoolYear),
      capacity: v.capacity.trim() ? Number(v.capacity) : null, active: enabled(v) });
    return {
      list: async signal => (await endpoint.list(signal)).map(u =>
        ({ id: u.id, title: u.name, subtitle: String(u.schoolYear), status: activeStatus(u.active), values: strings(u) })),
      create: async v => { await endpoint.create(input(v)); return {}; },
      update: async (id, v) => { await endpoint.update(id, input(v)); },
      remove: endpoint.remove, deleteLabel: 'deactivate',
      fields: () => [{ ...nameField, max: 120 }, { name: 'schoolYear', kind: 'int', required: true,
        initial: String(new Date().getFullYear()), min: 1900, max: 2200 },
        { name: 'capacity', kind: 'int', min: 1 }, activeField],
    };
  }
  if (kind === 'memberships') {
    const endpoint = api.memberships(school);
    return {
      list: async signal => (await endpoint.list(signal)).map(u => ({
        id: u.id, title: u.displayName, subtitle: u.email, role: u.role, status: u.revokedAt ? 'revoked' : 'active',
        values: { role: u.role, active: String(!u.revokedAt) },
      })),
      create: platform ? async v => { await endpoint.create(v.email.trim(), selectedRole(v)); return {}; } : undefined,
      update: async (id, v) => { await endpoint.update(id, selectedRole(v), enabled(v)); },
      remove: endpoint.remove, deleteLabel: 'revoke',
      fields: editing => editing ? [memberRole, activeField] : [emailField, memberRole],
    };
  }
  const endpoint = api.invitations(school);
  return {
    list: async signal => (await endpoint.list(signal)).map(u => ({
      id: u.id, title: u.email, subtitle: '', role: u.role, date: u.expiresAt,
      status: u.revokedAt ? 'revoked' : u.acceptedAt ? 'accepted' : Date.parse(u.expiresAt) < Date.now() ? 'expired' : 'pending',
      values: {},
    })),
    create: async v => ({ secret: (await endpoint.create(v.email.trim(), selectedRole(v))).link }),
    remove: endpoint.remove, deleteLabel: 'revoke', fields: () => [emailField, memberRole],
  };
}
