export type Locale = 'pt-BR' | 'en';
export type Role = 'SCHOOL_ADMIN' | 'TEACHER' | 'GUARDIAN';
export type SchoolStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'BANNED';
export type Provider = 'google' | 'facebook';
export interface Actor { id: string; displayName: string; platformAdmin: boolean }
export interface Session { token: string; user: Actor }
export interface SchoolRole { schoolId: string; schoolName: string; role: Role; schoolActive: boolean }
export interface User { id: string; displayName: string; email: string; phone: string | null; cpf: string | null; active: boolean }
export interface SchoolLocation { countryCode: 'BR'; stateCode: string; cityCode: number }
export interface StateLocations { code: string; name: string; cities: { code: number; name: string; timezone: string }[] }
export interface SchoolProfile { name: string; slug: string; timezone?: string; location?: SchoolLocation | null; locale: string; email: string | null; phone: string | null; cnpj: string | null }
export interface School extends SchoolProfile { id: string; status: SchoolStatus; active: boolean; timezone: string }
export interface Owner { email: string; displayName: string }
export interface TemporaryAccess { email: string; password: string; expiresAt: string }
export interface CreatedSchool extends School { temporaryAccess?: TemporaryAccess }
export interface StudentInput { name: string; birthDate: string | null; active: boolean; classroomId?: string | null }
export interface Student extends StudentInput { id: string; schoolId: string }
export interface ClassroomInput { name: string; schoolYear: number; capacity: number | null; active: boolean }
export interface Classroom extends ClassroomInput { id: string; schoolId: string }
export interface Membership { id: string; schoolId: string; userId: string; email: string; displayName: string; role: Role; revokedAt: string | null }
export interface Invitation { id: string; schoolId: string; email: string; role: Role; createdBy: string; expiresAt: string; acceptedAt: string | null; revokedAt: string | null }
export interface IssuedInvitation { invitation: Invitation; token: string; link: string }
export interface UserInput { email: string; displayName: string; cpf: string | null; phone: string | null; active: boolean; password?: string }
export interface Registration { email: string; displayName: string; password: string; phone?: string; cpf?: string }
export const roles = ['SCHOOL_ADMIN', 'TEACHER', 'GUARDIAN'] as const;
export const schoolStatuses = ['PENDING', 'ACTIVE', 'INACTIVE', 'BANNED'] as const;
export const passwordChangeType = 'urn:minha-escolinha:password-change-required';

export class ApiError extends Error {
  constructor(readonly status: number, readonly detail?: string, readonly type?: string) {
    super(detail ?? String(status));
  }
}

