// src/routes/organizer.routes.js
// Barrel router — assembles all organiser sub-routers
const express = require('express');
const router = express.Router();
const onsiteOperationsRoutes = require('./organiser/onsite-operations');
const onsitePageRoutes = require('./organiser/onsite-pages');
const qrAndDashboardRoutes = require('./organiser/qr-and-dashboard');
const dashboardRoutes = require('./organiser/dashboard');
const eventCreationRoutes = require('./organiser/event-creation');
const eventManagementRoutes = require('./organiser/event-management');
const registrantsRoutes = require('./organiser/registrants');
const registrantSubmissionsRoutes = require('./organiser/registrant-submissions');
const waitlistRoutes = require('./organiser/waitlist');
const transferRoutes = require('./organiser/transfers');
const reviewRoutes = require('./organiser/review');
const activityEvidenceRoutes = require('./organiser/activity-evidence');
const profileRoutes = require('./organiser/profile');
const coOrganizerRoutes = require('./organiser/co-organizers');
const annotatorManagementRoutes = require('./organiser/annotators');
const raceBibRoutes = require('./race-bib.routes');

// /organizer has no page of its own; articles and bookmarks link to it.
router.get('/', (_req, res) => res.redirect('/organizer/dashboard'));

router.use('/', onsiteOperationsRoutes);
router.use('/', onsitePageRoutes);
router.use('/', qrAndDashboardRoutes);
router.use('/', dashboardRoutes);
router.use('/', eventCreationRoutes);
router.use('/', eventManagementRoutes);
router.use('/', registrantsRoutes);
router.use('/', registrantSubmissionsRoutes);
router.use('/', waitlistRoutes);
router.use('/', transferRoutes);
router.use('/', reviewRoutes);
router.use('/', activityEvidenceRoutes);
router.use('/', profileRoutes);
router.use('/', coOrganizerRoutes);
router.use('/', annotatorManagementRoutes);
router.use('/', raceBibRoutes);

module.exports = router;
