export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  // Handle Prisma unique constraint violations gracefully
  if (err && err.code === 'P2002') {
    return res.status(409).json({
      error: 'A record with this unique value already exists.',
      code: 'DUPLICATE_RECORD',
    });
  }

  // Handle Prisma record not found
  if (err && err.code === 'P2025') {
    return res.status(404).json({
      error: 'Requested record was not found.',
      code: 'NOT_FOUND',
    });
  }

  // Handle Zod errors
  if (err && err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation failed.',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  const statusCode = err?.statusCode || 500;
  const code = err?.code || 'INTERNAL_ERROR';
  const message = statusCode >= 500 && process.env.NODE_ENV === 'production'
    ? 'An unexpected server error occurred.'
    : err?.message || 'An unexpected server error occurred.';

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
  }

  const payload = { error: message, code };
  if (err?.details) payload.details = err.details;

  return res.status(statusCode).json(payload);
}
