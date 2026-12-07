export type SchoolRole = 'SCHOOL_ADMIN' | 'TEACHER' | 'GUARDIAN';
export type Actor = { id: string; displayName: string; platformAdmin: boolean };
export type Session = { token: string; user: Actor };
export type User = {
  id: string; email: string; displayName: string; phone: string | null; cpf: string | null; active: boolean;
};
export type TemporaryAccess = { email: string; password: string; expiresAt: string };
export type School = {
  id: string; name: string; slug: string; timezone: string; locale: string;
  temporaryAccess?: TemporaryAccess; email: string | null; phone: string | null; cnpj: string | null; status: "PENDING" | "ACTIVE" | "INACTIVE" | "BANNED"; active: boolean;
};
export type Classroom = { id: string; name: string; schoolYear: number; capacity: number | null; active: boolean };
export type Membership = {
  id: string; userId: string; displayName: string; email: string; role: SchoolRole; revokedAt: string | null;
};

export class CoreApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function coreRequest<T>(
  path: string,
  options: { token?: string; method?: string; data?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { token, method = 'GET', data, signal } = options;
  const headers: Record<string, string> = { Accept: 'application/json, application/problem+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/school-core/v1' + path, {
    method, headers, body: data === undefined ? undefined : JSON.stringify(data), signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    const problem: { detail?: string } = await response.json().catch(() => ({}));
    const fallback = response.status === 401
      ? 'Credenciais inválidas ou sessão expirada.'
      : 'Falha ao processar a solicitação (' + response.status + ').';
    throw new CoreApiError(response.status, problem.detail ?? fallback);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
