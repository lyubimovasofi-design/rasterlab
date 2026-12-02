// Титульный лист и лист задания.
import { AlignmentType, Paragraph, PageBreak, TextRun, TabStopType } from 'docx';
import { FONT, center, line } from './lib.mjs';

const blank = (n = 1) => Array.from({ length: n }, () => new Paragraph({ spacing: { line: 360 }, children: [] }));
const TOPIC = '«Разработка веб-приложения (SPA) графический редактор для работы с растровой графикой»';

const DEPARTMENT = 'ДЕПАРТАМЕНТ ОБРАЗОВАНИЯ И НАУКИ ГОРОДА МОСКВЫ';
const ORG_TYPE = 'Государственное бюджетное профессиональное образовательное учреждение города Москвы';
const ORG_NAME = '«Колледж связи № 54» имени П. М. Вострухина';
const MDK = 'МДК.09.01 Проектирование и разработка веб-приложений';
const SPECIALTY = '09.02.07 Информационные системы и программирование';
const GROUP = '4ИСП9‑46'; // неразрывный дефис: номер группы не переносится

const right = { indent: { left: 4536 }, lineSpacing: 276 };

export function titlePage() {
  return [
    center(DEPARTMENT, { size: 24 }),
    center(ORG_TYPE, { size: 24 }),
    center(ORG_NAME, { size: 24, bold: true }),
    ...blank(3),
    center('КУРСОВАЯ РАБОТА', { bold: true, size: 32 }),
    center(`по ${MDK}`),
    center(`Специальность ${SPECIALTY}`, { after: 120 }),
    center('на тему:'),
    center(TOPIC, { bold: true }),
    ...blank(2),
    line([`Выполнила: студентка группы ${GROUP}`], right),
    line(['Любимова Софья Дмитриевна'], right),
    line(['_______________ (подпись)'], { ...right, after: 240 }),
    line(['Руководитель: преподаватель'], right),
    line(['Кондыбаева А. Б.'], right),
    line(['_______________ (подпись)'], { ...right, after: 240 }),
    line(['Оценка: _______________'], right),
    line(['Дата: «___» ____________ 2026 г.'], right),
    ...blank(2),
    center('Москва 2026'),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

const item = (num, label, value) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED,
  spacing: { line: 300, after: 40 },
  children: [
    new TextRun({ text: `${num} ${label}`, font: FONT, size: 28, bold: true }),
    new TextRun({ text: value, font: FONT, size: 28 }),
  ],
});

const signature = (left, rightText) => new Paragraph({
  spacing: { line: 360 },
  tabStops: [{ type: TabStopType.LEFT, position: 5000 }],
  children: [new TextRun({ text: `${left}\t_____________ / ${rightText} /`, font: FONT, size: 28 })],
});

export function assignmentPage() {
  return [
    center(ORG_TYPE, { size: 24 }),
    center(ORG_NAME, { size: 24, bold: true, after: 240 }),
    center('ЗАДАНИЕ', { bold: true }),
    center('на курсовую работу', { after: 240 }),
    line([{ text: 'Студентке: ', bold: true }, `Любимовой Софье Дмитриевне, группа ${GROUP}`], { after: 60, lineSpacing: 312 }),
    line([{ text: 'Специальность: ', bold: true }, SPECIALTY], { after: 60, lineSpacing: 312 }),
    line([{ text: 'Междисциплинарный курс: ', bold: true }, MDK], { after: 120, lineSpacing: 312 }),
    item('1', 'Тема работы: ', `${TOPIC.slice(1, -1)}.`),
    item('2', 'Срок сдачи законченной работы: ', '4 декабря 2026 г.'),
    item('3', 'Исходные данные: ', 'методические указания к курсовому проекту; приложение должно поддерживать не менее двух ролей пользователей, операции CRUD как минимум для одной сущности, регистрацию и авторизацию, работу с базой данных; технологический стек выбирается студентом.'),
    item('4', 'Содержание пояснительной записки: ', 'введение; анализ предметной области; техническое задание; проектирование (архитектура, база данных, API, интерфейс); реализация; тестирование; заключение; список использованных источников; приложения.'),
    item('5', 'Перечень графического материала: ', 'диаграмма вариантов использования, схема архитектуры, ER-диаграмма базы данных, прототип интерфейса, снимки экрана ключевых сценариев.'),
    item('6', 'Результаты, представляемые к защите: ', 'исходный код в Git-репозитории, работающее приложение, документация API (OpenAPI, Postman), пояснительная записка.'),
    item('7', 'Дата выдачи задания: ', '«___» ____________ 2026 г.'),
    signature('Руководитель', 'А. Б. Кондыбаева'),
    ...blank(1),
    signature('Задание приняла к исполнению', 'С. Д. Любимова'),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}
