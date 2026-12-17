import { useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ageInYears, schoolCollection, type Field, type Row } from '@nicokids/api-client';
import { Button, Dialog, Form, Loading, Notice, errorText, ui } from './ui';
import { Records } from './records';
import { useAccount } from './session';

export function StudentClassrooms({ schoolId, section, wide, openCreate }: {
  schoolId: string; section: 'students' | 'classrooms'; wide: boolean; openCreate?: boolean;
}) {
  const { api, t, locale, session } = useAccount();
  const cache = useQueryClient();
  const [assignment, setAssignment] = useState<Row>();
  const [roster, setRoster] = useState<Row>();
  const [mode, setMode] = useState<'list' | 'existing' | 'new'>('list');
  const [saved, setSaved] = useState(false);
  const students = schoolCollection(api, schoolId, 'students', false);
  const records = section === 'students' ? students : schoolCollection(api, schoolId, 'classrooms', false);
  const classroomsKey = ['classroom-options', session?.user.id, schoolId, locale];
  const studentKey = ['records', session?.user.id, schoolId, 'students'];
  const classrooms = useQuery({ queryKey: classroomsKey, queryFn: ({ signal }) => api.classrooms(schoolId).list(signal) });
  const rosterStudents = useQuery({ queryKey: [...studentKey, locale], queryFn: ({ signal }) => students.list(signal), enabled: !!roster });
  const options = [{ value: '', label: t('noClassroom') }, ...(classrooms.data ?? [])
    .filter(room => room.active).map(room => ({ value: room.id, label: room.name + ' · ' + room.schoolYear }))];
  const roomName = (id: string) => {
    if (!id) return t('noClassroom');
    return classrooms.data?.find(room => room.id === id)?.name ?? (classrooms.isFetching ? t('loading') : t('unavailable'));
  };
  const today = new Date();
  const age = (row: Row) => {
    if (!row.date) return t('unknownAge');
    const years = ageInYears(row.date, today);
    return new Intl.NumberFormat(locale).format(years) + ' ' + t(years === 1 ? 'yearOld' : 'yearsOld');
  };
  const roomField: Field = { name: 'classroomId', kind: 'select', options };
  const matches = (rosterStudents.data ?? []).filter(row => row.values.classroomId === roster?.id);
  const eligible = (rosterStudents.data ?? []).filter(row => row.status === 'active' && row.values.classroomId !== roster?.id);
  const closeRoster = () => { setRoster(undefined); setMode('list'); };
  async function changed() {
    setSaved(true);
    await cache.invalidateQueries({ queryKey: studentKey });
  }
  return <>
    {saved && <Notice text={t('success')} />}
    {classrooms.error && section === 'students' && <Notice text={errorText(classrooms.error, t)} error />}
    <Records scope={[schoolId, section]} wide={wide} openCreate={openCreate}
      records={section === 'students' ? { ...records, fields: editing =>
        editing ? records.fields(true) : [...records.fields(false), roomField] } : records}
      describe={section === 'students' ? row => age(row) + ' · ' + roomName(row.values.classroomId) : undefined}
      onChanged={section === 'classrooms' ? () => { void cache.invalidateQueries({ queryKey: classroomsKey }); } : undefined}
      actions={row => section === 'students'
        ? <Button label={t(row.values.classroomId ? 'changeClassroom' : 'assignClassroom')} variant="line"
            onPress={() => { setAssignment(row); setSaved(false); }} />
        : <Button label={t('roster')} variant="line" onPress={() => { setRoster(row); setMode('list'); setSaved(false); }} />} />
    {assignment && <Dialog title={assignment.title} t={t} close={() => setAssignment(undefined)}>
      <View style={{ gap: 10 }}>
        <Text style={ui.muted}>{roomName(assignment.values.classroomId)}</Text>
        {classrooms.isFetching && <Loading t={t} />}
        {classrooms.error && <>
          <Notice text={errorText(classrooms.error, t)} error />
          <Button label={t('retry')} variant="line" onPress={() => void classrooms.refetch()} />
        </>}
        {!classrooms.error && !classrooms.isPending && options.length < 2 && <Notice text={t('noActiveClassrooms')} />}
        {!classrooms.error && !classrooms.isPending && (options.length > 1 || !!assignment.values.classroomId) &&
          <Form fields={[roomField]} initial={{ classroomId: options.some(option => option.value === assignment.values.classroomId)
            ? assignment.values.classroomId : '' }} t={t} submit={async values => {
              await api.students(schoolId).changeClassroom(assignment.id, values.classroomId || null);
              setAssignment(undefined); await changed();
            }} />}
      </View>
    </Dialog>}
    {roster && <Dialog title={roster.title} t={t} close={closeRoster}>
      <View style={{ gap: 12 }}>
        {mode === 'list' && <>
          {rosterStudents.isFetching && <Loading t={t} />}
          {rosterStudents.error && <>
            <Notice text={errorText(rosterStudents.error, t)} error />
            <Button label={t('retry')} variant="line" onPress={() => void rosterStudents.refetch()} />
          </>}
          {rosterStudents.data && !matches.length && <Notice text={t('emptyRoster')} />}
          {matches.map(row => <View key={row.id} style={ui.surface}>
            <Text style={ui.label}>{row.title}</Text><Text style={ui.muted}>{age(row)}{row.status === 'inactive' ? ' · ' + t('inactive') : ''}</Text>
          </View>)}
          {roster.status === 'active' ? <>
            <Button label={t('addExistingStudent')} disabled={rosterStudents.isPending || !!rosterStudents.error}
              onPress={() => setMode('existing')} />
            <Button label={t('createStudent')} variant="line" onPress={() => setMode('new')} />
          </> : <Notice text={t('inactiveClassroom')} />}
        </>}
        {mode !== 'list' && <Button label={t('back')} variant="line" onPress={() => setMode('list')} />}
        {mode === 'existing' && (eligible.length ? <>
          <Text style={ui.muted}>{t('transferClassroomHint')}</Text>
          <Form fields={[{ name: 'chooseStudent', kind: 'select', required: true,
            options: eligible.map(row => ({ value: row.id, label: row.title + ' · ' + roomName(row.values.classroomId) })) }]}
            label="assignClassroom" t={t} submit={async values => {
              await api.students(schoolId).changeClassroom(values.chooseStudent, roster.id);
              await changed(); setMode('list');
            }} />
        </> : <Notice text={t('noEligibleStudents')} />)}
        {mode === 'new' && <Form fields={students.fields(false)} t={t} locale={locale} label="createStudent"
          submit={async values => {
            await students.create?.({ ...values, classroomId: roster.id });
            await changed(); setMode('list');
          }} />}
      </View>
    </Dialog>}
  </>;
}
