/**
 * Consistent API response helpers for all Lambda functions.
 */

export interface ApiResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key, X-Requested-With, X-Tracking-Ref',
  'Access-Control-Expose-Headers': 'Idempotency-Key, X-Tracking-Ref',
};

export function success(data: any, statusCode = 200): ApiResponse {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: true,
      data,
      timestamp: new Date().toISOString(),
    }),
  };
}

export function created(data: any): ApiResponse {
  return success(data, 201);
}

export function error(message: string, statusCode = 400, details?: any): ApiResponse {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      success: false,
      error: {
        message,
        details,
      },
      timestamp: new Date().toISOString(),
    }),
  };
}

export function notFound(message = 'Resource not found'): ApiResponse {
  return error(message, 404);
}

export function unauthorized(message = 'Unauthorized'): ApiResponse {
  return error(message, 401);
}

export function forbidden(message = 'Forbidden'): ApiResponse {
  return error(message, 403);
}

export function validationError(errors: any): ApiResponse {
  return error('Validation failed', 422, errors);
}

export function conflict(message: string): ApiResponse {
  return error(message, 409);
}

export function tooMany(message = 'Too many requests. Please try again later.'): ApiResponse {
  return error(message, 429);
}

export function serverError(message = 'Internal server error'): ApiResponse {
  return error(message, 500);
}

/**
 * Parse the JSON body from an API Gateway event.
 */
export function parseBody(event: any): any {
  if (!event.body) return null;
  try {
    return typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
  } catch {
    return null;
  }
}

/**
 * Extract path parameters from the event.
 */
export function getPathParam(event: any, param: string): string | null {
  return event.pathParameters?.[param] || null;
}

/**
 * Extract query parameters from the event.
 */
export function getQueryParams(event: any): Record<string, string> {
  return event.queryStringParameters || {};
}

/**
 * Extract the idempotency key from the event headers.
 */
export function getIdempotencyKey(event: any): string | null {
  return event.headers?.['Idempotency-Key'] || event.headers?.['idempotency-key'] || null;
}