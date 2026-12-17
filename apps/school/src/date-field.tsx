import { useState } from 'react';
import { Platform, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { localDateString } from '@nicokids/api-client';
import { type Translate } from '@nicokids/ui';
import { Button, ui, useFieldDialog } from './ui';

export type DateFieldProps = {
  label: string; value: string; onChange: (value: string) => void; disabled: boolean; locale: string; t: Translate;
};

export function DateField({ label, value, onChange, disabled, locale, t }: DateFieldProps) {
  const { open, dialog } = useFieldDialog(t);
  const now = new Date();
  const selected = value ? new Date(value + 'T12:00:00') : now;
  return <View style={{ gap: 8 }}>
    <View style={ui.row}>
      <Button variant="line" disabled={disabled} label={value ? new Intl.DateTimeFormat(locale).format(selected) : t('chooseDate')}
        onPress={() => {
          if (Platform.OS === 'android') DateTimePickerAndroid.open({
            value: selected, mode: 'date', maximumDate: now,
            onChange: (event, date) => { if (event.type === 'set' && date) onChange(localDateString(date)); },
          });
          else open(label, close => <BirthDatePicker label={label} selected={selected} maximumDate={now}
            locale={locale} t={t} save={date => { onChange(localDateString(date)); close(); }} />);
        }} />
      {value && <Button label={t('clearDate')} variant="line" disabled={disabled} onPress={() => onChange('')} />}
    </View>
    {dialog}
  </View>;
}

function BirthDatePicker({ label, selected, maximumDate, locale, t, save }: {
  label: string; selected: Date; maximumDate: Date; locale: string; t: Translate; save: (date: Date) => void;
}) {
  const [draft, setDraft] = useState(() => selected > maximumDate ? maximumDate : selected);
  return <View style={{ gap: 12 }}>
    <DateTimePicker accessibilityLabel={label} value={draft} mode="date" display="spinner" maximumDate={maximumDate}
      locale={locale} themeVariant="light" style={{ height: 216 }}
      onValueChange={(_, date) => setDraft(date)} />
    <Button label={t('confirm')} onPress={() => save(draft)} />
  </View>;
}
