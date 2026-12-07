import { schoolProvisioning } from './school-provisioning-messages';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { coreRequest, type Classroom, type Membership, type School, type User } from './core-api';

type Field = {
  name: string; label: string; type?: 'email' | 'number' | 'password' | 'checkbox' | 'tel';
  required?: boolean; options?: readonly string[]; initial?: string | number | boolean;
  maxLength?: number; min?: number; max?: number; pattern?: string; createOnly?: boolean;
};
type Entity = { id: string };
type Collection<T extends Entity> = {
  title: string; singular: string; path: string; fields: readonly Field[];
  label: (item: T) => string; detail: (item: T) => string; active: (item: T) => boolean;
  statusLabel?: (item: T) => string;
  canEdit?: (item: T) => boolean;
};

const roleChoices = ['SCHOOL_ADMIN', 'TEACHER', 'GUARDIAN'] as const;
const activeField: Field = { name: 'active', label: 'Ativo', type: 'checkbox', initial: true };

export const userCollection: Collection<User> = {
  title: 'Usuários', singular: 'usuário', path: '/users',
  label: (user) => user.displayName, detail: (user) => user.email, active: (user) => user.active,
  fields: [
    { name: 'displayName', label: 'Nome', required: true, maxLength: 120 },
    { name: 'email', label: 'E-mail', type: 'email', required: true, maxLength: 254 },
    { name: 'phone', label: 'Telefone', type: 'tel', maxLength: 32 },
    { name: 'cpf', label: 'CPF (11 dígitos)', pattern: '[0-9]{11}', maxLength: 11 },
    { name: 'password', label: 'Senha (mín. 12 caracteres)', type: 'password', maxLength: 72 },
    activeField,
  ],
};

export const schoolCollection: Collection<School> = {
  title: 'Escolas', singular: 'escola', path: '/schools',
  label: (school) => school.name, detail: (school) => school.slug, active: (school) => school.active,
  statusLabel: (school) => ({
    PENDING: 'Pagamento pendente', ACTIVE: 'Ativa', INACTIVE: 'Inativa', BANNED: 'Banida',
  })[school.status],
  canEdit: (school) => school.status !== 'BANNED',
  fields: [
    { name: 'name', label: 'Nome', required: true, maxLength: 150 },
    { name: 'slug', label: 'Identificador (ex. escola-sol)', required: true, maxLength: 80, pattern: '[a-z0-9]+(-[a-z0-9]+)*' },
    { name: 'timezone', label: 'Fuso horário', required: true, initial: 'America/Sao_Paulo', maxLength: 64 },
    { name: 'locale', label: 'Idioma', required: true, initial: 'pt-BR', maxLength: 32 },
    { name: 'email', label: 'E-mail', type: 'email', maxLength: 254 },
    { name: 'phone', label: 'Telefone', type: 'tel', maxLength: 32 },
    { name: 'cnpj', label: 'CNPJ (14 caracteres)', pattern: '[A-Z0-9]{12}[0-9]{2}', maxLength: 14 },
    { name: 'ownerName', label: schoolProvisioning.ownerName, required: true, maxLength: 120, createOnly: true },
    { name: 'ownerEmail', label: schoolProvisioning.ownerEmail, type: 'email', required: true, maxLength: 254, createOnly: true },
  ],
};

export function classroomCollection(schoolId: string): Collection<Classroom> {
  return {
    title: 'Turmas', singular: 'turma', path: '/schools/' + schoolId + '/classrooms',
    label: (room) => room.name, detail: (room) => String(room.schoolYear), active: (room) => room.active,
    fields: [
      { name: 'name', label: 'Nome', required: true, maxLength: 120 },
      { name: 'schoolYear', label: 'Ano letivo', type: 'number', initial: new Date().getFullYear(), required: true, min: 1900, max: 2200 },
      { name: 'capacity', label: 'Capacidade', type: 'number', min: 1, max: 2147483647 },
      activeField,
    ],
  };
}

export function membershipCollection(schoolId: string): Collection<Membership> {
  return {
    title: 'Vínculos', singular: 'vínculo', path: '/schools/' + schoolId + '/memberships',
    label: (member) => member.displayName, detail: (member) => member.email + ' · ' + member.role,
    active: (member) => !member.revokedAt,
    fields: [
      { name: 'email', label: 'E-mail do usuário existente', type: 'email', required: true, maxLength: 254 },
      { name: 'role', label: 'Papel', options: roleChoices, initial: 'TEACHER' },
      activeField,
    ],
  };
}

function describeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocorreu um erro.';
}

