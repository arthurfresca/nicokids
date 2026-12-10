import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { ApiError, fieldOptions, initialValues, validate, type Field, type Values } from '@minha-escolinha/api-client';
import { initials, type MessageKey, type Translate, roleMessage } from '@minha-escolinha/ui';

export function errorText(error: unknown, t: Translate) {
  return error instanceof ApiError ? (error.status >= 500 ? t('serverError') : error.detail || t('forbidden')) : t('network');
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={'notice' + (error ? ' error' : '')} role={error ? 'alert' : 'status'}>{children}</div>;
}
export function Avatar({ name, locale }: { name: string; locale: string }) {
  return <span className="avatar" aria-hidden="true">{initials(name, locale)}</span>;
}
export function TableSkeleton({ label }: { label: string }) {
  return <div className="table-frame skeleton" role="status" aria-label={label}>
    {[0, 1, 2].map(row => <div aria-hidden="true" key={row}><span /><span /><span /></div>)}
  </div>;
}
export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => { el.current?.showModal(); }, []);
  return <dialog ref={el} aria-label={title} onCancel={e => { e.preventDefault(); close(); }}>
    <div className="dialog-title"><h2>{title}</h2><button className="secondary" onClick={close} aria-label="×">×</button></div>
    {children}
  </dialog>;
}
export function Form({ fields, initial, t, submit, label = 'save', remote, passwordToggle = false }: {
  fields: Field[]; initial?: Values; t: Translate; submit: (values: Values) => Promise<void>;
  label?: MessageKey; remote?: string; passwordToggle?: boolean;
}) {
  const [values, setValues] = useState(() => initialValues(fields, initial));
  const [issue, setIssue] = useState<Record<string, MessageKey>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const locked = useRef(false);
  const schoolForm = fields.some(field => field.name === 'cityCode');
  return <form className={schoolForm ? 'school-form' : undefined} noValidate onSubmit={async e => {
    e.preventDefault();
    if (locked.current) return;
    const errors = validate(fields, values);
    setIssue(errors);
    setError('');
    if (Object.keys(errors).length) { document.getElementById('field-' + Object.keys(errors)[0])?.focus(); return; }
    locked.current = true; setBusy(true);
    try { await submit(values); } catch (failure) { setError(errorText(failure, t)); }
    finally { locked.current = false; setBusy(false); }
  }}>
    <fieldset disabled={busy}>
      {fields.map(field => {
        const id = 'field-' + field.name;
        const props = { id, value: values[field.name] ?? '', required: field.required,
          'aria-invalid': !!issue[field.name], 'aria-describedby': issue[field.name] ? id + '-error' : undefined,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setValues(old => ({ ...old, ...(field.clearOnChange && old[field.name] !== e.target.value
              ? { [field.clearOnChange]: '' } : {}), [field.name]: e.target.value })) };
        return <div className="field" key={field.name}>
          <label htmlFor={id}>{t(field.name as MessageKey)}{field.required ? ' *' : ''}</label>
          {field.kind === 'select' ? <select {...props}>
            {!props.value && <option value="">{t(field.name === 'stateCode' ? 'selectState' : field.name === 'cityCode'
              ? (values.stateCode ? 'selectCity' : 'selectStateFirst') : 'select')}</option>}
            {fieldOptions(field, values).map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
          </select> : field.kind === 'role' || field.kind === 'flag' ? <select {...props}>
            {field.kind === 'role' ? field.choices?.map(role => <option key={role} value={role}>{t(roleMessage(role))}</option>) :
              <><option value="true">{t('active')}</option><option value="false">{t('inactive')}</option></>}
          </select> : passwordToggle && field.kind === 'password' ? <div className="password-control">
            <input {...props} type={visible[field.name] ? 'text' : 'password'} maxLength={field.max}
              placeholder={t(field.name === 'newPassword' ? 'newPasswordPlaceholder' : 'loginPasswordPlaceholder')}
              autoComplete={field.name === 'newPassword' ? 'new-password' : 'current-password'} />
            <button type="button" aria-label={t(visible[field.name] ? 'hidePassword' : 'showPassword')}
              aria-controls={id} onClick={() => setVisible(old => ({ ...old, [field.name]: !old[field.name] }))}>
              {visible[field.name] ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
            </button>
          </div> : <input {...props} type={field.kind === 'int' ? 'number' : field.kind} maxLength={field.kind === 'int' ? undefined : field.max}
            placeholder={passwordToggle && field.kind === 'email' ? t('loginEmailPlaceholder') : undefined} />}
          {issue[field.name] && <small id={id + '-error'} className="validation">{t(issue[field.name])}</small>}
        </div>;
      })}
      {(error || remote) && <Notice error>{error || remote}</Notice>}
      <button type="submit">{t(busy ? 'loading' : label)}</button>
    </fieldset>
  </form>;
}
