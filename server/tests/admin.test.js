import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { api, auth, registerUser, createAdmin, createImage } from './helpers.js';

describe('Администрирование', () => {
  test('обычный пользователь не имеет доступа к админ-API', async () => {
    const { token } = await registerUser();
    assert.equal((await api().get('/api/admin/users').set(auth(token))).status, 403);
    assert.equal((await api().get('/api/admin/stats').set(auth(token))).status, 403);
    assert.equal((await api().post('/api/categories').set(auth(token)).send({ name: 'Хак' })).status, 403);
  });

  test('CRUD категорий администратором', async () => {
    const { token } = await createAdmin();
    const created = await api().post('/api/categories').set(auth(token)).send({ name: 'Портрет' });
    assert.equal(created.status, 201);
    const dup = await api().post('/api/categories').set(auth(token)).send({ name: 'портрет' });
    assert.equal(dup.status, 409);
    const renamed = await api().put(`/api/categories/${created.body.id}`).set(auth(token)).send({ name: 'Портреты' });
    assert.equal(renamed.body.name, 'Портреты');
    const list = await api().get('/api/categories');
    assert.ok(list.body.some((c) => c.name === 'Портреты'));
    assert.equal((await api().delete(`/api/categories/${created.body.id}`).set(auth(token))).status, 204);
  });

  test('удаление категории не удаляет работы (ON DELETE SET NULL)', async () => {
    const admin = await createAdmin();
    const user = await registerUser();
    const { body: cat } = await api().post('/api/categories').set(auth(admin.token)).send({ name: 'Временная' });
    const { body: img } = await createImage(user.token, { categoryId: cat.id });
    assert.equal(img.category, 'Временная');
    await api().delete(`/api/categories/${cat.id}`).set(auth(admin.token));
    const after = await api().get(`/api/images/${img.id}`);
    assert.equal(after.status, 200);
    assert.equal(after.body.categoryId, null);
  });

  test('блокировка пользователя закрывает ему доступ сразу', async () => {
    const admin = await createAdmin();
    const victim = await registerUser();
    const res = await api().patch(`/api/admin/users/${victim.user.id}`).set(auth(admin.token)).send({ isBlocked: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.isBlocked, true);
    assert.equal((await api().get('/api/auth/me').set(auth(victim.token))).status, 403);
  });

  test('администратор не может заблокировать сам себя', async () => {
    const admin = await createAdmin();
    const res = await api().patch(`/api/admin/users/${admin.user.id}`).set(auth(admin.token)).send({ isBlocked: true });
    assert.equal(res.status, 400);
  });

  test('назначение роли admin и удаление пользователя каскадно с работами', async () => {
    const admin = await createAdmin();
    const user = await registerUser();
    const { body: img } = await createImage(user.token);
    const promoted = await api().patch(`/api/admin/users/${user.user.id}`).set(auth(admin.token)).send({ role: 'admin' });
    assert.equal(promoted.body.role, 'admin');
    assert.equal((await api().get('/api/admin/stats').set(auth(user.token))).status, 200);

    assert.equal((await api().delete(`/api/admin/users/${user.user.id}`).set(auth(admin.token))).status, 204);
    assert.equal((await api().get(`/api/images/${img.id}`).set(auth(admin.token))).status, 404);
  });

  test('статистика и список пользователей с поиском', async () => {
    const admin = await createAdmin();
    const stats = await api().get('/api/admin/stats').set(auth(admin.token));
    assert.equal(stats.status, 200);
    assert.ok(stats.body.users >= 1);
    const list = await api().get(`/api/admin/users?search=${admin.user.username}`).set(auth(admin.token));
    assert.equal(list.body.total, 1);
  });
});
