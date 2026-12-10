export class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'HttpError';
  }
}

export const badRequest = (message: string): HttpError => new HttpError(400, message);
export const unauthorized = (message = 'Спочатку увійдіть у систему'): HttpError =>
  new HttpError(401, message);
export const forbidden = (message = 'Доступ заборонено'): HttpError =>
  new HttpError(403, message);
export const notFound = (message = 'Ресурс не знайдено'): HttpError =>
  new HttpError(404, message);
export const conflict = (message: string): HttpError => new HttpError(409, message);

