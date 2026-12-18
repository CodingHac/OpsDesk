function errorHandler(error, _req, res, _next) {
  const statusCode =
    Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600
      ? error.statusCode
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 600
        ? error.status
        : 500;

  const message = error.expose === true ? error.message : 'Internal server error';

  res.status(statusCode).json({
    status: 'error',
    message,
  });
}

module.exports = errorHandler;
