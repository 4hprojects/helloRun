'use strict';

module.exports = {
  ...require('./admin/users.controller'),
  ...require('./admin/applications.controller'),
  ...require('./admin/events.controller'),
  ...require('./admin/badges.controller'),
  ...require('./admin/integrations.controller'),
  ...require('./admin/submissions.controller'),
  ...require('./admin/running-groups.controller'),
  ...require('./admin/active-quest.controller'),
  ...require('./admin/policy.controller'),
};
