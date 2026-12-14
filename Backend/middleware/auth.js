const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { error } = require('../utils/apiResponse');
const User = require('../models/Users');
const Organisation = require('../models/Organisation');

const userRoles = new Set(['youth', 'trainee', 'staff', 'org_admin', 'admin']);
const accountModels = {
  organisation: Organisation,
  user: User
};

const notSuspended = async (req, res, next) => {
  if (!req.user || (!userRoles.has(req.user.role) && req.user.role !== 'organisation')) {
    return error(res, 401, 'Not authorized, token failed');
  }

  try {
    const accountModel = req.user.role === 'organisation' ? 'organisation' : 'user';
    const Model = accountModels[accountModel];
    const selectedFields = accountModel === 'organisation'
      ? 'role isActive status tokenVersion'
      : 'role isActive isSuspended tokenVersion';
    const account = await Model.findById(req.user.id).select(selectedFields);

    if (!account) {
      return error(res, 401, 'Not authorized, account no longer exists');
    }

    if (account.isActive === false) {
      return error(res, 403, 'Your account has been deactivated.');
    }

    if (accountModel === 'user' && account.isSuspended === true) {
      return error(res, 403, 'Your account has been suspended.');
    }

    if (accountModel === 'organisation' && account.status !== 'approved') {
      return error(res, 403, 'Your organisation is not active and approved.');
    }

    const tokenVersion = req.user.tokenVersion === undefined ? 0 : req.user.tokenVersion;
    const currentTokenVersion = account.tokenVersion === undefined ? 0 : account.tokenVersion;
    if (
      account.role !== req.user.role
      || !Number.isSafeInteger(tokenVersion)
      || tokenVersion < 0
      || tokenVersion !== currentTokenVersion
    ) {
      return error(res, 401, 'Not authorized, token is no longer valid');
    }

    return next();
  } catch (err) {
    return error(res, 500, 'Unable to verify account status.');
  }
};

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return error(res, 401, 'Not authorized, no token');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (
      !decoded
      || typeof decoded.id !== 'string'
      || !mongoose.isObjectIdOrHexString(decoded.id)
      || (!userRoles.has(decoded.role) && decoded.role !== 'organisation')
    ) {
      return error(res, 401, 'Not authorized, token failed');
    }
    req.user = decoded;
    return notSuspended(req, res, next);
  } catch (err) {
    return error(res, 401, 'Not authorized, token failed');
  }
};

module.exports = { protect, notSuspended };