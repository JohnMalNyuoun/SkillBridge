const success = (res, statusCode, message, data = null) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

const error = (res, statusCode, message, data = null) => {
  const payload = {
    success: false,
    message
  };
  if (data !== null) payload.data = data;
  return res.status(statusCode).json(payload);
};

const safeServerError = (res, err, fallbackMessage) => {
  if (err?.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    return error(res, err.statusCode, err.message);
  }
  return error(res, 500, fallbackMessage);
};

module.exports = { success, error, safeServerError };