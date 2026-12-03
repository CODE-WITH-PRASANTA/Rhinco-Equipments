const mongoose = require('mongoose');

/**
 * Classifies Express, Mongoose, Multer, JSON, and JWT errors into a clear
 * `{ statusCode, code, message, reason, details }` structure so callers know
 * both WHAT failed and WHY it happened.
 */
const normalizeBackendError = (err) => {
  if (!err) {
    return {
      statusCode: 500,
      code: 'UNKNOWN_SERVER_ERROR',
      message: 'An unknown server error occurred.',
      reason: 'The server encountered an unexpected failure with no error details.',
    };
  }

  // Malformed JSON payload from express.json()
  if (err.type === 'entity.parse.failed') {
    return {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Invalid JSON payload received.',
      reason: 'The request body has invalid JSON syntax and could not be parsed by the server.',
    };
  }

  // Payload exceeded express body-parser limit
  if (err.type === 'entity.too.large') {
    return {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload size exceeds server limit.',
      reason: 'The submitted data or embedded media is larger than the 100 MB request limit.',
    };
  }

  // Multer upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return {
      statusCode: 413,
      code: 'LIMIT_FILE_SIZE',
      message: 'Uploaded file exceeds the allowed size limit.',
      reason: 'Images must be 5 MB or less and documents must be 10 MB or less.',
    };
  }

  if (err.name === 'MulterError') {
    return {
      statusCode: 400,
      code: err.code || 'UPLOAD_ERROR',
      message: 'File upload could not be processed.',
      reason: err.message || 'Check file field name, count, and supported format.',
    };
  }

  // Mongoose invalid ObjectId (e.g. /api/products/bad-id when queried by _id)
  if (err.name === 'CastError') {
    return {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid value for "${err.path}".`,
      reason: `The value "${err.value}" is not a valid ${err.kind || 'identifier'} format.`,
    };
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError' && err.errors) {
    const details = {};
    const messages = Object.entries(err.errors).map(([field, fieldErr]) => {
      details[field] = fieldErr.message;
      return `${field}: ${fieldErr.message}`;
    });
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Submitted data failed validation.',
      reason: messages.join('; '),
      details,
    };
  }

  // MongoDB duplicate unique index error
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    const values = Object.values(err.keyValue || {});
    return {
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
      message: `Duplicate value for ${fields.join(', ') || 'unique field'}.`,
      reason: `A record with ${fields.join(', ') || 'that value'} (${values.join(', ')}) already exists in the database.`,
      details: err.keyValue,
    };
  }

  // JWT authentication errors
  if (err.name === 'TokenExpiredError') {
    return {
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
      message: 'Your authentication session has expired.',
      reason: 'Please sign in again to obtain a fresh access token.',
    };
  }

  if (err.name === 'JsonWebTokenError') {
    return {
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Authentication token is invalid.',
      reason: err.message || 'The provided authorization token could not be verified.',
    };
  }

  // Database connectivity errors
  if (
    err.name === 'MongooseServerSelectionError' ||
    err.name === 'MongoNetworkError' ||
    mongoose.connection.readyState !== 1
  ) {
    return {
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database connection is currently unavailable.',
      reason: err.message || 'MongoDB could not be reached. Verify that the MongoDB service is running.',
    };
  }

  return {
    statusCode: err.statusCode || err.status || 500,
    code: err.code || 'INTERNAL_SERVER_ERROR',
    message: err.message || 'Internal server error.',
    reason:
      err.reason ||
      'An unexpected error occurred on the server while handling this request.',
    details: err.details,
  };
};

const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    code: 'ENDPOINT_NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    reason: 'No matching route is registered on the server for this HTTP method and URL path.',
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  });
};

const errorHandler = (err, req, res, next) => {
  const normalized = normalizeBackendError(err);
  console.error(
    `[API ERROR] ${req.method} ${req.originalUrl} -> ${normalized.statusCode} (${normalized.code}): ${normalized.message} | Why: ${normalized.reason}`
  );
  if (normalized.statusCode >= 500 && err?.stack) {
    console.error(err.stack);
  }

  if (res.headersSent) {
    return next(err);
  }

  res.status(normalized.statusCode).json({
    success: false,
    code: normalized.code,
    message: normalized.message,
    reason: normalized.reason,
    ...(normalized.details ? { details: normalized.details } : {}),
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Helper for controller catch blocks so Mongoose validation, cast, duplicate-key,
 * and connectivity errors return consistent structured status + message + reason.
 */
const sendControllerError = (res, err, fallbackMessage = 'Request failed') => {
  const normalized = normalizeBackendError(err);
  const message =
    normalized.statusCode === 500 && err?.message
      ? err.message
      : normalized.message || fallbackMessage;

  return res.status(normalized.statusCode).json({
    success: false,
    code: normalized.code,
    message,
    reason: normalized.reason,
    ...(normalized.details ? { details: normalized.details } : {}),
  });
};

const registerProcessErrorHandlers = () => {
  process.on('unhandledRejection', (reason) => {
    console.error('[UNHANDLED PROMISE REJECTION]', reason);
  });

  process.on('uncaughtException', (err) => {
    console.error('[UNCAUGHT EXCEPTION]', err?.stack || err);
  });
};

module.exports = {
  normalizeBackendError,
  notFoundHandler,
  errorHandler,
  sendControllerError,
  registerProcessErrorHandlers,
};
