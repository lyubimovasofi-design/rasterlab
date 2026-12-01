/** Ошибка с HTTP-статусом, перехватывается централизованным обработчиком. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }

  static badRequest(msg = 'Некорректный запрос', details) { return new HttpError(400, msg, details); }
  static unauthorized(msg = 'Требуется авторизация') { return new HttpError(401, msg); }
  static forbidden(msg = 'Недостаточно прав') { return new HttpError(403, msg); }
  static notFound(msg = 'Не найдено') { return new HttpError(404, msg); }
  static conflict(msg = 'Конфликт данных') { return new HttpError(409, msg); }
}
