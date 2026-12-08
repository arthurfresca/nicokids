import { useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { editorFields, listPage, type Collection, type Locale, type Row, type Values } from '@minha-escolinha/api-client';
import { roleMessage, type MessageKey, type Translate } from '@minha-escolinha/ui';
import { Dialog, Form, Notice, TableSkeleton, errorText } from './ui';

export function Confirm({ action, t, close, run }: {
  action: MessageKey; t: Translate; close: () => void; run: () => Promise<void>;
}) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <Dialog title={t('confirmTitle')} close={() => { if (!pending.current) close(); }}>
    <p>{t('confirmBody')}</p>{error && <Notice error>{error}</Notice>}
    <button disabled={busy} className="secondary" onClick={close}>{t('cancel')}</button>{' '}
    <button disabled={busy} className="danger" onClick={async () => {
      if (pending.current) return;
      pending.current = true; setBusy(true);
      try { await run(); close(); } catch (e) { setError(errorText(e, t)); }
      finally { pending.current = false; setBusy(false); }
    }}>{t(busy ? 'loading' : action)}</button>
  </Dialog>;
}

export function Records({ records, cache, t, locale, view }: {
  records: Collection; cache: string[]; t: Translate; locale: Locale;
  view?: (row: Row) => ReactNode;
}) {
  const query = useQuery({ queryKey: [...cache, locale], queryFn: ({ signal }) => records.list(signal) });
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Row | 'new'>();
  const [remove, setRemove] = useState<Row>();
  const [secret, setSecret] = useState<{ secret?: string; email?: string; expiresAt?: string }>();
  const [copied, setCopied] = useState(false);
  const [success, setSuccess] = useState(false);
  const rows = query.data ?? [];
  const result = listPage(rows.filter(row => !status || row.status === status), search,
    row => row.title + ' ' + row.subtitle + ' ' + (row.role ? t(roleMessage(row.role)) : ''), direction, page, 12, locale);
  async function save(values: Values) {
    if (editor === 'new') {
      const result = await records.create?.(values);
      if (result?.secret) { setCopied(false); setSecret(result); }
    } else if (editor) await records.update?.(editor.id, { ...editor.values, ...values });
    setEditor(undefined); setSuccess(true); refresh();
  }
  function refresh() {
    void queryClient.invalidateQueries({ queryKey: cache.slice(0, 1) });
  }
  return <section>
    {success && <Notice>{t('success')}</Notice>}
    <div className="toolbar">
      <input className="search" type="search" aria-label={t('search')} placeholder={t('search')} value={search}
        onChange={e => { setSearch(e.target.value); setPage(1); }} />
      <select aria-label={t('filterStatus')} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">{t('all')}</option>{[...new Set(rows.map(r => r.status))].map(item => <option key={item} value={item}>{t(item)}</option>)}
      </select>
      <select aria-label={t('sort')} value={direction} onChange={e => { setDirection(e.target.value === 'asc' ? 'asc' : 'desc'); setPage(1); }}>
        <option value="asc">{t('ascending')}</option><option value="desc">{t('descending')}</option>
      </select>
      <button className="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>{t('refresh')}</button>
      {records.create && <button onClick={() => { setSuccess(false); setEditor('new'); }}>+ {t('create')}</button>}
    </div>
    {query.isPending && query.isFetching && <TableSkeleton label={t('loading')} />}
    {!query.isPending && query.isFetching && <div className="progress" role="status" aria-label={t('loading')} />}
    {query.error && <Notice error>{errorText(query.error, t)} <button className="secondary" onClick={() => void query.refetch()}>{t('retry')}</button></Notice>}
    {query.data && <div className="table-frame">
      <table><thead><tr>{(['name', 'status', 'actions'] as const).map(key => <th key={key} scope="col">{t(key)}</th>)}</tr></thead>
      <tbody>{result.items.map(row => <tr key={row.id}>
        <td><strong>{row.title}</strong><small>{[row.subtitle, row.role && t(roleMessage(row.role)),
          row.date && new Intl.DateTimeFormat(locale, row.date.length === 10 ? { timeZone: 'UTC' } : undefined).format(new Date(row.date))]
          .filter(Boolean).join(' · ')}</small></td>
        <td><span className={'badge ' + row.status}>{t(row.status)}</span></td>
        <td className="row-actions">{view?.(row)}
          {records.update && <button className="secondary" onClick={() => { setSuccess(false); setEditor(row); }}>{t('edit')}</button>}
          {records.remove && !['inactive', 'revoked', 'expired', 'accepted'].includes(row.status) &&
            <button className="secondary destructive" onClick={() => { setSuccess(false); setRemove(row); }}>{t(records.deleteLabel)}</button>}
        </td>
      </tr>)}</tbody></table>
      {!result.total && <p className="empty">{t(rows.length ? 'emptySearch' : 'empty')}</p>}
      <footer className="pagination"><span>{new Intl.NumberFormat(locale).format(result.total)} {t('results')}</span>
        <button className="secondary" disabled={result.page <= 1} onClick={() => setPage(result.page - 1)}>{t('previous')}</button>
        <span>{result.page} / {result.pages}</span>
        <button className="secondary" disabled={result.page >= result.pages} onClick={() => setPage(result.page + 1)}>{t('next')}</button>
      </footer>
    </div>}
    {editor && <Dialog title={t(editor === 'new' ? 'create' : 'edit')} close={() => setEditor(undefined)}>
      <Form fields={editorFields(records, editor === 'new' ? undefined : editor)} initial={editor === 'new' ? undefined : editor.values} t={t} submit={save} />
    </Dialog>}
    {remove && <Confirm action={records.deleteLabel} t={t} close={() => setRemove(undefined)} run={async () => {
      await records.remove?.(remove.id); setSuccess(true); refresh();
    }} />}
    {secret && <Dialog title={t(secret.email ? 'temporary' : 'inviteLink')} close={() => setSecret(undefined)}>
      <p>{t(secret.email ? 'privateAccess' : 'sharePrivate')}</p>
      {secret.email && <p>{secret.email}</p>}
      <input aria-label={t(secret.email ? 'temporaryPassword' : 'inviteLink')} value={secret.secret} readOnly onFocus={e => e.target.select()} />
      {navigator.clipboard && secret.secret && <p><button className="secondary" onClick={() => {
        if (secret.secret) void navigator.clipboard.writeText(secret.secret).then(() => setCopied(true)).catch(() => undefined);
      }}>{t(copied ? 'copied' : 'copy')}</button></p>}
      {secret.expiresAt && <p>{t('expiresAt')} · {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(secret.expiresAt))}</p>}
    </Dialog>}
  </section>;
}
