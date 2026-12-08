import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../lib/schemas.js';

// Same shape as parse() in lib/http.js: { data } or { error } (first problem, user-facing).
const run = (schema, input) => { const r = schema.safeParse(input); return r.success ? { data: r.data } : { error: S.firstError(r.error) }; };
const err = (schema, input) => run(schema, input).error;

const reg = (o = {}) => ({ email: ' Asha@Example.com ', password: 'longenough', name: ' Asha Rani ', city: 'Nawanshahr', locality: 'Model Town', consent: true, ...o });

test('register-email: cleans input', () => {
  const { data } = run(S.RegisterEmail, reg());
  assert.equal(data.email, 'asha@example.com'); assert.equal(data.name, 'Asha Rani');
});
test('register-email: messages and order match the old checks', () => {
  assert.equal(err(S.RegisterEmail, reg({ email: 'nope' })), 'Enter a valid email address');
  assert.equal(err(S.RegisterEmail, reg({ password: 'short' })), 'Password must be at least 8 characters');
  assert.equal(err(S.RegisterEmail, reg({ password: 'x'.repeat(129) })), 'Password is too long');
  assert.equal(err(S.RegisterEmail, reg({ name: 'A' })), 'Enter your full name');
  assert.equal(err(S.RegisterEmail, reg({ city: '' })), 'Enter your city and mohalla');
  assert.equal(err(S.RegisterEmail, reg({ locality: 'x'.repeat(81) })), 'Enter your city and mohalla');
  assert.equal(err(S.RegisterEmail, reg({ consent: 'true' })), 'Please accept the program rules to continue');
  assert.equal(err(S.RegisterEmail, reg({ email: undefined, password: undefined })), 'Enter a valid email address'); // first field wins
  assert.equal(err(S.RegisterEmail, reg({ name: 12345 })), undefined); // numbers are coerced to text, 5 chars is a valid name
});
test('login-email', () => {
  assert.equal(run(S.LoginEmail, { email: ' A@b.co ', password: 'x' }).data.email, 'a@b.co');
  assert.equal(err(S.LoginEmail, { email: 'a@b.co' }), 'Enter your email and password');
  assert.equal(err(S.LoginEmail, { email: 'bad', password: 'x' }), 'Enter your email and password');
  assert.equal(err(S.LoginEmail, { email: 'a@b.co', password: 'x'.repeat(129) }), 'Enter your email and password');
});
test('send-otp: login and register', () => {
  assert.equal(run(S.SendOtp, { purpose: 'login', phone: '98765 43210' }).data.phone, '+919876543210');
  assert.equal(err(S.SendOtp, { purpose: 'login', phone: '12345' }), 'Enter a valid 10-digit Indian mobile number');
  assert.equal(err(S.SendOtp, { purpose: 'other', phone: '9876543210' }), 'Invalid request');
  assert.equal(err(S.SendOtp, { phone: '9876543210' }), 'Invalid request');
  const ok = { purpose: 'register', phone: '9876543210', name: 'Asha', city: 'X', locality: 'Y', consent: true };
  assert.ok(run(S.SendOtp, ok).data);
  assert.equal(err(S.SendOtp, { ...ok, consent: false }), 'Please accept the program rules to continue');
  assert.equal(err(S.SendOtp, { ...ok, name: '' }), 'Enter your full name');
});
test('verify-otp', () => {
  assert.equal(run(S.VerifyOtp, { phone: '9876543210', otp: '123456', purpose: 'login' }).data.phone, '+919876543210');
  for (const bad of [{ otp: '12345' }, { otp: 'abcdef' }, { phone: '1' }, { purpose: 'x' }, { otp: 123456 + 0.5 }])
    assert.equal(err(S.VerifyOtp, { phone: '9876543210', otp: '123456', purpose: 'login', ...bad }), 'Enter the 6-digit code');
});
test('pickup request: shape only (time rules stay in lib/pickup.js)', () => {
  const b = { category: 'wet', estKg: '2.5', day: '2026-11-13', note: '  gate  ' };
  const { data } = run(S.PickupRequest, b);
  assert.equal(data.estKg, 2.5); assert.equal(data.note, 'gate');
  assert.equal(err(S.PickupRequest, { ...b, category: 'gold' }), 'Choose a waste category');
  assert.equal(err(S.PickupRequest, { ...b, category: undefined }), 'Choose a waste category');
  assert.match(err(S.PickupRequest, { ...b, estKg: 0 }), /between 0.2 and 25/);
  assert.match(err(S.PickupRequest, { ...b, estKg: 'abc' }), /between 0.2 and 25/);
  assert.equal(err(S.PickupRequest, { ...b, day: '2026-02-31' }), 'Choose a pickup day');
  assert.equal(err(S.PickupRequest, { ...b, day: 'tomorrow' }), 'Choose a pickup day');
  assert.equal(run(S.PickupRequest, { ...b, note: 'x'.repeat(500) }).data.note.length, 200);
});
test('worker weighing', () => {
  assert.equal(run(S.Weighing, { kg: '3', code: ' 123456 ' }).data.code, '123456');
  assert.match(err(S.Weighing, { kg: 30, code: '1' }), /between/);
  assert.match(err(S.Weighing, { code: '1' }), /between/);
});
test('actions', () => {
  assert.ok(run(S.PickupAction, { action: 'cancel' }).data);
  assert.equal(err(S.PickupAction, { action: 'delete' }), 'Unknown action');
  assert.equal(err(S.MunicipalPickupAction, { action: 'assign' }), 'Choose a collection worker');
  assert.ok(run(S.MunicipalPickupAction, { action: 'assign', workerId: 'w1' }).data);
  assert.equal(err(S.MunicipalPickupAction, { action: 'nuke' }), 'Unknown action');
  assert.equal(err(S.ShopDecision, { action: 'x' }), 'Invalid action');
});
test('admin review', () => {
  assert.ok(run(S.ReviewDecision, { action: 'approve' }).data);
  assert.equal(err(S.ReviewDecision, { action: 'reject', reason: 'a' }), 'Give the citizen a reason for rejecting');
  assert.equal(err(S.ReviewDecision, { action: 'reject' }), 'Give the citizen a reason for rejecting');
  assert.equal(err(S.ReviewDecision, { action: 'maybe' }), 'Invalid action');
});
test('shop apply / update / verify', () => {
  const ok = { name: 'Green Store', ownerName: 'Ram', address: 'Main Bazaar', licence: 'LIC-1', phone: '9876543210' };
  assert.equal(run(S.ShopApply, ok).data.phone, '+919876543210');
  assert.equal(err(S.ShopApply, { ...ok, name: 'G' }), 'Please fill in every field');
  assert.equal(err(S.ShopApply, { ...ok, phone: '1' }), 'Enter a valid 10-digit mobile number');
  assert.deepEqual(run(S.ShopUpdate, { paused: true }).data, { paused: true }); // only fields sent are present
  assert.equal(err(S.ShopUpdate, { offerText: 'hi' }), 'Offer must be 3 to 80 characters');
  assert.equal(err(S.ShopUpdate, { coinCost: 10 }), 'Coin cost must be 20 to 200');
  assert.equal(err(S.ShopUpdate, { coinCost: 20.5 }), 'Coin cost must be 20 to 200');
  assert.equal(err(S.ShopUpdate, { dailyLimit: 0 }), 'Daily limit must be 1 to 200');
  assert.equal(run(S.ShopVerify, { code: ' abc123 ' }).data.code, 'ABC123');
});
test('workers desk', () => {
  assert.equal(err(S.WorkerAdd, { identifier: 'ab' }), 'Enter the email or mobile number');
  assert.equal(run(S.WorkerAdd, { identifier: ' a@b.co ' }).data.identifier, 'a@b.co');
});
test('query strings fall back to defaults', () => {
  assert.equal(S.AnalyticsQuery.parse({ days: '90' }).days, 90);
  for (const d of [undefined, 'abc', '3', '999']) assert.equal(S.AnalyticsQuery.parse({ days: d }).days, 30);
  assert.equal(S.PickupViewQuery.parse({ view: 'overdue' }).view, 'overdue');
  assert.equal(S.PickupViewQuery.parse({ view: 'zzz' }).view, 'open');
});
