// Титульный лист и лист задания. Поля, которые студент должен заполнить сам,
// выделены жёлтым цветом (наименование вуза, группа, руководитель и т. п.).
import { AlignmentType, Paragraph, PageBreak, TextRun, TabStopType } from 'docx';
import { FONT, center, line } from './lib.mjs';

const Y = 'yellow';
const blank = (n = 1) => Array.from({ length: n }, () => new Paragraph({ spacing: { line: 360 }, children: [] }));
const TOPIC = '«Разработка веб-приложения (SPA) графический редактор для работы с растровой графикой»';

export function titlePage() {
  return [
    center('МИНИСТЕРСТВО НАУКИ И ВЫСШЕГО ОБРАЗОВАНИЯ РОССИЙСКОЙ ФЕДЕРАЦИИ', { size: 24 }),
    center('[Полное наименование образовательной организации]', { size: 24, highlight: Y }),
    center('[Институт / факультет]', { size: 24, highlight: Y }),
    center('Кафедра [наименование кафедры]', { size: 24, highlight: Y, after: 0 }),
    ...blank(4),
    center('КУРСОВАЯ РАБОТА', { bold: true, size: 32 }),
    center('по дисциплине «[Веб-разработка]»', { highlight: Y }),
    ...blank(1),
    center('на тему:', {}),
    center(TOPIC, { bold: true }),
    ...blank(3),
    line([{ text: 'Выполнила: студентка группы ' }, { text: '[номер группы]', highlight: Y }], { indent: { left: 4536 }, lineSpacing: 276 }),
    line(['Любимова Софья Дмитриевна'], { indent: { left: 4536 }, lineSpacing: 276 }),
    line(['_______________ (подпись)'], { indent: { left: 4536 }, after: 240, lineSpacing: 276 }),
    line(['Проверил(а): ', { text: '[должность, учёная степень]', highlight: Y }], { indent: { left: 4536 }, lineSpacing: 276 }),
    line([{ text: '[Фамилия И. О. руководителя]', highlight: Y }], { indent: { left: 4536 }, lineSpacing: 276 }),
    line(['_______________ (подпись)'], { indent: { left: 4536 }, after: 240, lineSpacing: 276 }),
    line(['Оценка: _______________'], { indent: { left: 4536 }, lineSpacing: 276 }),
    line(['Дата: «___» ____________ 2026 г.'], { indent: { left: 4536 }, lineSpacing: 276 }),
    ...blank(2),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { line: 360 },
      children: [new TextRun({ text: '[Город]', font: FONT, size: 28, highlight: Y }), new TextRun({ text: ' 2026', font: FONT, size: 28 })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

const item = (num, label, value) => new Paragraph({
  alignment: AlignmentType.JUSTIFIED,
  spacing: { line: 312, after: 60 },
  children: [
    new TextRun({ text: `${num} ${label}`, font: FONT, size: 28, bold: true }),
    ...(Array.isArray(value) ? value : [value]).map((v) => (typeof v === 'string'
      ? new TextRun({ text: v, font: FONT, size: 28 })
      : new TextRun({ font: FONT, size: 28, ...v }))),
  ],
});

export function assignmentPage() {
  return [
    center('[Наименование образовательной организации]', { size: 24, highlight: Y }),
    center('Кафедра [наименование кафедры]', { size: 24, highlight: Y, after: 240 }),
    center('ЗАДАНИЕ', { bold: true }),
    center('на курсовую работу', { after: 240 }),
    line([{ text: 'Студентке: ', bold: true }, 'Любимовой Софье Дмитриевне, группа ', { text: '[номер группы]', highlight: Y }], { after: 60 }),
    line([{ text: 'Дисциплина: ', bold: true }, { text: '[Веб-разработка]', highlight: Y }], { after: 120 }),
    item('1', 'Тема работы: ', TOPIC.slice(1, -1) + '.'),
    item('2', 'Срок сдачи законченной работы: ', '10 декабря 2026 г.'),
    item('3', 'Исходные данные: ', 'методические указания к курсовому проекту по веб-разработке; приложение должно поддерживать не менее двух ролей пользователей, операции CRUD как минимум для одной сущности, регистрацию и авторизацию, работу с базой данных; технологический стек выбирается студентом.'),
    item('4', 'Содержание пояснительной записки: ', 'введение; анализ предметной области; техническое задание; проектирование (архитектура, база данных, API, интерфейс); реализация; тестирование; заключение; список использованных источников; приложения.'),
    item('5', 'Перечень графического материала: ', 'диаграмма вариантов использования, схема архитектуры, ER-диаграмма базы данных, прототип интерфейса, снимки экрана ключевых сценариев.'),
    item('6', 'Результаты, представляемые к защите: ', 'исходный код в Git-репозитории, работающее приложение, документация API (OpenAPI), пояснительная записка.'),
    item('7', 'Дата выдачи задания: ', { text: '«___» ____________ 2026 г.', highlight: Y }),
    ...blank(1),
    new Paragraph({
      spacing: { line: 360 },
      tabStops: [{ type: TabStopType.LEFT, position: 5000 }],
      children: [new TextRun({ text: 'Руководитель\t_____________ / ', font: FONT, size: 28 }), new TextRun({ text: '[И. О. Фамилия]', font: FONT, size: 28, highlight: Y }), new TextRun({ text: ' /', font: FONT, size: 28 })],
    }),
    ...blank(1),
    new Paragraph({
      spacing: { line: 360 },
      tabStops: [{ type: TabStopType.LEFT, position: 5000 }],
      children: [new TextRun({ text: 'Задание принял к исполнению\t_____________ / С. Д. Любимова /', font: FONT, size: 28 })],
    }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}
