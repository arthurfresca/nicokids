const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { createServer } = require('node:http');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { extname, resolve, sep } = require('node:path');
const { chromium } = require('playwright');

const schoolId = '10000000-0000-0000-0000-000000000001';
const classroomId = '10000000-0000-0000-0000-000000000002';
const data = { id: schoolId, name: 'Maple School', slug: 'maple', status: 'PENDING', active: false, locale: 'pt-BR',
  timezone: 'America/Sao_Paulo', email: null, phone: null, cnpj: null };
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
let browser;
const servers = [];

async function serve(app) {
  const root = resolve('apps', app, 'dist');
  assert.ok(existsSync(resolve(root, 'index.html')), 'Build ' + app + ' before running browser tests');
  const server = createServer((req, res) => {
    const wanted = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (wanted !== root && !wanted.startsWith(root + sep)) { res.writeHead(404).end(); return; }
    const path = existsSync(wanted) && statSync(wanted).isFile() ? wanted : resolve(root, 'index.html');
    res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return 'http://127.0.0.1:' + server.address().port;
}

let adminOrigin;
let schoolOrigin;
before(async () => {
  [adminOrigin, schoolOrigin] = await Promise.all([serve('platform-admin'), serve('school')]);
  browser = await chromium.launch({ args: ['--no-sandbox'] });
});
after(async () => {
  await browser?.close();
  await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
});

async function fixture(page, role, platformAdmin = false) {
  const calls = [];
  const students = [];
  await page.route('**/api/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace('/api/school-core/v1', '');
    const method = req.method();
    calls.push({ path, method, body: req.postDataJSON(), token: req.headers()['authorization'] });
    const json = value => route.fulfill({ json: value });
    if (path === '/session' && method === 'POST') return json({
      token: 'test-bearer', user: { id: 'test-user', displayName: 'Test Account', platformAdmin },
    });
    if (path === '/session' && method === 'DELETE') return route.fulfill({ status: 204 });
    if (path === '/session/memberships') return json([{ schoolId, schoolName: data.name, role, schoolActive: false }]);
    if (path === '/invitations/accept' && method === 'POST') return json({ id: 'membership', schoolId, role,
      email: 'test@example.org', displayName: req.postDataJSON().account?.displayName, revokedAt: null });
    if (path === '/social/providers') return json([]);
    if (path === '/locations/BR/states') return json([{ code: 'AM', name: 'Amazonas',
      cities: [
        { code: 1304062, name: 'Tabatinga', timezone: 'America/Eirunepe' },
        ...['Anamã', 'Anori', 'Apuí', 'Autazes', 'Borba', 'Coari'].map((name, index) =>
          ({ code: 1300000 + index, name, timezone: 'America/Manaus' })),
      ] }]);
    if (path === '/schools') return json([data]);
    if (path === '/users') return json([]);
    if (path.endsWith('/health')) return json({ status: 'UP' });
    if (path === '/schools/' + schoolId) return json(data);
    if (path === '/schools/' + schoolId + '/students') {
      if (method === 'POST') { const student = { id: 'student-' + (students.length + 1), schoolId, ...req.postDataJSON() }; students.push(student); return json(student); }
      return json(students);
    }
    if (path.startsWith('/schools/' + schoolId + '/students/') && path.endsWith('/classroom') && method === 'PUT') {
      const student = students.find(item => item.id === path.split('/').at(-2));
      Object.assign(student, req.postDataJSON());
      return json(student);
    }
    if (path === '/schools/' + schoolId + '/classrooms') return json([
      { id: classroomId, schoolId, name: 'Blue Room', active: true, schoolYear: 2026, capacity: null },
    ]);
    if (['classrooms', 'memberships', 'invitations'].some(section => path === '/schools/' + schoolId + '/' + section)) return json([]);
    return route.fulfill({ status: 404, json: { detail: 'Unknown fixture request' } });
  });
  return calls;
}
async function signIn(page) {
  await page.getByLabel('Email', { exact: false }).first().fill('test@example.org');
  await page.getByLabel('Password', { exact: false }).first().fill('example-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
async function browserPage(width, run) {
  const page = await browser.newPage({ viewport: { width, height: 850 } });
  try { await run(page); } finally { await page.close(); }
}
test('a sole school administrator opens the dashboard and registration has a dedicated URL', async () => {
  for (const width of [390, 1280]) await browserPage(width, async page => {
    await fixture(page, 'SCHOOL_ADMIN');
    await page.goto(schoolOrigin);
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await signIn(page);
    await page.getByRole('heading', { name: 'Hello, Test Account!' }).waitFor();
    await page.getByText('Welcome to the Maple School dashboard.', { exact: true }).waitFor();
    if (width >= 900) {
      const metrics = await page.getByRole('button', { name: /^Students, / }).boundingBox();
      const attendance = await page.getByRole('button', { name: /^Attendance today, / }).boundingBox();
      assert.ok(metrics && attendance && attendance.x + attendance.width - metrics.x > 800);
    }
    assert.equal(await page.getByRole('button', { name: 'Register school', exact: true }).count(), 0);
    await page.goto(schoolOrigin + '/cadastrar-escola');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.getByText('I already have an account', { exact: true }).click();
    await signIn(page);
    await page.getByRole('heading', { name: 'Location', exact: true }).waitFor();
    assert.equal(await page.getByText('Country', { exact: true }).count(), 0);
    const state = page.getByRole('button', { name: 'Select a state ▾', exact: true });
    const city = page.getByRole('button', { name: 'Select the state first ▾', exact: true });
    const [stateBox, cityBox] = await Promise.all([state.boundingBox(), city.boundingBox()]);
    assert.ok(stateBox && cityBox);
    if (width >= 900) {
      assert.ok(cityBox.x > stateBox.x && Math.abs(cityBox.y - stateBox.y) < 2);
    } else {
      assert.ok(cityBox.y > stateBox.y);
    }
    await state.click();
    await page.getByRole('button', { name: 'Amazonas', exact: true }).click();
    await page.getByRole('button', { name: 'Select a city ▾', exact: true }).click();
    const search = page.getByRole('textbox', { name: 'Search', exact: true });
    await search.fill('anama');
    await page.getByRole('button', { name: 'Anamã', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Tabatinga', exact: true }).count(), 0);
    await search.fill('tabatinga');
    await page.getByRole('button', { name: 'Tabatinga', exact: true }).click();
    await page.getByRole('button', { name: 'Tabatinga ▾', exact: true }).waitFor();
  });
});
test('both sign-in screens hide the password initially and toggle visibility without submitting', async () => {
  for (const [origin, language] of [[adminOrigin, 'English'], [schoolOrigin, 'EN']]) {
    await browserPage(390, async page => {
      const calls = await fixture(page, 'SCHOOL_ADMIN');
      await page.goto(origin);
      await page.getByRole('button', { name: language, exact: true }).click();
      const password = page.locator('input[type=password]');
      await page.getByPlaceholder('Enter your email').waitFor();
      await page.getByPlaceholder('Enter your password').waitFor();
      await password.fill('example-password');
      const toggle = page.getByRole('button', { name: 'Show password', exact: true });
      const [fieldBox, toggleBox] = await Promise.all([password.boundingBox(), toggle.boundingBox()]);
      assert.ok(fieldBox && toggleBox && toggleBox.x >= fieldBox.x && toggleBox.x + toggleBox.width <= fieldBox.x + fieldBox.width);
      await toggle.click();
      assert.equal(await page.getByLabel(/Password/).first().getAttribute('type'), 'text');
      await page.getByRole('button', { name: 'Hide password', exact: true }).click();
      assert.equal(await password.inputValue(), 'example-password');
      assert.equal(calls.some(call => call.path === '/session' && call.method === 'POST'), false);
    });
  }
});
test('the school management home renders the reference artwork and working category tiles', async () => {
  await browserPage(390, async page => {
    await fixture(page, 'SCHOOL_ADMIN');
    await page.goto(schoolOrigin + '/schools/' + schoolId + '/home');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await signIn(page);
    await page.getByRole('heading', { name: 'Hello, Test Account!' }).waitFor();
    const artwork = page.locator('img[src*="dashboard-logo"]');
    await artwork.waitFor();
    await artwork.evaluate(image => image.decode());
    await page.getByRole('button', { name: 'Menus', exact: true }).click();
    await page.getByText('Illustrative preview. This feature is still in development.').waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Teachers', exact: true }).click();
    await page.getByRole('heading', { name: 'Teachers' }).waitFor();
    await artwork.waitFor();
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Invitations', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await page.getByRole('button', { name: 'Register student', exact: true }).click();
    await page.getByRole('heading', { name: 'Add', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('heading', { name: 'Students' }).waitFor();
  });
});
test('platform admin sign-in and school list work on desktop and narrow web', async () => {
  for (const width of [1280, 390]) await browserPage(width, async page => {
    const calls = await fixture(page, 'SCHOOL_ADMIN', true);
    await page.goto(adminOrigin + '/#/schools');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await signIn(page);
    await page.getByText(data.name, { exact: true }).waitFor();
    assert.ok(calls.find(call => call.path === '/schools' && call.token === 'Bearer test-bearer'));
    await page.getByRole('link', { name: 'Open', exact: true }).click();
    await page.getByRole('heading', { name: data.name }).waitFor();
  });
});
test('platform navigation stays protected when the login account is not platform admin', async () => {
  await browserPage(1280, async page => {
    const calls = await fixture(page, 'SCHOOL_ADMIN');
    await page.goto(adminOrigin + '/#/users');
    await page.getByRole('button', { name: 'English', exact: true }).click();
    await signIn(page);
    await page.getByRole('alert').waitFor();
    assert.equal(calls.some(call => call.path === '/users'), false);
    assert.ok(calls.some(call => call.path === '/session' && call.method === 'DELETE'));
  });
});
test('teacher and guardian deep links never start school management requests', async () => {
  for (const role of ['TEACHER', 'GUARDIAN']) await browserPage(390, async page => {
    const calls = await fixture(page, role);
    await page.goto(schoolOrigin + '/schools/' + schoolId + '/students');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await signIn(page);
    await page.getByRole('heading', { name: 'Coming soon' }).waitFor();
    await page.getByText('This feature is not available yet. We are working on bringing this experience to you soon.').waitFor();
    await page.getByRole('button', { name: 'Sign out' }).waitFor();
    assert.equal(calls.some(call => call.path.startsWith('/schools')), false);
  });
});
test('a school administrator cannot access another school through a deep link', async () => {
  await browserPage(1280, async page => {
    const calls = await fixture(page, 'SCHOOL_ADMIN');
    await page.goto(schoolOrigin + '/schools/20000000-0000-0000-0000-000000000002/students');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await signIn(page);
    await page.getByRole('alert').waitFor();
    assert.equal(calls.some(call => call.path.startsWith('/schools')), false);
  });
});
test('an invited guardian can create a local account and sign in without accepting twice', async () => {
  await browserPage(390, async page => {
    const calls = await fixture(page, 'GUARDIAN');
    await page.goto(schoolOrigin + '/invite#token=test-invitation');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await page.getByLabel(/Full name|Display name/).fill('Invited Guardian');
    await page.getByLabel('Password', { exact: false }).first().fill('example-password');
    await page.getByRole('button', { name: 'Accept', exact: true }).click();
    await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor();
    assert.equal(await page.getByLabel('Email', { exact: false }).first().inputValue(), 'test@example.org');
    await signIn(page);
    await page.getByRole('heading', { name: 'Coming soon' }).waitFor();
    assert.equal(calls.filter(call => call.path === '/invitations/accept').length, 1);
  });
});
test('school admin creates a student in an inactive school on desktop and compact web', async () => {
  for (const width of [1280, 390]) await browserPage(width, async page => {
    const calls = await fixture(page, 'SCHOOL_ADMIN');
    await page.goto(schoolOrigin + '/schools/' + schoolId + '/students');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await signIn(page);
    await page.getByRole('heading', { name: 'Students' }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.getByRole('button', { name: '+ Add', exact: true }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    assert.equal(calls.some(call => call.path.endsWith('/students') && call.method === 'POST'), false);
    await page.getByLabel('Name', { exact: true }).fill('Student Example');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Student Example', { exact: true }).waitFor();
    const callsToCreate = calls.filter(call => call.path.endsWith('/students') && call.method === 'POST');
    assert.equal(callsToCreate.length, 1);
    assert.deepEqual(callsToCreate[0].body, { name: 'Student Example', birthDate: null, active: true });
  });
});

test('a manager selects a birth date, assigns an existing student and creates another from a classroom', async () => {
  await browserPage(390, async page => {
    const calls = await fixture(page, 'SCHOOL_ADMIN');
    await page.goto(schoolOrigin + '/schools/' + schoolId + '/students');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await signIn(page);
    await page.getByRole('button', { name: '+ Add', exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill('Student One');
    await page.locator('input[type=date]').fill('2020-01-01');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText(/years old · No classroom/).waitFor();
    await page.getByRole('button', { name: 'Classrooms', exact: true }).click();
    await page.getByRole('button', { name: 'View students', exact: true }).click();
    await page.getByRole('button', { name: 'Add existing student', exact: true }).click();
    await page.getByRole('button', { name: 'Select ▾', exact: true }).click();
    await page.getByRole('button', { name: 'Student One · No classroom', exact: true }).click();
    await page.getByRole('button', { name: 'Assign classroom', exact: true }).click();
    await page.getByText('Student One', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create new student', exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill('Student Two');
    await page.getByRole('button', { name: 'Create new student', exact: true }).click();
    await page.getByText('Student Two', { exact: true }).waitFor();
    assert.ok(calls.some(call => call.path.endsWith('/classroom') && call.body.classroomId === classroomId));
    assert.ok(calls.some(call => call.method === 'POST' && call.body?.name === 'Student Two' && call.body.classroomId === classroomId));
  });
});
