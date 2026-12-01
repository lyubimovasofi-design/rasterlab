// Ручной запуск миграции: npm run migrate
import { getDb, closeDb } from './index.js';
import { config } from '../config.js';

getDb();
closeDb();
console.log(`Схема БД применена: ${config.dbFile}`);
