// src/middleware/errorHandler.js
import {logger} from '../utils/logger.js';

const sanitizeBody = (body) => {
  if (!body) return body;

  const clone = { ...body };

  if (clone.password) clone.password = '***';
  if (clone.token) clone.token = '***';

  return clone;
};

export const errorHandler = (err, req, res, next) => {
  logger.error(`Error: ${err.message}`, {
    url: req.originalUrl,
    method: req.method,
    body: sanitizeBody(req.body),
    stack: err.stack
  });

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
  } 
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } 
  else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }
  else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource ID';
  }

  const errorResponse = {
    success: false,
    message:
      process.env.NODE_ENV === 'production'
        ? 'Something went wrong'
        : message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  };

  res.status(statusCode).json(errorResponse);
};
