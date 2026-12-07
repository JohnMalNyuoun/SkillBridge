const User = require('../models/Users');
const Organisation = require('../models/Organisation');
const { error } = require('../utils/apiResponse');

const isCurriculumManager = async (req, res, next) => {
  try {
    if (req.user?.role === 'organisation') {
      const organisation = await Organisation.findById(req.user.id)
        .select('isActive status');

      if (!organisation || !organisation.isActive || organisation.status !== 'approved') {
        return error(res, 403, 'Your organisation is not active and approved.');
      }

      req.organizationId = organisation._id;
      req.curriculumActor = {
        _id: organisation._id,
        role: 'organisation'
      };
      return next();
    }

    const user = await User.findById(req.user?.id)
      .select('role createdByOrg isSuspended isActive');

    if (!user || !['org_admin', 'staff'].includes(user.role)) {
      return error(res, 403, 'Access denied. Organisation curriculum managers only.');
    }

    if (user.isSuspended || user.isActive === false) {
      return error(res, 403, 'Your account is not active.');
    }

    if (!user.createdByOrg) {
      return error(res, 403, 'Your account is not associated with an organisation.');
    }

    const organisation = await Organisation.findById(user.createdByOrg)
      .select('isActive status');

    if (!organisation || !organisation.isActive || organisation.status !== 'approved') {
      return error(res, 403, 'Your organisation is not active and approved.');
    }

    req.organizationId = organisation._id;
    req.curriculumActor = {
      _id: user._id,
      role: user.role,
      createdByOrg: user.createdByOrg
    };
    return next();
  } catch (err) {
    return error(res, 500, 'Unable to verify curriculum management access.');
  }
};

module.exports = { isCurriculumManager };
