const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-jwt-secret-for-summitsphere-suite';
process.env.NODE_ENV = 'test';
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.BREVO_API_KEY;

const { createApp } = require('../app');
const User = require('../models/User');
const Trek = require('../models/Trek');

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

describe('SummitSphere Backend API', () => {
  let mongod;
  let server;
  let baseUrl;

  let userToken;
  let userId;
  let otherToken;
  let adminToken;
  let adminId;
  let createdTrekId;
  let createdReviewId;

  const jsonReq = async (path, { method = 'GET', token, body } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, headers: res.headers, data };
  };

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Trek.syncIndexes();

    const app = createApp({ connection: mongoose.connection, enableRateLimit: false });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('exposes security headers, /health, and 404 JSON for unknown API routes', async () => {
    const health = await jsonReq('/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(health.data, { status: 'ok' });

    const missing = await jsonReq('/api/does-not-exist');
    assert.equal(missing.status, 404);
    assert.equal(missing.data.error, 'API route not found');
  });

  it('handles signup (including + and long TLDs), duplicate check, login, and profile', async () => {
    const signup = await jsonReq('/api/user/signup', {
      method: 'POST',
      body: { name: 'Aarav Trekker', email: 'aarav+himalaya@example.travel', password: 'password123' },
    });
    assert.equal(signup.status, 200);
    assert.ok(signup.data.token);
    assert.equal(signup.data.id, signup.data._id);
    assert.equal(signup.data.role, 'user');
    userToken = signup.data.token;
    userId = signup.data.id;

    const dup = await jsonReq('/api/user/signup', {
      method: 'POST',
      body: { name: 'Aarav', email: 'aarav+himalaya@example.travel', password: 'password123' },
    });
    assert.equal(dup.status, 400);

    const login = await jsonReq('/api/user/login', {
      method: 'POST',
      body: { email: 'AARAV+HIMALAYA@EXAMPLE.TRAVEL', password: 'password123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.id, userId);

    const badLogin = await jsonReq('/api/user/login', {
      method: 'POST',
      body: { email: 'aarav+himalaya@example.travel', password: 'wrong' },
    });
    assert.equal(badLogin.status, 400);

    const profile = await jsonReq('/api/user/profile', { token: userToken });
    assert.equal(profile.status, 200);
    assert.equal(profile.data.email, 'aarav+himalaya@example.travel');
    assert.equal(profile.data.password, undefined);

    // Create second regular user and an admin user
    const other = await jsonReq('/api/user/signup', {
      method: 'POST',
      body: { name: 'Other Hiker', email: 'other@example.com', password: 'password123' },
    });
    otherToken = other.data.token;

    const adminSignup = await jsonReq('/api/user/signup', {
      method: 'POST',
      body: { name: 'Admin Commander', email: 'admin@example.com', password: 'password123' },
    });
    adminId = adminSignup.data.id;
    await User.findByIdAndUpdate(adminId, { role: 'admin' });
    const adminLogin = await jsonReq('/api/user/login', {
      method: 'POST',
      body: { email: 'admin@example.com', password: 'password123' },
    });
    assert.equal(adminLogin.data.role, 'admin');
    adminToken = adminLogin.data.token;
  });

  it('updates profile name without photo, updates avatar with PNG, and rejects non-images', async () => {
    const nameForm = new FormData();
    nameForm.append('name', 'Aarav Updated');
    const nameRes = await fetch(`${baseUrl}/api/user/update-avatar`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${userToken}` },
      body: nameForm,
    });
    assert.equal(nameRes.status, 200);
    const nameData = await nameRes.json();
    assert.equal(nameData.name, 'Aarav Updated');

    const imgForm = new FormData();
    imgForm.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'avatar.png');
    const imgRes = await fetch(`${baseUrl}/api/user/update-avatar`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${userToken}` },
      body: imgForm,
    });
    assert.equal(imgRes.status, 200);
    const imgData = await imgRes.json();
    assert.ok(imgData.profilePicture.startsWith('data:image/png;base64,'));

    const badForm = new FormData();
    badForm.append('image', new Blob(['not an image'], { type: 'text/plain' }), 'evil.txt');
    const badRes = await fetch(`${baseUrl}/api/user/update-avatar`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${userToken}` },
      body: badForm,
    });
    assert.equal(badRes.status, 400);
  });

  it('supports forgot-password and reset-password flows safely', async () => {
    const forgot = await jsonReq('/api/user/forgot-password', {
      method: 'POST',
      body: { email: 'other@example.com' },
    });
    assert.equal(forgot.status, 200);

    // Manually set a known reset token to verify end-to-end reset
    const rawToken = crypto.randomBytes(16).toString('hex');
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
    await User.findOneAndUpdate(
      { email: 'other@example.com' },
      { resetPasswordToken: hashed, resetPasswordExpires: Date.now() + 60000 }
    );

    const shortPw = await jsonReq(`/api/user/reset-password/${rawToken}`, {
      method: 'POST',
      body: { password: '123' },
    });
    assert.equal(shortPw.status, 400);

    const reset = await jsonReq(`/api/user/reset-password/${rawToken}`, {
      method: 'POST',
      body: { password: 'newpassword123' },
    });
    assert.equal(reset.status, 200);

    const relogin = await jsonReq('/api/user/login', {
      method: 'POST',
      body: { email: 'other@example.com', password: 'newpassword123' },
    });
    assert.equal(relogin.status, 200);

    const reuse = await jsonReq(`/api/user/reset-password/${rawToken}`, {
      method: 'POST',
      body: { password: 'anotherpassword' },
    });
    assert.equal(reuse.status, 400);
  });

  it('creates a trek via multipart FormData with JSON itinerary & geometry, filters, sorts, and geo-queries', async () => {
    const form = new FormData();
    form.append('name', 'Kedarkantha (Winter)');
    form.append('state', 'Uttarakhand');
    form.append('difficulty', 'Easy');
    form.append('duration', '4');
    form.append('maxAltitude', '12500');
    form.append('description', 'Classic Himalayan winter snow summit trail through pine forests.');
    form.append(
      'itinerary',
      JSON.stringify([
        { day: 1, title: 'Sankri Base', coordinates: [78.1722, 31.0225] },
        { day: 2, title: 'Juda Ka Talab', coordinates: [78.1822, 31.0325] },
      ])
    );
    form.append('geometry', JSON.stringify({ type: 'Point', coordinates: [78.1722, 31.0225] }));
    form.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'trek.png');

    const createRes = await fetch(`${baseUrl}/api/treks`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` },
      body: form,
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    createdTrekId = created._id;
    assert.equal(created.name, 'Kedarkantha (Winter)');
    assert.equal(created.isModerated, false);
    assert.equal(created.itinerary.length, 2);
    assert.deepEqual(created.geometry.coordinates, [78.1722, 31.0225]);

    // Regex-special search should not crash
    const search = await jsonReq('/api/treks?name=(Winter)');
    assert.equal(search.status, 200);
    assert.equal(search.data.length, 0);
    assert.equal((await jsonReq('/api/treks/' + createdTrekId)).status, 404);
    assert.equal((await jsonReq('/api/treks/' + createdTrekId + '/elevation')).status, 404);
    assert.equal((await jsonReq('/api/treks/catalog')).data.length, 0);
    assert.equal((await jsonReq('/api/treks/' + createdTrekId, { token: userToken })).status, 200);
    assert.equal((await jsonReq('/api/treks?user_id=' + userId)).data.length, 0);

    // user_id filter should only return that author's treks
    const mine = await jsonReq(`/api/treks?user_id=${userId}`, { token: userToken });
    assert.equal(mine.status, 200);
    assert.equal(mine.data.length, 1);

    const others = await jsonReq(`/api/treks?user_id=${adminId}`);
    assert.equal(others.status, 200);
    assert.equal(others.data.length, 0);

    // Geospatial Near Me returns dist field
    const near = await jsonReq('/api/treks?lat=31.0225&lng=78.1722');
    assert.equal(near.status, 200);
    assert.equal(near.data.length, 0);
  });

  it('updates trek fields & hero image while preventing mass-assignment and unauthorized edits', async () => {
    const forbidden = await jsonReq(`/api/treks/${createdTrekId}`, {
      method: 'PATCH',
      token: otherToken,
      body: { name: 'Hacked' },
    });
    assert.equal(forbidden.status, 403);

    const updateForm = new FormData();
    updateForm.append('name', 'Kedarkantha Summit');
    updateForm.append('isModerated', 'true'); // Should be ignored (mass assignment protection)
    updateForm.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'new-hero.png');

    const updatedRes = await fetch(`${baseUrl}/api/treks/${createdTrekId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${userToken}` },
      body: updateForm,
    });
    assert.equal(updatedRes.status, 200);
    const updated = await updatedRes.json();
    assert.equal(updated.name, 'Kedarkantha Summit');
    assert.equal(updated.isModerated, false);
    assert.ok(updated.imageUrl.startsWith('data:image/png;base64,'));
  });

  it('enforces review creation, reporting, admin-only resolve, and moderated deletion rules', async () => {
    const queue = await jsonReq('/api/admin/treks/queue', { token: adminToken });
    assert.equal(queue.data[0]._id, createdTrekId);
    assert.equal((await jsonReq('/api/admin/treks/' + createdTrekId + '/clear', { method: 'PATCH', token: adminToken })).status, 200);
    assert.equal((await jsonReq('/api/admin/treks/queue', { token: adminToken })).data.length, 0);
    const near = await jsonReq('/api/treks?lat=31.0225&lng=78.1722');
    assert.equal(typeof near.data[0].dist, 'number');
    const badRating = await jsonReq('/api/reviews', {
      method: 'POST',
      token: userToken,
      body: { trekId: createdTrekId, rating: 9, comment: 'Too high' },
    });
    assert.equal(badRating.status, 400);

    const revForm = new FormData();
    revForm.append('trekId', createdTrekId);
    revForm.append('rating', '5');
    revForm.append('comment', 'Amazing snow views!');
    revForm.append('photos', new Blob([TINY_PNG], { type: 'image/png' }), 'trail.png');

    const createRev = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` },
      body: revForm,
    });
    assert.equal(createRev.status, 201);
    const review = await createRev.json();
    createdReviewId = review._id;
    assert.equal(review.photos.length, 1);

    // Admin cannot delete an unreported review they do not own
    const prematureDelete = await jsonReq(`/api/reviews/${createdReviewId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(prematureDelete.status, 403);

    // Another user reports the review
    const report = await jsonReq(`/api/reviews/${createdReviewId}/report`, {
      method: 'PATCH',
      token: otherToken,
    });
    assert.equal(report.status, 200);
    assert.equal(report.data.review.isReported, true);

    // Non-admin cannot view reported reviews or resolve them
    const nonAdminReported = await jsonReq('/api/reviews/reported', { token: otherToken });
    assert.equal(nonAdminReported.status, 403);

    const nonAdminResolve = await jsonReq(`/api/reviews/${createdReviewId}/resolve`, {
      method: 'PATCH',
      token: otherToken,
    });
    assert.equal(nonAdminResolve.status, 403);

    // Admin sees reported review and can resolve it
    const adminReported = await jsonReq('/api/reviews/reported', { token: adminToken });
    assert.equal(adminReported.status, 200);
    assert.equal(adminReported.data.length, 1);

    const resolved = await jsonReq(`/api/reviews/${createdReviewId}/resolve`, {
      method: 'PATCH',
      token: adminToken,
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.isReported, false);

    // Re-report and let admin delete it
    await jsonReq(`/api/reviews/${createdReviewId}/report`, { method: 'PATCH', token: otherToken });
    const adminDel = await jsonReq(`/api/reviews/${createdReviewId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(adminDel.status, 200);
  });

  it('keeps plans private, shares only the itinerary and revokes links', async () => {
    const body = { trekId: createdTrekId, start: '2025-03-02', people: 2, days: ['Climb', 'Descend'],
      items: [{ name: 'Gloves', packed: true }], completed: false, notes: 'private', travel: 1500, stay: 500, other: 0, food: 300 };
    const post = data => jsonReq('/api/trips', { method: 'POST', token: userToken, body: data });
    assert.equal((await post({ ...body, start: '2025-02-30' })).status, 400);
    const saved = await post(body);
    assert.equal(saved.status, 201);
    const path = '/api/trips/' + saved.data._id;
    assert.ok(!saved.data.shareKey);
    assert.equal((await jsonReq(path, { token: otherToken })).status, 404);
    assert.equal((await jsonReq(path, { token: otherToken, method: 'PUT', body })).status, 404);
    const share = enabled => jsonReq(path + '/share', { token: userToken, method: 'PATCH', body: { enabled } });
    const url = '/api/trips/shared/' + (await share(true)).data.shareKey;
    const shared = await jsonReq(url);
    assert.deepEqual(Object.keys(shared.data).sort(), ['days', 'name', 'start', 'trekId']);
    await share(false);
    assert.equal((await jsonReq(url)).status, 404);
    const log = await jsonReq(path, { token: userToken, method: 'PUT', body: { ...body, completed: true } });
    assert.equal(log.data.completed, true);
    assert.equal((await jsonReq(path, { token: userToken, method: 'DELETE' })).status, 204);
  });

  it('handles bookmarks and blocks regular users from moderation', async () => {
    // Bookmark add (idempotent), list, delete
    const bm1 = await jsonReq('/api/bookmarks', {
      method: 'POST',
      token: userToken,
      body: { trekId: createdTrekId },
    });
    assert.equal(bm1.status, 201);

    const bmDup = await jsonReq('/api/bookmarks', {
      method: 'POST',
      token: userToken,
      body: { trekId: createdTrekId },
    });
    assert.equal(bmDup.status, 200);

    const bmList = await jsonReq('/api/bookmarks', { token: userToken });
    assert.equal(bmList.status, 200);
    assert.equal(bmList.data.length, 1);

    // Non-admin blocked from admin routes
    const blockedAdmin = await jsonReq('/api/admin/treks/queue', { token: userToken });
    assert.equal(blockedAdmin.status, 403);
    // Delete trek as admin & verify bookmark stale cleanup
    const delTrek = await jsonReq(`/api/treks/${createdTrekId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delTrek.status, 200);

    const bmAfterDelete = await jsonReq('/api/bookmarks', { token: userToken });
    assert.equal(bmAfterDelete.status, 200);
    assert.equal(bmAfterDelete.data.length, 0);
  });

  it('validates coordinates, returns seven days and handles upstream failure', async t => {
    assert.equal((await jsonReq('/api/weather')).status, 400);
    assert.equal((await jsonReq('/api/weather?lat=999&lon=78')).status, 400);
    const original = global.fetch;
    t.mock.method(global, 'fetch', async (url, init) => {
      if (url.startsWith(baseUrl)) return original(url, init);
      if (url.includes('latitude=0.00000')) throw Error('Offline');
      const week = n => Array(7).fill(n);
      return Response.json({ daily: {
        time: week('2026-02-02'), weather_code: week(3), temperature_2m_min: week(-7),
        temperature_2m_max: week(0), precipitation_probability_max: week(30),
        relative_humidity_2m_mean: week(65), wind_speed_10m_max: week(12.4),
      } });
    });
    const result = await jsonReq('/api/weather?lat=31.02&lon=78.17');
    assert.equal(result.data.length, 7);
    assert.deepEqual(result.data[0], {
      date: '2026-02-02', code: 3, low: -7, high: 0, rain: 30, precipitation: null, snow: null, humidity: 65, wind: 12.4,
    });
    assert.equal((await jsonReq('/api/weather?lat=0&lon=78')).status, 503);
  });

  it('requires verified Google identities, preserves local accounts and reuses the Google subject', async t => {
    const login = credential => jsonReq('/api/user/google', { method: 'POST', body: { credential, role: 'admin' } });
    assert.equal((await login('disabled')).status, 503);
    process.env.GOOGLE_CLIENT_ID = 'local-test';
    t.after(() => { delete process.env.GOOGLE_CLIENT_ID; });
    const { OAuth2Client } = require('google-auth-library');
    const admin = await User.findById(adminId);
    t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken, audience }) => {
      assert.equal(audience, 'local-test');
      if (idToken === 'invalid') throw Error('Invalid token');
      return { getPayload: () => ({
        sub: 'subject-1', email_verified: idToken !== 'unverified', name: 'Google Tester',
        email: idToken === 'conflict' ? admin.email : 'test-google@example.org',
      }) };
    });
    assert.equal((await login('invalid')).status, 401);
    assert.equal((await login('unverified')).status, 401);
    assert.equal((await login('conflict')).status, 409);
    const first = await login('valid');
    assert.equal(first.status, 200);
    assert.equal(first.data.role, 'user');
    assert.equal((await login('again')).data.id, first.data.id);
    assert.equal((await jsonReq('/api/user/profile', { token: first.data.token })).status, 200);
    assert.equal((await jsonReq('/api/user/login', {
      method: 'POST', body: { email: first.data.email, password: 'password123' },
    })).status, 400);
  });

  it('samples the longest continuous section without crossing a gap', () => {
    const { profilePoints } = require('../utils/trails');
    const samples = profilePoints([
      [[77, 30], [77, 30.01], [77, 30.02]],
      [[78, 31], [78, 31.01]],
    ]);
    assert.equal(samples.length, 3);
    assert.ok(samples[2].km > 2 && samples[2].km < 2.3);
  });

  it('serves sourced treks, states and elevation without generated reviews', async t => {
    const { seedDatabase } = require('../seed');
    const result = await seedDatabase({ force: true, userId: adminId });
    assert.equal(result.skipped, false);
    assert.ok(result.treksSeeded >= 60);
    assert.equal(await require('../models/Review').countDocuments(), 0);
    assert.ok((await Trek.distinct('state')).length >= 13);
    const regions = await jsonReq('/api/treks/regions');
    assert.equal(regions.data.states.length, 18);
    const original = global.fetch;
    t.mock.method(global, 'fetch', async (url, init) => {
      if (url.startsWith(baseUrl)) return original(url, init);
      const n = new URL(url).searchParams.get('latitude').split(',').length;
      return Response.json({ elevation: Array(n).fill(1000) });
    });
    const treksRes = await jsonReq('/api/treks?sort=alt-high');
    const id = treksRes.data.find(row => row.name === 'Kedarkantha')._id;
    const bySlug = await jsonReq('/api/treks/kedarkantha');
    assert.equal(bySlug.data._id, id);
    const withStaleToken = await jsonReq('/api/treks/kedarkantha', { token: 'expired.or.invalid.jwt' });
    assert.equal(withStaleToken.status, 200);
    assert.equal(withStaleToken.data._id, id);
    assert.ok((await jsonReq('/api/treks/catalog')).data.every(row => row.slug && row.facts.season));
    const profile = await jsonReq('/api/treks/' + id + '/elevation');
    assert.equal(profile.data.kind, 'track');
    assert.ok((await Trek.findById(id).select('+terrain')).terrain.value.samples.length);
    assert.ok(profile.data.samples.length > 1);
    assert.ok(treksRes.data.every(row => !row.guide));
    const detail = await jsonReq('/api/treks/' + id);
    assert.equal(detail.data.guide.days.length, detail.data.duration);
    assert.ok(detail.data.gallery.length >= 1, 'Kedarkantha has gallery photos');
    assert.ok(detail.data.accounts.length >= 2, 'Kedarkantha has sourced trail accounts');
    assert.equal((await jsonReq('/api/reviews/trek/kedarkantha')).status, 200);
    const catalog = await Trek.find().select('+lines +guide').lean();
    const extras = require('../trailExtras.json');
    const fs = require('node:fs');
    for (const item of catalog) {
      const guide = item.guide;
      const extra = extras[String(item._id)];
      assert.ok(extra?.gallery?.length >= 1, item.name + ' needs extra gallery photo');
      assert.ok(extra.gallery.every(g => fs.existsSync(require('node:path').join(__dirname, '../../frontend/public', g.src))), item.name + ' gallery files exist');
      assert.ok(fs.existsSync(require('node:path').join(__dirname, '../../frontend/public/treks', `${item._id}.webp`)), item.name + ' webp thumb exists');
      assert.ok(extra?.accounts?.length >= 2 && extra.accounts.every(a => a.summary.trim() && new URL(a.url).protocol === 'https:'), item.name + ' needs sourced accounts');
      assert.ok(item.startPoint && item.endPoint, item.name);
      assert.equal(guide.days.length, item.duration, item.name);
      assert.ok(guide.days.every(day => day.trim()), item.name);
      for (const field of ['distance', 'season', 'access', 'stay', 'permits', 'packing', 'water', 'signal']) {
        assert.ok(guide[field]?.trim(), item.name + ' missing ' + field);
      }
      assert.ok(guide.budget.length === 2 && guide.budget[0] > 0 && guide.budget[1] >= guide.budget[0], item.name);
      assert.ok(guide.sources.length >= 2 && guide.sources.every(url => new URL(url).protocol === 'https:'), item.name);
      assert.ok(item.photo.author && item.photo.license && item.photo.source && item.sourceUrl);
      assert.ok(fs.existsSync(require('node:path').join(__dirname, '../../frontend/public', item.imageUrl)));
      assert.ok(item.osmId || item.wayIds?.length);
      assert.ok(item.lines?.length, item.name + ' needs a mapped trail');
      for (const line of item.lines) {
        assert.ok(line.length > 1);
        assert.ok(line.every(([lon, lat]) => lon > 67 && lon < 98 && lat > 7 && lat < 38));
      }
    }

    assert.equal(treksRes.status, 200);
    assert.equal(treksRes.data.length, result.treksSeeded);
    assert.ok(treksRes.data[0].maxAltitude >= treksRes.data[treksRes.data.length - 1].maxAltitude);
  });
});
