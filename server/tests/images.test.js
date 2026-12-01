import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { api, auth, registerUser, createAdmin, createImage, pngDataUrl, storageDir } from './helpers.js';

describe('Изображения: CRUD и права доступа', () => {
  test('гость не может сохранить работу', async () => {
    const res = await api().post('/api/images').send({ title: 'x', imageData: pngDataUrl(), thumbData: pngDataUrl() });
    assert.equal(res.status, 401);
  });

  test('создание: размеры читаются из PNG, теги нормализуются', async () => {
    const { token, user } = await registerUser();
    const res = await createImage(token, { tags: ['Море', 'море', 'закат'] });
    assert.equal(res.status, 201);
    assert.equal(res.body.width, 20);
    assert.equal(res.body.height, 10);
    assert.equal(res.body.userId, user.id);
    assert.deepEqual(res.body.tags, ['закат', 'море']);
    assert.equal(res.body.fileName, undefined); // служебные поля скрыты
    const file = await api().get(res.body.fileUrl);
    assert.equal(file.status, 200);
    assert.equal(file.headers['content-type'], 'image/png');
  });

  test('не-PNG данные отклоняются', async () => {
    const { token } = await registerUser();
    const fake = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
    const res = await createImage(token, { imageData: fake });
    assert.equal(res.status, 400);
  });

  test('приватную работу видит только автор и администратор', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const admin = await createAdmin();
    const { body: img } = await createImage(owner.token, { isPublic: false });

    assert.equal((await api().get(`/api/images/${img.id}`)).status, 404);
    assert.equal((await api().get(`/api/images/${img.id}`).set(auth(other.token))).status, 404);
    assert.equal((await api().get(`/api/images/${img.id}/file`)).status, 404);
    assert.equal((await api().get(`/api/images/${img.id}`).set(auth(owner.token))).status, 200);
    assert.equal((await api().get(`/api/images/${img.id}`).set(auth(admin.token))).status, 200);

    const gallery = await api().get('/api/images?limit=50');
    assert.ok(!gallery.body.items.some((i) => i.id === img.id));
    const mine = await api().get('/api/images/mine').set(auth(owner.token));
    assert.ok(mine.body.items.some((i) => i.id === img.id));
  });

  test('обновление: чужую работу менять нельзя, свою — можно', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const { body: img } = await createImage(owner.token);

    const denied = await api().put(`/api/images/${img.id}`).set(auth(other.token)).send({ title: 'Взлом' });
    assert.equal(denied.status, 403);

    const ok = await api()
      .put(`/api/images/${img.id}`)
      .set(auth(owner.token))
      .send({ title: 'Новое название', tags: ['новый'], imageData: pngDataUrl(30, 40), thumbData: pngDataUrl(3, 4) });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.title, 'Новое название');
    assert.equal(ok.body.width, 30);
    assert.equal(ok.body.height, 40);
    assert.deepEqual(ok.body.tags, ['новый']);
  });

  test('удаление: файлы удаляются с диска, администратор может удалить чужое', async () => {
    const owner = await registerUser();
    const admin = await createAdmin();
    const before = fs.readdirSync(storageDir).length;
    const { body: img } = await createImage(owner.token);
    assert.equal(fs.readdirSync(storageDir).length, before + 2);

    const res = await api().delete(`/api/images/${img.id}`).set(auth(admin.token));
    assert.equal(res.status, 204);
    assert.equal(fs.readdirSync(storageDir).length, before);
    assert.equal((await api().get(`/api/images/${img.id}`).set(auth(owner.token))).status, 404);
  });

  test('лайки: счётчик и признак likedByMe', async () => {
    const owner = await registerUser();
    const fan = await registerUser();
    const { body: img } = await createImage(owner.token);
    const liked = await api().post(`/api/images/${img.id}/like`).set(auth(fan.token));
    assert.equal(liked.body.likesCount, 1);
    assert.equal(liked.body.likedByMe, true);
    // повторный лайк не увеличивает счётчик
    const again = await api().post(`/api/images/${img.id}/like`).set(auth(fan.token));
    assert.equal(again.body.likesCount, 1);
    const unliked = await api().delete(`/api/images/${img.id}/like`).set(auth(fan.token));
    assert.equal(unliked.body.likesCount, 0);
  });

  test('поиск, фильтр по тегу и пагинация', async () => {
    const { token } = await registerUser();
    for (let i = 0; i < 5; i++) await createImage(token, { title: `Пагинация ${i}`, tags: ['пагинация'] });
    // поиск регистронезависимый, в том числе для кириллицы
    const page1 = await api().get('/api/images?search=пагинация&limit=2&page=1');
    assert.equal(page1.body.total, 5);
    assert.equal(page1.body.pages, 3);
    assert.equal(page1.body.items.length, 2);
    const page3 = await api().get('/api/images?search=Пагинация&limit=2&page=3');
    assert.equal(page3.body.items.length, 1);
    const byTag = await api().get('/api/images?tag=пагинация&limit=50');
    assert.equal(byTag.body.total, 5);
    const bad = await api().get('/api/images?sort=drop_table');
    assert.equal(bad.status, 400);
  });
});
