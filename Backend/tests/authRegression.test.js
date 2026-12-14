const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/Users');
const Organisation = require('../models/Organisation');
const { loginYouth } = require('../controllers/auth/youthAuth');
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

test('email/password login keeps returning the existing SkillBridge session shape', async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindOne = User.findOne;
  const secret = 'auth-regression-test-secret';
  process.env.JWT_SECRET = secret;

  const password = 'existing-password';
  const user = {
    _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    fullName: 'Existing Youth',
    email: 'existing@example.com',
    password: await bcrypt.hash(password, 4),
    photo: null,
    communityType: 'refugee',
    role: 'youth',
    isVerified: true,
    isActive: true,
    loginCount: 0,
    async save() {}
  };
  User.findOne = async () => user;

  try {
    const response = makeResponse();
    await loginYouth({ body: { email: user.email, password } }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.user.id, user._id);
    assert.equal(response.body.data.user.role, 'youth');
    assert.equal(jwt.verify(response.body.data.token, secret).id, user._id);
    assert.equal(jwt.verify(response.body.data.token, secret).tokenVersion, 0);
  } finally {
    User.findOne = originalFindOne;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});

test('existing Bearer JWTs still pass protected-route authentication', async () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const secret = 'auth-regression-test-secret';
  process.env.JWT_SECRET = secret;
  User.findById = () => ({
    select: async () => ({
      role: 'youth',
      isActive: true,
      isSuspended: false,
      tokenVersion: 0
    })
  });

  try {
    const token = jwt.sign({ id: 'aaaaaaaaaaaaaaaaaaaaaaaa', role: 'youth' }, secret);
    const request = { headers: { authorization: `Bearer ${token}` } };
    const response = makeResponse();
    let nextCalled = false;

    await protect(request, response, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(request.user.id, 'aaaaaaaaaaaaaaaaaaaaaaaa');
  } finally {
    User.findById = originalFindById;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});

test('protected requests use current account existence, status, role, and token version', async (t) => {
  const originalSecret = process.env.JWT_SECRET;
  const originalUserFindById = User.findById;
  const originalOrganisationFindById = Organisation.findById;
  const secret = 'auth-regression-test-secret';
  process.env.JWT_SECRET = secret;

  const authorize = async ({ role = 'youth', tokenVersion, account }) => {
    User.findById = () => ({
      select: async () => account
    });
    Organisation.findById = () => ({
      select: async () => account
    });

    const claims = { id: 'aaaaaaaaaaaaaaaaaaaaaaaa', role };
    if (tokenVersion !== undefined) claims.tokenVersion = tokenVersion;
    const request = {
      headers: { authorization: `Bearer ${jwt.sign(claims, secret)}` }
    };
    const response = makeResponse();
    let nextCalled = false;
    await protect(request, response, () => {
      nextCalled = true;
    });
    return { response, nextCalled };
  };

  try {
    await t.test('active legacy account tokens remain valid at version zero', async () => {
      const { response, nextCalled } = await authorize({
        account: { role: 'youth', isActive: true, isSuspended: false, tokenVersion: 0 }
      });
      assert.equal(nextCalled, true);
      assert.equal(response.statusCode, null);
    });

    await t.test('inactive account is denied', async () => {
      const { response, nextCalled } = await authorize({
        account: { role: 'youth', isActive: false, isSuspended: false, tokenVersion: 0 }
      });
      assert.equal(nextCalled, false);
      assert.equal(response.statusCode, 403);
    });

    await t.test('suspended account is denied', async () => {
      const { response, nextCalled } = await authorize({
        account: { role: 'youth', isActive: true, isSuspended: true, tokenVersion: 0 }
      });
      assert.equal(nextCalled, false);
      assert.equal(response.statusCode, 403);
    });

    await t.test('deleted account with a previously valid token is denied', async () => {
      const { response, nextCalled } = await authorize({ account: null });
      assert.equal(nextCalled, false);
      assert.equal(response.statusCode, 401);
    });

    await t.test('changed account role invalidates the old role token', async () => {
      const { response, nextCalled } = await authorize({
        role: 'youth',
        account: { role: 'admin', isActive: true, isSuspended: false, tokenVersion: 0 }
      });
      assert.equal(nextCalled, false);
      assert.equal(response.statusCode, 401);
    });

    await t.test('old token version remains invalid after reactivation', async () => {
      const { response, nextCalled } = await authorize({
        tokenVersion: 0,
        account: { role: 'youth', isActive: true, isSuspended: false, tokenVersion: 1 }
      });
      assert.equal(nextCalled, false);
      assert.equal(response.statusCode, 401);
    });

    await t.test('approved active organization token is authorized', async () => {
      const { response, nextCalled } = await authorize({
        role: 'organisation',
        account: { role: 'organisation', isActive: true, status: 'approved', tokenVersion: 0 }
      });
      assert.equal(nextCalled, true);
      assert.equal(response.statusCode, null);
    });

    await t.test('suspended organization token is denied', async () => {
      const { response, nextCalled } = await authorize({
        role: 'organisation',
        account: { role: 'organisation', isActive: false, status: 'suspended', tokenVersion: 0 }
      });
      assert.equal(nextCalled, false);
      assert.equal(response.statusCode, 403);
    });
  } finally {
    User.findById = originalUserFindById;
    Organisation.findById = originalOrganisationFindById;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
