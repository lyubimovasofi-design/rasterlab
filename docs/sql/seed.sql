-- Тестовые (seed) данные RasterLab. Сгенерировано scripts/export-seed-sql.mjs
-- Пароли: admin123 (admin), user123 (остальные); хранятся только bcrypt-хеши.
-- PNG-файлы изображений создаются скриптом npm run seed в каталоге server/storage.

BEGIN;

-- categories
INSERT INTO categories (id, name) VALUES (1, 'Абстракция');
INSERT INTO categories (id, name) VALUES (2, 'Пейзаж');
INSERT INTO categories (id, name) VALUES (3, 'Пиксель-арт');
INSERT INTO categories (id, name) VALUES (4, 'Узоры');
INSERT INTO categories (id, name) VALUES (5, 'Фото');

-- users
INSERT INTO users (id, email, username, password_hash, role_id, is_blocked, created_at) VALUES (1, 'admin@rasterlab.local', 'admin', '$2b$10$VJXIUbB48N.09Bl4LGCHu.GlGkhiF05YCJ37/42iGryd1LyBguEYu', 2, 0, '2026-12-01 22:26:22');
INSERT INTO users (id, email, username, password_hash, role_id, is_blocked, created_at) VALUES (2, 'sofia@rasterlab.local', 'sofia', '$2b$10$zQFvLsj30iOqsvUxJsrQeuJFlh4XSsSRvMNOcvgUNIRVkfeu79Izy', 1, 0, '2026-12-01 22:26:22');
INSERT INTO users (id, email, username, password_hash, role_id, is_blocked, created_at) VALUES (3, 'ivan@rasterlab.local', 'ivan', '$2b$10$lVsxKQ/5pUde2H1HjF4xZelzKaT1ADQvC.5frfmcIWcKs/YQktUxq', 1, 0, '2026-12-01 22:26:22');
INSERT INTO users (id, email, username, password_hash, role_id, is_blocked, created_at) VALUES (4, 'blocked@rasterlab.local', 'blocked', '$2b$10$h5KxjIyoUPCyW39KcumTQOfz.lcoGuIgPcE5rm6y5O1ejpgnsjprO', 1, 1, '2026-12-01 22:26:22');

