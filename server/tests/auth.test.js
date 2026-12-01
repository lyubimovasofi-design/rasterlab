import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, auth, registerUser } from './helpers.js';

describe('Аутентификация', () => {
  test('регистрация возвращает пользователя без хеша пароля и JWT', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ email: 'New@Test.local', username: 'newbie', password: 'secret123' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'new@test.local'); // e-mail нормализуется
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.match(res.body.token, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  });

  test('повторная регистрация с тем же e-mail → 409', async () => {
    const body = { email: 'dup@test.local', username: 'dup1', password: 'secret123' };
    await api().post('/api/auth/register').send(body);
    const res = await api().post('/api/auth/register').send({ ...body, username: 'dup2' });
    assert.equal(res.status, 409);
  });

  test('валидация: короткий пароль и неверный e-mail → 400', async () => {
    const res1 = await api().post('/api/auth/register').send({ email: 'x@test.local', username: 'xxx', password: '123' });
    assert.equal(res1.status, 400);
    const res2 = await api().post('/api/auth/register').send({ email: 'not-an-email', username: 'yyy', password: 'secret123' });
    assert.equal(res2.status, 400);
    assert.ok(Array.isArray(res2.body.details));
  });

  test('вход с верным и неверным паролем', async () => {
    await api().post('/api/auth/register').send({ email: 'login@test.local', username: 'login', password: 'secret123' });
    const ok = await api().post('/api/auth/login').send({ email: 'login@test.local', password: 'secret123' });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);
    const bad = await api().post('/api/auth/login').send({ email: 'login@test.local', password: 'wrong' });
    assert.equal(bad.status, 401);
  });

  test('попытка SQL-инъекции в e-mail не проходит', async () => {
    const res = await api().post('/api/auth/login').send({ email: "' OR 1=1 --@x.ru", password: 'x' });
    assert.ok([400, 401].includes(res.status));
  });

  test('/auth/me требует токен и возвращает профиль', async () => {
    assert.equal((await api().get('/api/auth/me')).status, 401);
    assert.equal((await api().get('/api/auth/me').set(auth('garbage'))).status, 401);
    const { token, user } = await registerUser();
    const res = await api().get('/api/auth/me').set(auth(token));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.id, user.id);
  });
});
