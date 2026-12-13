export interface FieldError { field: string; message: string }

export class HttpError extends Error {
  readonly status: number;
  readonly details?: Record<string, string[]>;
  readonly headers?: Record<string, string>;
  readonly expose: boolean;

  constructor(
    status: number,
    message: string,
    details?: Record<string, string[]>,
    headers?: Record<string, string>,
    expose: boolean = true,
  ) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.details = details;
    this.headers = headers;
    this.expose = expose;
  }
}

export class ValidationError extends HttpError {
  constructor(errors: FieldError[]) {
    super(
      400,
      "Validation failed",
      Object.fromEntries(errors.map((e): [string, string[]] => [e.field, [e.message]])),
    );
  }
}

export const unauthorized = (message = "Authentication required", headers?: Record<string, string>) =>
  new HttpError(401, message, undefined, headers ?? { "WWW-Authenticate": "Bearer" });
export const forbidden = (message = "Insufficient permissions") => new HttpError(403, message);
export const notFound = (message = "Not Found") => new HttpError(404, message);