export function Records<T extends Entity>({
  collection, token, rowAction, onCreated,
}: {
  collection: Collection<T>; token: string; rowAction?: (item: T) => ReactNode; onCreated?: (item: T) => void;
}) {
  const [items, setItems] = useState<T[]>([]);
  const [editor, setEditor] = useState<T | 'create' | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { path } = collection;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void coreRequest<T[]>(path, { token, signal: controller.signal }).then(setItems).catch((failure) => {
      if (!controller.signal.aborted) setError(describeError(failure));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [path, token]);

  async function save(event: FormEvent<HTMLFormElement>, editing: T | 'create') {
    event.preventDefault();
    const data: Record<string, unknown> = {};
    const form = new FormData(event.currentTarget);
    for (const field of collection.fields) {
      if (editing !== 'create' && field.createOnly) continue;
      if (!form.has(field.name) && field.type !== 'checkbox') continue;
      const raw = String(form.get(field.name) ?? '');
      const value = field.type === 'password' ? raw : raw.trim();
      if (field.type === 'checkbox') {
        if (field.name !== 'active' || !isMembership || editing !== 'create') data[field.name] = form.has(field.name);
      } else if (field.type === 'number') {
        data[field.name] = value ? Number(value) : null;
      } else {
        data[field.name] = value || null;
      }
    }
    if (editing === 'create' && path === '/schools') {
      data.owner = { email: data.ownerEmail, displayName: data.ownerName };
      delete data.ownerEmail;
      delete data.ownerName;
    }
    const url = editing === 'create' ? path : path + '/' + editing.id;
    setBusy(true);
    setError('');
    try {
      const updated = await coreRequest<T>(url, { token, method: editing === 'create' ? 'POST' : 'PUT', data });
      setItems((current) => [...current.filter((item) => item.id !== updated.id), updated]);
      if (editing === 'create') onCreated?.(updated);
      setEditor(null);
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(item: T) {
    if (!window.confirm('Desativar ' + collection.label(item) + '?')) return;
    setBusy(true);
    setError('');
    try {
      await coreRequest(path + '/' + item.id, { token, method: 'DELETE' });
      const updated = await coreRequest<T>(path + '/' + item.id, { token });
      setItems((current) => current.map((row) => row.id === updated.id ? updated : row));
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }

  const isMembership = path.endsWith('/memberships');
  return (
    <section className="records">
      <div className="section-header">
        <h2>{collection.title}</h2>
        <button type="button" disabled={busy || loading} onClick={() => { setError(''); setEditor('create'); }}>Adicionar</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {editor && (
        <form key={editor === 'create' ? 'create' : editor.id} className="editor" onSubmit={(event) => void save(event, editor)}>
          <h3>{editor === 'create' ? 'Adicionar ' : 'Editar '}{collection.singular}</h3>
          <div className="fields">
            {collection.fields.filter((field) => editor === 'create' || !field.createOnly).filter((field) => !isMembership || (editor === 'create' ? field.name !== 'active' : field.name !== 'email')).map((field) => {
              const item = editor === 'create' ? null : Object.fromEntries(Object.entries(editor)) as Record<string, unknown>;
              const value = field.name === 'active' && editor !== 'create'
                ? collection.active(editor)
                : item?.[field.name] ?? field.initial ?? '';
              const required = field.required || (field.type === 'password' && editor === 'create');
              return (
                <label key={field.name} className={field.type === 'checkbox' ? 'checkbox' : undefined}>
                  {field.label}
                  {field.options ? (
                    <select name={field.name} defaultValue={String(value)} disabled={busy}>
                      {field.options.map((option) => <option key={option}>{option}</option>)}
                    </select>
                  ) : field.type === 'checkbox' ? (
                    <input name={field.name} type="checkbox" defaultChecked={Boolean(value)} disabled={busy} />
                  ) : (
                    <input name={field.name} type={field.type ?? 'text'} defaultValue={String(value)}
                      required={required} disabled={busy} maxLength={field.maxLength} pattern={field.pattern}
                      min={field.min} max={field.max} minLength={field.type === 'password' ? 12 : undefined}
                      autoComplete={field.type === 'password' ? 'new-password' : undefined} />
                  )}
                </label>
              );
            })}
          </div>
          <div className="actions">
            <button type="submit" disabled={busy}>Salvar</button>
            <button type="button" disabled={busy} onClick={() => { setError(''); setEditor(null); }}>Cancelar</button>
          </div>
        </form>
      )}
      {loading && <p role="status">Carregando…</p>}
      {!loading && !items.length && !error && <p>Nenhum registro.</p>}
      <ul className="record-list">
        {[...items].sort((a, b) => collection.label(a).localeCompare(collection.label(b))).map((item) => (
          <li key={item.id}>
            <div>
              <strong>{collection.label(item)}</strong>
              <small>{collection.detail(item)} · {collection.statusLabel?.(item) ?? (collection.active(item) ? 'Ativo' : 'Inativo')}</small>
            </div>
            <div className="actions">
              {rowAction?.(item)}
              {(collection.canEdit?.(item) ?? true) && (
                <button type="button" disabled={busy} onClick={() => { setError(''); setEditor(item); }}>Editar</button>
              )}
              {collection.active(item) && <button type="button" disabled={busy} onClick={() => void deactivate(item)}>Desativar</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
