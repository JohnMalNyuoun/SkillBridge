const jwt = require('jsonwebtoken');

const generateToken = (id, role, expiresIn = '30d', sessionId, tokenVersion = 0) => {
  const payload = {
    id,
    role,
    tokenVersion,
    ...(sessionId ? { sid: String(sessionId) } : {})
  };
  return jwt.sign(
    payload,
    process.env.JWT_SECRET,
    { expiresIn }
  );
};

module.exports = generateToken;