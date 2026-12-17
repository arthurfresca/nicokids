const { test } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { coreClient, listPage, passwordChangeType, schoolRouteAccess } = require(join(process.env.FRONTEND_TEST_MODULES, 'core.js'));
const { ageInYears, initialValues, validate, registrationFields, schoolFields, schoolProfile, schoolCollection, editorFields } = require(join(process.env.FRONTEND_TEST_MODULES, 'management.js'));

const reply = (data, status = 200) => new Response(status === 204 ? null : JSON.stringify(data), { status });
const member = (schoolId, role, schoolActive = false) => ({ schoolId, role, schoolName: schoolId, schoolActive });

test('direct school navigation requires management access for the requested school', () => {
  assert.equal(schoolRouteAccess('a', [member('a', 'TEACHER')]), 'placeholder');
  assert.equal(schoolRouteAccess('a', [member('a', 'GUARDIAN')]), 'placeholder');
  assert.equal(schoolRouteAccess('a', [member('a', 'SCHOOL_ADMIN'), member('a', 'GUARDIAN')], 'GUARDIAN'), 'placeholder');
  assert.equal(schoolRouteAccess('b', [member('a', 'SCHOOL_ADMIN'), member('b', 'TEACHER')]), 'denied');
  assert.equal(schoolRouteAccess('a', [member('a', 'SCHOOL_ADMIN')]), 'allowed');
  assert.equal(schoolRouteAccess('a', []), 'denied');
});

test('login returns the Core session and temporary-password failures keep their stable problem type', async () => {
  const calls = [];
  const api = coreClient({ locale: 'en', fetch: async (url, request) => {
    calls.push([url, request]);
    return calls.length === 1 ? reply({ type: passwordChangeType, detail: 'Change password' }, 403)
      : reply({ token: 'test-token', user: { id: 'u', displayName: 'Test', platformAdmin: false } });
  } });
  await assert.rejects(api.login('test@example.org', 'temporary'), { status: 403, type: passwordChangeType });
  const session = await api.replacePassword('test@example.org', 'temporary', 'new-strong-password');
  assert.equal(session.token, 'test-token');
  assert.equal(calls[1][0], '/api/school-core/v1/session/temporary-password');
  assert.equal(calls[1][1].headers['Accept-Language'], 'en');
  assert.deepEqual(JSON.parse(calls[1][1].body), {
    email: 'test@example.org', temporaryPassword: 'temporary', newPassword: 'new-strong-password',
  });
});

test('authenticated 401 expires the session while validation failures preserve localized details', async () => {
  let status = 400;
  let expired = 0;
  const api = coreClient({ locale: 'pt-BR', token: 'bearer', onExpired: () => expired++,
    fetch: async (url, request) => {
      assert.equal(request.headers.Authorization, 'Bearer bearer');
      return reply({ detail: 'Detalhe do Core' }, status);
    } });
  await assert.rejects(api.roles(), { status: 400, detail: 'Detalhe do Core' });
  assert.equal(expired, 0);
  status = 401;
  await assert.rejects(api.roles(), { status: 401 });
  assert.equal(expired, 1);
});

test('school managers manage students and classrooms only through tenant-scoped endpoints', async () => {
  const calls = [];
  const api = coreClient({ locale: 'en', token: 'bearer', fetch: async (url, request) => {
    calls.push([url, request.method, request.body && JSON.parse(request.body)]);
    return reply({ id: 'row' }, request.method === 'DELETE' ? 204 : 200);
  } });
  const students = schoolCollection(api, 'school-a', 'students', false);
  await students.create({ name: '  Student  ', birthDate: '', active: 'true' });
  await students.remove('row');
  const classrooms = schoolCollection(api, 'school-a', 'classrooms', false);
  await classrooms.update('room', { name: 'First', schoolYear: '2026', capacity: '20', active: 'true' });
  assert.deepEqual(calls, [
    ['/api/school-core/v1/schools/school-a/students', 'POST', { name: 'Student', birthDate: null, active: true }],
    ['/api/school-core/v1/schools/school-a/students/row', 'DELETE', undefined],
    ['/api/school-core/v1/schools/school-a/classrooms/room', 'PUT', { name: 'First', schoolYear: 2026, capacity: 20, active: true }],
  ]);
  assert.equal(schoolCollection(api, 'school-a', 'memberships', false).create, undefined);
  assert.equal(typeof schoolCollection(api, 'school-a', 'memberships', true).create, 'function');
});

test('issuing and accepting an invitation use distinct Core contracts', async () => {
  const calls = [];
  const api = coreClient({ locale: 'en', fetch: async (url, request) => {
    calls.push([url, JSON.parse(request.body)]);
    return reply({ token: 'test', link: 'https://school.example/invite#token=test' });
  } });
  const invitations = schoolCollection(api, 'school-a', 'invitations', false);
  assert.deepEqual(await invitations.create({ email: ' user@example.org ', role: 'GUARDIAN' }),
    { secret: 'https://school.example/invite#token=test' });
  await api.acceptInvitation('test', { displayName: 'User', password: 'long-test-password' });
  assert.deepEqual(calls, [
    ['/api/school-core/v1/schools/school-a/invitations', { email: 'user@example.org', role: 'GUARDIAN' }],
    ['/api/school-core/v1/invitations/accept', { token: 'test', account: { displayName: 'User', password: 'long-test-password' } }],
  ]);
});

test('forms enforce required values, UTF-8 password length and real calendar dates', () => {
  const values = initialValues(registrationFields);
  assert.equal(validate(registrationFields, values).displayName, 'required');
  assert.equal(validate(registrationFields, { ...values, password: 'a'.repeat(9) }).password, 'validPassword');
  assert.equal(validate(registrationFields, { ...values, password: 'a'.repeat(10) }).password, undefined);
  assert.equal(validate(registrationFields, { displayName: 'Test', email: 'bad', password: 'é'.repeat(37) }).password, 'validPassword');
  assert.equal(validate([{ kind: 'date', name: 'birthDate' }], { birthDate: '2023-02-29' }).birthDate, 'validDate');
  const school = schoolProfile({ ...initialValues(schoolFields), name: ' School ', slug: ' school ' });
  assert.equal(school.name, 'School');
  assert.equal(school.email, null);
  assert.equal('active' in school, false);
});

test('school records can be searched accents-insensitively and paginated after filtering', () => {
  const names = ['João', 'José', 'José Carlos', 'Julia'];
  const result = listPage(names, 'jose', name => name, 'asc', 9, 1, 'pt-BR');
  assert.deepEqual(result, { items: ['José Carlos'], total: 2, page: 2, pages: 2 });
});

test('deactivation is only offered through the separate confirmed action on active records', () => {
  const students = schoolCollection(coreClient({ locale: 'en' }), 'school-a', 'students', false);
  const row = { id: 'row', title: 'Student', subtitle: '', status: 'active', values: { active: 'true' } };
  assert.equal(editorFields(students, row).some(field => field.name === 'active'), false);
  assert.equal(editorFields(students, { ...row, status: 'inactive' }).some(field => field.name === 'active'), true);
});

test('age advances on the birthday rather than at the start of the year', () => {
  assert.equal(ageInYears('2020-06-15', new Date(2026, 5, 14)), 5);
  assert.equal(ageInYears('2020-06-15', new Date(2026, 5, 15)), 6);
});
