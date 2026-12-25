const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

// Compile the real adapter with the project's existing compiler; no browser or server needed.
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'solus-photo-test-'));
for (const name of ['HttpMedicalCenterGateway', 'medicalCenterResponse', 'photoUrl']) {
    const source = fs.readFileSync(path.join(__dirname, '../src/infrastructure', name + '.ts'), 'utf8');
    const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });
    fs.writeFileSync(path.join(output, name + '.js'), result.outputText);
}
const { HttpMedicalCenterGateway } = require(path.join(output, 'HttpMedicalCenterGateway.js'));
const { resolvePhotoUrl } = require(path.join(output, 'photoUrl.js'));
after(() => fs.rmSync(output, { recursive: true, force: true }));

const SESSION_KEY = 'medicalcenter.http.session.v1';
const USER_ID = '41b0a16e-9dc7-43d3-bbef-089b120a5e70';
const TOKEN = 'header.' + Buffer.from(JSON.stringify({ role: 'Patient' })).toString('base64url') + '.signature';

function setup(t, handler, authenticated = true) {
    const session = authenticated ? JSON.stringify({
        userId: USER_ID, email: 'photo@example.test', accessToken: TOKEN, refreshToken: 'test-refresh',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }) : null;
    t.mock.method(globalThis, 'fetch', handler);
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
        getItem: (key) => key === SESSION_KEY ? session : null, setItem: () => {}, removeItem: () => {},
    } });
    t.after(() => {
        if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
        else delete globalThis.sessionStorage;
    });
    return new HttpMedicalCenterGateway('http://medicalcenter.test');
}

test('uploads the original file as multipart to the authenticated account endpoint', async (t) => {
    let upload;
    const gateway = setup(t, async (url, options) => {
        upload = { url, options };
        return new Response(null, { status: 204 });
    });
    const photo = new File(['png-content'], 'portrait.png', { type: 'image/png' });
    await gateway.updateAccountPhoto(photo);
    assert.equal(upload.url, 'http://medicalcenter.test/authorization/api/accounts/' + USER_ID + '/photo');
    assert.equal(upload.options.method, 'PUT');
    assert.equal(upload.options.headers.get('Authorization'), 'Bearer ' + TOKEN);
    assert.equal(upload.options.headers.has('Content-Type'), false, 'fetch must generate the multipart boundary');
    assert.ok(upload.options.body instanceof FormData);
    const file = upload.options.body.get('file');
    assert.equal(file.name, 'portrait.png');
    assert.equal(file.type, 'image/png');
    assert.equal(await file.text(), 'png-content');
});

test('refuses upload without a session and sends no request', async (t) => {
    let calls = 0;
    const gateway = setup(t, async () => { calls++; return new Response(null, { status: 204 }); }, false);
    await assert.rejects(gateway.updateAccountPhoto(new File(['x'], 'photo.png')), { status: 401 });
    assert.equal(calls, 0);
});

test('returns the server upload error instead of treating it as saved', async (t) => {
    const gateway = setup(t, async () => Response.json({ message: 'Файл слишком большой' }, { status: 413 }));
    await assert.rejects(gateway.updateAccountPhoto(new File(['x'], 'photo.png')), {
        status: 413, message: 'Файл слишком большой',
    });
});

test('reloads photoUrl from the account, without replacing it with the Profiles photo', async (t) => {
    const photoUrl = 'https://storage.example.test/photo.png?signature=server-value';
    const gateway = setup(t, async (url) => url.includes('/logout') ? new Response(null, { status: 204 }) : Response.json({
        id: url.includes('/patients/') ? 'patient-id' : USER_ID,
        firstName: 'Test', lastName: 'Patient', photoUrl: url.includes('/patients/') ? 'https://old.example.test/photo.png' : photoUrl,
    }));
    try {
        const account = await gateway.restoreSession();
        assert.equal(account.photoUrl, photoUrl);
        assert.equal(account.patientId, 'patient-id');
    } finally { await gateway.logout(); }
});

test('maps only internal storage URLs and preserves the exact signed path and query', () => {
    const signedPath = '/documents/profile-photo/a%20b.png?X-Amz-Signature=abc%2B123&X-Amz-Date=20261116T120000Z';
    assert.equal(resolvePhotoUrl('http://minio:9000' + signedPath), '/media' + signedPath);
    assert.equal(resolvePhotoUrl('https://cdn.example.test/photo.png'), 'https://cdn.example.test/photo.png');
    assert.equal(resolvePhotoUrl('/photos/profile.png'), '/photos/profile.png');
    assert.equal(resolvePhotoUrl('javascript:alert(1)'), undefined);
    assert.equal(resolvePhotoUrl('not a URL'), undefined);
});
