export const brand = 'Minha Escolinha';
export { languageFlags } from './flags';
export { design, featureAccents } from './tokens';
export { translator, type Language, type MessageKey, type Translate } from './messages';
export const roleMessage = (role: 'SCHOOL_ADMIN' | 'TEACHER' | 'GUARDIAN') => ({
  SCHOOL_ADMIN: 'schoolAdmin', TEACHER: 'teacher', GUARDIAN: 'guardian',
} as const)[role];
export function initials(name: string, locale: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => [...part][0] ?? '').join('').toLocaleUpperCase(locale);
}
