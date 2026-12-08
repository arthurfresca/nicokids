import { useState } from 'react';
import { Platform, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { localDateString } from '@minha-escolinha/api-client';
import { type Translate } from '@minha-escolinha/ui';
import { Button, ui } from './ui';

export type DateFieldProps = {
  label: string; value: string; onChange: (value: string) => void; disabled: boolean; locale: string; t: Translate;
};

export function DateField({ label, value, onChange, disabled, locale, t }: DateFieldProps) {
  const [open, setOpen] = useState(false);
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
          else setOpen(!open);
        }} />
      {value && <Button label={t('clearDate')} variant="line" disabled={disabled} onPress={() => { onChange(''); setOpen(false); }} />}
    </View>
    {open && !disabled && <View style={{ gap: 8 }}>
      <DateTimePicker accessibilityLabel={label} value={selected} mode="date" display="spinner" maximumDate={now} locale={locale}
        onChange={(event, date) => { if (event.type === 'set' && date) onChange(localDateString(date)); }} />
      <Button label={t('confirm')} variant="line" onPress={() => { if (!value) onChange(localDateString(selected)); setOpen(false); }} />
    </View>}
  </View>;
}
