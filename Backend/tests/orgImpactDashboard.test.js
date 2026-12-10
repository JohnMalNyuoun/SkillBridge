const test = require('node:test');
const assert = require('node:assert/strict');
const Application = require('../models/Application');
const Course = require('../models/course');
const { getImpactDashboard } = require('../controllers/organisation/impact');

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

test('impact dashboard counts unique accepted learners separately from enrollment records', async () => {
  const organizationId = '507f1f77bcf86cd799439011';
  const originalCourseCount = Course.countDocuments;
  const originalApplicationCount = Application.countDocuments;
  const originalApplicationFind = Application.find;
  const countFilters = [];

  Course.countDocuments = async (filter) => {
    assert.equal(String(filter.organisation), organizationId);
    if (filter.status === 'published') return 2;
    if (filter.status === 'closed') return 1;
    return 4;
  };
  Application.countDocuments = async (filter) => {
    assert.equal(String(filter.organisation), organizationId);
    countFilters.push(filter);
    if (filter.completionStatus === 'completed') return 2;
    if (filter.completionStatus === 'dropped_out') return 1;
    if (filter.outcomeSubmitted) return 2;
    if (filter.status === 'accepted') return 3;
    return 5;
  };
  Application.find = (filter) => {
    assert.deepEqual(filter, { organisation: organizationId, status: 'accepted' });
    return {
      select(fields) {
        assert.equal(fields, 'youth');
        return this;
      },
      populate(path, fields) {
        assert.equal(path, 'youth');
        assert.equal(fields, 'communityType gender');
        return this;
      },
      lean: async () => [
        { youth: { _id: 'learner-a', communityType: 'refugee', gender: 'female' } },
        { youth: { _id: 'learner-a', communityType: 'refugee', gender: 'female' } },
        { youth: { _id: 'learner-b', communityType: 'host_community', gender: 'male' } }
      ]
    };
  };

  const response = makeResponse();
  try {
    await getImpactDashboard({ user: { id: organizationId } }, response);
  } finally {
    Course.countDocuments = originalCourseCount;
    Application.countDocuments = originalApplicationCount;
    Application.find = originalApplicationFind;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.applications.total, 5);
  assert.equal(response.body.data.applications.accepted, 3);
  assert.equal(response.body.data.beneficiaries.reached, 2);
  assert.deepEqual(response.body.data.demographics, {
    refugee: 1,
    hostCommunity: 1,
    female: 1,
    male: 1
  });
  assert.ok(countFilters.some((filter) => filter.status === 'accepted' && filter.completionStatus === 'completed'));
});