export function coreClient(options: { origin?: string; locale: Locale; token?: string; onExpired?: () => void; fetch?: typeof fetch }) {
  const root = (options.origin ?? '').replace(/\/$/, '') + '/api/school-core';
  const send = options.fetch ?? fetch;
  async function request<T>(path: string, method = 'GET', body?: object, headers?: Record<string, string>, signal?: AbortSignal): Promise<T> {
    const response = await send(root + '/v1' + path, {
      method, signal, headers: {
        Accept: 'application/json, application/problem+json', 'Accept-Language': options.locale,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}), ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      if (response.status === 401 && options.token) options.onExpired?.();
      const problem = await response.json().catch(() => undefined) as { detail?: string; type?: string } | undefined;
      throw new ApiError(response.status, problem?.detail, problem?.type);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  }
  function schoolPath(school: string) { return '/schools/' + encodeURIComponent(school); }
  function resources<Row, Input>(path: string) {
    return {
      list: (signal?: AbortSignal) => request<Row[]>(path, 'GET', undefined, undefined, signal),
      create: (data: Input & object) => request<Row>(path, 'POST', data),
      update: (id: string, data: Input & object) => request<Row>(path + '/' + encodeURIComponent(id), 'PUT', data),
      remove: (id: string) => request<void>(path + '/' + encodeURIComponent(id), 'DELETE'),
    };
  }
  return {
    login: (email: string, password: string) => request<Session>('/session', 'POST', { email, password }),
    replacePassword: (email: string, temporaryPassword: string, newPassword: string) =>
      request<Session>('/session/temporary-password', 'POST', { email, temporaryPassword, newPassword }),
    register: (data: Registration) => request<User>('/registration', 'POST', data),
    logout: () => request<void>('/session', 'DELETE'),
    me: () => request<Actor>('/session'),
    roles: (signal?: AbortSignal) => request<SchoolRole[]>('/session/memberships', 'GET', undefined, undefined, signal),
    providers: () => request<Provider[]>('/social/providers'),
    socialUrl: (provider: Provider) => root + '/oauth2/authorization/' + provider,
    exchange: () => request<Session>('/social/exchange', 'POST', undefined, { 'X-Core-Social-Exchange': 'true' }),
    acceptInvitation: (token: string, account?: { displayName: string; password: string }) =>
      request<Membership>('/invitations/accept', 'POST', { token, account }),
    users: resources<User, UserInput>('/users'),
    locations: (signal?: AbortSignal) => request<StateLocations[]>('/locations/BR/states', 'GET', undefined, undefined, signal),
    schools: {
      list: (signal?: AbortSignal) => request<School[]>('/schools', 'GET', undefined, undefined, signal),
      get: (id: string, signal?: AbortSignal) => request<School>(schoolPath(id), 'GET', undefined, undefined, signal),
      create: (data: SchoolProfile & { owner?: Owner }) => request<CreatedSchool>('/schools', 'POST', data),
      update: (id: string, data: SchoolProfile) => request<School>(schoolPath(id), 'PUT', data),
      activate: (id: string) => request<School>(schoolPath(id) + '/activation', 'PUT'),
      ban: (id: string, banned: boolean) => request<School>(schoolPath(id) + '/ban', 'PUT', { banned }),
      remove: (id: string) => request<void>(schoolPath(id), 'DELETE'),
    },
    students: (id: string) => {
      const path = schoolPath(id) + '/students';
      return { ...resources<Student, StudentInput>(path), changeClassroom: (studentId: string, classroomId: string | null) =>
        request<Student>(path + '/' + encodeURIComponent(studentId) + '/classroom', 'PUT', { classroomId }) };
    },
    classrooms: (id: string) => resources<Classroom, ClassroomInput>(schoolPath(id) + '/classrooms'),
    memberships: (id: string) => {
      const path = schoolPath(id) + '/memberships';
      return {
        list: (signal?: AbortSignal) => request<Membership[]>(path, 'GET', undefined, undefined, signal),
        create: (email: string, role: Role) => request<Membership>(path, 'POST', { email, role }),
        update: (member: string, role: Role, active: boolean) =>
          request<Membership>(path + '/' + encodeURIComponent(member), 'PUT', { role, active }),
        remove: (member: string) => request<void>(path + '/' + encodeURIComponent(member), 'DELETE'),
      };
    },
    invitations: (id: string) => {
      const path = schoolPath(id) + '/invitations';
      return {
        list: (signal?: AbortSignal) => request<Invitation[]>(path, 'GET', undefined, undefined, signal),
        create: (email: string, role: Role) => request<IssuedInvitation>(path, 'POST', { email, role }),
        remove: (invite: string) => request<void>(path + '/' + encodeURIComponent(invite), 'DELETE'),
      };
    },
  };
}
export type CoreClient = ReturnType<typeof coreClient>;

export function canManageSchool(schoolId: string, memberships: readonly SchoolRole[]): boolean {
  return memberships.some(membership => membership.schoolId === schoolId && membership.role === 'SCHOOL_ADMIN');
}

export function schoolRouteAccess(schoolId: string | undefined, memberships: readonly SchoolRole[], context?: Role) {
  if (context === 'TEACHER' || context === 'GUARDIAN' ||
      (memberships.length > 0 && memberships.every(membership => membership.role !== 'SCHOOL_ADMIN'))) return 'placeholder';
  return schoolId && canManageSchool(schoolId, memberships) ? 'allowed' : 'denied';
}

export function listPage<T>(items: readonly T[], query: string, searchable: (item: T) => string,
                            direction: 'asc' | 'desc', page: number, size: number, locale: Locale) {
  const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase(locale);
  const normalized = fold(query.trim());
  const filtered = items.filter(item => fold(searchable(item)).includes(normalized))
    .sort((a, b) => searchable(a).localeCompare(searchable(b), locale) * (direction === 'asc' ? 1 : -1));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.max(1, Math.min(page, pages));
  return { items: filtered.slice((current - 1) * size, current * size), total: filtered.length, page: current, pages };
}
