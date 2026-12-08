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

module.exports = { success, error };