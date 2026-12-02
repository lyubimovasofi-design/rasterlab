import { createApp } from './app.js';
import { getDb } from './db/index.js';
import { config } from './config.js';

getDb(); // создаёт БД и применяет схему при первом запуске

createApp().listen(config.port, config.host, () => {
  console.log(`RasterLab API запущен: http://localhost:${config.port}`);
  console.log(`Документация API:     http://localhost:${config.port}/api/docs`);
});
