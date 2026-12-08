import { localDateString } from '@minha-escolinha/api-client';
import { design } from '@minha-escolinha/ui';
import type { DateFieldProps } from './date-field';

export function DateField({ label, value, onChange, disabled, locale }: DateFieldProps) {
  return <input type="date" aria-label={label} lang={locale} value={value} disabled={disabled}
    max={localDateString(new Date())} onChange={event => onChange(event.currentTarget.value)}
    style={{ minHeight: design.size.control, border: '1px solid ' + design.color.line, color: design.color.ink,
      padding: '0 12px', borderRadius: design.radius.field, background: design.color.surface, boxSizing: 'border-box', fontSize: 16 }} />;
}
