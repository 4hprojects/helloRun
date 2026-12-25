'use strict';

const { formatAdminDateTime, renderServerError } = require('./_shared');
const { getIntegrationHealth } = require('../../services/provider-monitoring.service');

exports.renderIntegrations = async (_req, res) => {
  try {
    return res.render('admin/integrations', {
      title: 'Connected Apps - HelloRun Admin',
      health: await getIntegrationHealth(),
      formatDateTime: formatAdminDateTime
    });
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while loading connected app health.');
  }
};
