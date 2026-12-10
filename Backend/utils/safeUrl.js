const isSafeHttpsUrl = (value) => {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return (
      url.protocol === 'https:'
      && !url.username
      && !url.password
      && Boolean(url.hostname)
    );
  } catch (err) {
    return false;
  }
};

const validateOptionalHttpsUrl = (value, fieldName) => {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !isSafeHttpsUrl(value)) {
    return `${fieldName} must be a valid HTTPS URL without embedded credentials.`;
  }
  return null;
};

module.exports = { isSafeHttpsUrl, validateOptionalHttpsUrl };
