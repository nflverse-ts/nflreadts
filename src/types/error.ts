export enum ErrorCode {
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',
  REQUEST_ABORTED = 'REQUEST_ABORTED',
  DATA_NOT_FOUND = 'DATA_NOT_FOUND',
  INVALID_DATA = 'INVALID_DATA',
  INVALID_SEASON = 'INVALID_SEASON',
  INVALID_WEEK = 'INVALID_WEEK',
  INVALID_TEAM = 'INVALID_TEAM',
  INVALID_PARAMETER = 'INVALID_PARAMETER',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export class NflReadError extends Error {
  public readonly code: ErrorCode;
  public readonly context: Record<string, unknown>;

  constructor(
    message: string,
    code: ErrorCode = ErrorCode.UNKNOWN_ERROR,
    context?: Record<string, unknown>,
    cause?: Error
  ) {
    super(message, cause ? { cause } : undefined);
    this.name = 'NflReadError';
    this.code = code;
    this.context = context ?? {};

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, new.target);
    }
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
      stack: this.stack,
    };
  }
}

export class NetworkError extends NflReadError {
  constructor(message: string, context?: Record<string, unknown>, cause?: Error) {
    super(message, ErrorCode.NETWORK_ERROR, context, cause);
    this.name = 'NetworkError';
  }
}

export class TimeoutError extends NflReadError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.TIMEOUT, context);
    this.name = 'TimeoutError';
  }
}

export class RequestAbortedError extends NflReadError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.REQUEST_ABORTED, context);
    this.name = 'RequestAbortedError';
  }
}

export class DataNotFoundError extends NflReadError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.DATA_NOT_FOUND, context);
    this.name = 'DataNotFoundError';
  }
}

export class InvalidDataError extends NflReadError {
  constructor(message: string, context?: Record<string, unknown>, cause?: Error) {
    super(message, ErrorCode.INVALID_DATA, context, cause);
    this.name = 'InvalidDataError';
  }
}

export class ValidationError extends NflReadError {
  constructor(message: string, code: ErrorCode, context?: Record<string, unknown>) {
    super(message, code, context);
    this.name = 'ValidationError';
  }
}

export type Result<T, E = NflReadError> = { ok: true; value: T } | { ok: false; error: E };

export function Ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function Err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function isOk<T, E>(result: Result<T, E>): result is { ok: true; value: T } {
  return result.ok;
}

export function isErr<T, E>(result: Result<T, E>): result is { ok: false; error: E } {
  return !result.ok;
}

export function unwrap<T, E extends Error>(result: Result<T, E>): T {
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}

export function unwrapOr<T, E>(result: Result<T, E>, defaultValue: T): T {
  return result.ok ? result.value : defaultValue;
}

export function mapResult<T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> {
  return result.ok ? Ok(fn(result.value)) : result;
}

export function mapError<T, E, F>(result: Result<T, E>, fn: (error: E) => F): Result<T, F> {
  return result.ok ? result : Err(fn(result.error));
}

export function toNflReadError(error: unknown): NflReadError {
  if (error instanceof NflReadError) {
    return error;
  }
  if (error instanceof Error) {
    return new NflReadError(error.message, ErrorCode.UNKNOWN_ERROR, undefined, error);
  }
  return new NflReadError(String(error), ErrorCode.UNKNOWN_ERROR);
}
