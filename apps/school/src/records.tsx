import { useRef, useState, type ReactNode } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { editorFields, listPage, type Collection, type Role, type Row, type RowStatus, type Values } from '@nicokids/api-client';
import { design, roleMessage } from '@nicokids/ui';
import { useAccount } from './session';
import { Button, Dialog, Form, Input, Loading, Notice, RecordSkeleton, errorText, ui } from './ui';

export function Records({ records, scope, wide, describe, actions, onChanged, role, openCreate }: {
  records: Collection; scope: string[]; wide: boolean; describe?: (row: Row) => string;
  actions?: (row: Row) => ReactNode; onChanged?: () => void; role?: Role; openCreate?: boolean;
}) {
  const { locale, t, session } = useAccount();
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ['records', session?.user.id, ...scope, locale], queryFn: ({ signal }) => records.list(signal) });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<RowStatus>();
  const [filtering, setFiltering] = useState(false);
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Row | 'new' | undefined>(openCreate && records.create ? 'new' : undefined);
  const [remove, setRemove] = useState<Row>();
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [success, setSuccess] = useState(false);
  const [mutationError, setMutationError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const rows = (query.data ?? []).filter(row => !role || row.role === role);
  const result = listPage(rows.filter(row => !status || row.status === status), search, row => [row.title, row.subtitle, row.role && t(roleMessage(row.role)), t(row.status)]
    .filter(Boolean).join(' '), direction, page, 12, locale);
  async function save(values: Values) {
    if (editor === 'new') {
      const saved = await records.create?.(values);
      if (saved?.secret) { setCopied(false); setLink(saved.secret); }
    } else if (editor) await records.update?.(editor.id, { ...editor.values, ...values });
    setEditor(undefined);
    setSuccess(true);
    void query.refetch();
    onChanged?.();
    if (scope[1] === 'memberships') void cache.invalidateQueries({ queryKey: ['memberships'] });
  }
  async function confirm() {
    if (!remove || lock.current) return;
    lock.current = true; setBusy(true); setMutationError('');
    try {
      await records.remove?.(remove.id);
      setRemove(undefined); setSuccess(true); void query.refetch();
      onChanged?.();
      if (scope[1] === 'memberships') void cache.invalidateQueries({ queryKey: ['memberships'] });
    } catch (e) { setMutationError(errorText(e, t)); }
    finally { lock.current = false; setBusy(false); }
  }
  return <View style={{ gap: 12 }}>
    {success && <Notice text={t('success')} />}
    <View style={ui.row}>
      <Input accessibilityLabel={t('search')} placeholder={t('search')} value={search} style={{ flexGrow: 1, minWidth: 140 }}
        onChangeText={text => { setSearch(text); setPage(1); }} />
      {rows.length > 0 && <Button variant="line" label={t(status ?? 'filterStatus')} onPress={() => setFiltering(true)} />}
      <Button variant="line" label={t(direction === 'asc' ? 'ascending' : 'descending')} onPress={() => { setDirection(direction === 'asc' ? 'desc' : 'asc'); setPage(1); }} />
      <Button variant="line" label={t('refresh')} disabled={query.isFetching} onPress={() => void query.refetch()} />
      {records.create && <Button label={'+ ' + t('create')} onPress={() => { setSuccess(false); setEditor('new'); }} />}
    </View>
    {query.isPending && query.isFetching && <RecordSkeleton label={t('loading')} />}
    {!query.isPending && query.isFetching && <Loading t={t} />}
    {query.error && <><Notice text={errorText(query.error, t)} error /><Button variant="line" label={t('retry')} onPress={() => void query.refetch()} /></>}
    {query.data && <View style={wide ? ui.surface : { gap: 8 }}>
      {wide && <View style={ui.row}><Text style={[ui.label, { flex: 2 }]}>{t('name')}</Text><Text style={[ui.label, { flex: 1 }]}>{t('status')}</Text>
        <Text style={[ui.label, { flex: 2 }]}>{t('actions')}</Text></View>}
      {result.items.map(row => <View key={row.id} style={wide
        ? [ui.row, { paddingVertical: 7, borderTopWidth: 1, borderTopColor: design.color.line }] : ui.surface}>
        <View style={wide ? { flex: 2 } : undefined}>
          <Text style={ui.label}>{row.title}</Text>
          <Text style={ui.muted}>{describe ? describe(row) : [row.subtitle, row.role && t(roleMessage(row.role)), row.date &&
            new Intl.DateTimeFormat(locale, row.date.length === 10 ? { timeZone: 'UTC' } : undefined).format(new Date(row.date))]
            .filter(Boolean).join(' · ')}</Text>
        </View>
        <View style={wide ? { flex: 1 } : undefined}><Text style={[ui.label, { color: design.color.primary }]}>{t(row.status)}</Text></View>
        <View style={[ui.row, wide && { flex: 2 }]}>
          {actions?.(row)}
          {records.update && <Button variant="line" label={t('edit')} onPress={() => { setSuccess(false); setEditor(row); }} />}
          {records.remove && !['inactive', 'revoked', 'expired', 'accepted'].includes(row.status) &&
            <Button variant="line" label={t(records.deleteLabel)} onPress={() => { setMutationError(''); setSuccess(false); setRemove(row); }} />}
        </View>
      </View>)}
      {!result.total && <Notice text={t(rows.length ? 'emptySearch' : 'empty')} />}
      <View style={ui.row}>
        <Text style={[ui.muted, { flexGrow: 1 }]}>{new Intl.NumberFormat(locale).format(result.total)} {t('results')}</Text>
        <Button variant="line" label={t('previous')} disabled={result.page <= 1} onPress={() => setPage(result.page - 1)} />
        <Text style={ui.muted}>{result.page} / {result.pages}</Text>
        <Button variant="line" label={t('next')} disabled={result.page >= result.pages} onPress={() => setPage(result.page + 1)} />
      </View>
    </View>}
    {editor && <Dialog title={t(editor === 'new' ? 'create' : 'edit')} t={t} close={() => setEditor(undefined)}>
      <Form fields={editorFields(records, editor === 'new' ? undefined : editor)} initial={editor === 'new' ? undefined : editor.values}
        t={t} locale={locale} submit={save} />
    </Dialog>}
    {remove && <Dialog title={t('confirmTitle')} t={t} close={() => { if (!lock.current) setRemove(undefined); }}>
      <View style={{ gap: 12 }}><Text style={ui.text}>{t('confirmBody')}</Text>
        {mutationError && <Notice text={mutationError} error />}
        <Button variant="danger" label={t(busy ? 'loading' : records.deleteLabel)} disabled={busy} onPress={() => void confirm()} />
      </View>
    </Dialog>}
    {filtering && <Dialog title={t('filterStatus')} t={t} close={() => setFiltering(false)}>
      <View style={{ gap: 8 }}>{[undefined, ...new Set(rows.map(row => row.status))].map(item => <Button key={item ?? 'all'}
        label={t(item ?? 'all')} variant={item === status ? 'primary' : 'line'} selected={item === status}
        onPress={() => { setStatus(item); setPage(1); setFiltering(false); }} />)}</View>
    </Dialog>}
    {link && <Dialog title={t('inviteLink')} t={t} close={() => setLink('')}>
      <View style={{ gap: 12 }}><Text style={ui.muted}>{t('sharePrivate')}</Text>
        <Text selectable accessibilityLabel={t('inviteLink')} style={ui.text}>{link}</Text>
        {Platform.OS !== 'web' ? <Button label={t('share')} variant="line" onPress={() => {
          void Share.share({ message: link }).catch(() => undefined);
        }} /> : typeof navigator !== 'undefined' && navigator.clipboard ?
          <Button label={t(copied ? 'copied' : 'copy')} variant="line" onPress={() => {
            void navigator.clipboard.writeText(link).then(() => setCopied(true)).catch(() => undefined);
          }} /> : null}
      </View>
    </Dialog>}
  </View>;
}
