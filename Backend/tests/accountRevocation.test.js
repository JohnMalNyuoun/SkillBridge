const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const RefreshSession = require('../models/RefreshSession');
const User = require('../models/Users');
const { deactivateUser } = require('../controllers/admin/users');
const { protect } = require('../middleware/auth');

const makeResponse = () => ({
  statusCode: null,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

test('administrator deactivation revokes sessions and rejects the existing access token', async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const originalUpdateMany = RefreshSession.updateMany;
  process.env.JWT_SECRET = 'account-revocation-test-secret';
  const user = {
    _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    role: 'youth',
    isActive: true,
    isSuspended: false,
    tokenVersion: 0,
    async save() {}
  };
  const existingToken = jwt.sign({
    id: user._id,
    role: user.role,
    tokenVersion: 0
  }, process.env.JWT_SECRET);
  let revokedFilter;

  User.findById = async () => user;
  RefreshSession.updateMany = async (filter) => {
    revokedFilter = filter;
    return { modifiedCount: 1 };
  };

  try {
    const deactivationResponse = makeResponse();
    await deactivateUser({ params: { id: user._id } }, deactivationResponse);

    assert.equal(deactivationResponse.statusCode, 200);
    assert.equal(user.isActive, false);
    assert.equal(user.tokenVersion, 1);
    assert.deepEqual(revokedFilter, {
      accountId: user._id,
      accountModel: 'User',
      revokedAt: null
    });

    User.findById = () => ({
      select: async () => user
    });
    const authResponse = makeResponse();
    let nextCalled = false;
    await protect({
      headers: { authorization: `Bearer ${existingToken}` }
    }, authResponse, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(authResponse.statusCode, 403);
  } finally {
    User.findById = originalFindById;
    RefreshSession.updateMany = originalUpdateMany;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