-- images
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (1, 2, 2, 'Закат над морем', 'Градиентное небо и солнце, нарисованные кистью и заливкой.', 320, 220, '40780f4a-9ce9-4b2a-b08a-667dfec471b4.png', '5aaa1058-446b-41cc-a14b-caa4e360871d.png', 1801, 1, '2026-11-23 22:26:22', '2026-11-23 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (2, 2, 3, 'Пиксельное сердце', 'Пиксель-арт 10×10, увеличенный в 16 раз.', 160, 160, 'a66f07d2-6e86-4d4f-a41a-75bbe316d8ca.png', '7dbf5d9a-e71f-4b65-8639-f6e1f801dbd6.png', 657, 1, '2026-11-24 22:26:22', '2026-11-24 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (3, 2, 1, 'Кольца', '', 256, 256, 'a893b026-af99-4015-8aa7-ed2b7e47377d.png', 'ea53d4d5-25dc-42be-8bb5-051ca448e326.png', 95502, 1, '2026-11-25 22:26:22', '2026-11-25 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (4, 2, 4, 'Черновик текстуры', 'Приватная работа — видна только автору и администратору.', 200, 200, 'eace76c9-ced3-4f19-9e37-74b1e6fb0927.png', 'd3b900b8-f047-412c-868c-fbe1f0e0b1db.png', 72405, 0, '2026-11-26 22:26:22', '2026-11-26 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (5, 3, 1, 'Волны', 'Интерференция синусоид.', 300, 200, '30c5b752-5b46-47d0-8d7d-a71887f6a399.png', '908bdcad-56d3-41d1-9c55-0dc77a41dce4.png', 73584, 1, '2026-11-27 22:26:22', '2026-11-27 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (6, 3, 4, 'Шахматка', '', 256, 256, '864b93cf-ef70-4412-aec1-857c987867a0.png', '5bf9ab78-6a55-4d8a-b021-01a80ed3bcf5.png', 1354, 1, '2026-11-28 22:26:22', '2026-11-28 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (7, 3, 2, 'Горы', 'Силуэты горных хребтов.', 360, 220, 'a855f0cc-de70-495c-a626-5473cc3b871f.png', 'eba63fc2-b16f-4c98-b516-eb3cbb521f35.png', 2102, 1, '2026-11-29 22:26:22', '2026-11-29 22:26:22');
INSERT INTO images (id, user_id, category_id, title, description, width, height, file_name, thumb_name, file_size, is_public, created_at, updated_at) VALUES (8, 1, 4, 'Полосы', 'Демонстрационная работа администратора.', 240, 240, '7825c473-e7f3-4c88-88e0-08451a34c7c2.png', 'f0318673-108e-4445-8534-adeb2d7a8208.png', 2223, 1, '2026-11-30 22:26:22', '2026-11-30 22:26:22');

-- tags
INSERT INTO tags (id, name) VALUES (1, 'закат');
INSERT INTO tags (id, name) VALUES (2, 'море');
INSERT INTO tags (id, name) VALUES (3, 'пиксели');
INSERT INTO tags (id, name) VALUES (4, 'сердце');
INSERT INTO tags (id, name) VALUES (5, 'абстракция');
INSERT INTO tags (id, name) VALUES (6, 'круги');
INSERT INTO tags (id, name) VALUES (7, 'текстура');
INSERT INTO tags (id, name) VALUES (10, 'узор');
INSERT INTO tags (id, name) VALUES (11, 'горы');
INSERT INTO tags (id, name) VALUES (12, 'природа');
INSERT INTO tags (id, name) VALUES (14, 'полосы');

-- image_tags
INSERT INTO image_tags (image_id, tag_id) VALUES (1, 1);
INSERT INTO image_tags (image_id, tag_id) VALUES (1, 2);
INSERT INTO image_tags (image_id, tag_id) VALUES (2, 3);
INSERT INTO image_tags (image_id, tag_id) VALUES (2, 4);
INSERT INTO image_tags (image_id, tag_id) VALUES (3, 5);
INSERT INTO image_tags (image_id, tag_id) VALUES (3, 6);
INSERT INTO image_tags (image_id, tag_id) VALUES (4, 7);
INSERT INTO image_tags (image_id, tag_id) VALUES (5, 5);
INSERT INTO image_tags (image_id, tag_id) VALUES (5, 2);
INSERT INTO image_tags (image_id, tag_id) VALUES (6, 10);
INSERT INTO image_tags (image_id, tag_id) VALUES (7, 11);
INSERT INTO image_tags (image_id, tag_id) VALUES (7, 12);
INSERT INTO image_tags (image_id, tag_id) VALUES (8, 10);
INSERT INTO image_tags (image_id, tag_id) VALUES (8, 14);

-- likes
INSERT INTO likes (user_id, image_id, created_at) VALUES (3, 1, '2026-12-01 22:26:22');
INSERT INTO likes (user_id, image_id, created_at) VALUES (3, 2, '2026-12-01 22:26:22');
INSERT INTO likes (user_id, image_id, created_at) VALUES (1, 1, '2026-12-01 22:26:22');
INSERT INTO likes (user_id, image_id, created_at) VALUES (1, 5, '2026-12-01 22:26:22');
INSERT INTO likes (user_id, image_id, created_at) VALUES (2, 5, '2026-12-01 22:26:22');
INSERT INTO likes (user_id, image_id, created_at) VALUES (2, 7, '2026-12-01 22:26:22');
INSERT INTO likes (user_id, image_id, created_at) VALUES (3, 3, '2026-12-01 22:26:22');

COMMIT;
