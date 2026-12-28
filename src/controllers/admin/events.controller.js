'use strict';

const {
  mongoose, User, OrganiserApplication, Registration, Submission, Event, Blog, BlogComment, BlogReport,
  logger, uploadService, publishEvent, recordCriticalAuditEventInBackground, communicationService,
  ADMIN_EVENT_STATUSES,
  normalizeAdminEventFilters, buildAdminEventQuery, getEventCountsById, formatEventStatusLabel,
  getAdminPageMessage, renderServerError, findAdminEventOrNull, getPublishReadinessErrors,
  getAdminEventRedirect, buildAdminRedirect, buildEventDetailsHtml,
  getCreateEventFormData, getCreateEventFormDataFromEvent, getEventReadinessChecklist,
  getEventReviewSummary, validateCreateEventForm, applyEventFormData,
  countries, DEFAULT_WAIVER_TEMPLATE, formatAdminShortDate, formatAdminDateTime,
  getRequestIpAddress, getRequestUserAgent,
  verifyAdminDeletionPassword, getTestDataCounts, purgeTestData, isFullAdminTier
  , escapeRegex
} = require('./_shared');
const eventPackageImages = require('../../services/event-package-images.service');
const {
  buildCsvContent,
  buildMultiSheetXlsxBuffer,
  buildExportFilename
} = require('../../utils/tabular-export');
const {
  PROMOTION_DELIVERY_TRACKING_CAP,
  hydrateSelectedPromotionRecipients,
  resolveAdminPromotionRecipients,
  isCampaignStalled
} = require('../../services/event-promotion.service');
const promotionQueue = require('../../services/promotion-queue.service');
const { getDateKey } = require('../../services/email-budget.service');
const {
  normalizeAdminEventsReturnTo,
  appendAdminEditMessage
} = require('../../utils/admin-event-return');
const RunningGroup = require('../../models/RunningGroup');
const {
  inviteCoOrganizer,
  cancelOrRevoke,
  resendInvitation,
  listEventTeamSummary,
  getCoOrganizerErrorMessage
} = require('../../services/event-co-organizer.service');

function getAdminEditReturnContext(req, eventId) {
  const returnTo = normalizeAdminEventsReturnTo(req.body?.returnTo || req.query?.returnTo);
  return {
    returnTo,
    backHref: returnTo || `/admin/events/${eventId}`
  };
}

function buildAdminEditViewData({ req, event, formData, errors = {}, message = null }) {
  const returnContext = getAdminEditReturnContext(req, event._id);
  return {
    title: `Admin Edit Event - ${event.title}`,
    pageHeading: `Edit ${event.title}`,
    pageDescription: 'Update event details, media, schedule, rules, and waiver as an admin.',
    user: event.organizerId || null,
    event,
    errors,
    formData,
    readinessChecklist: getEventReadinessChecklist(formData),
    reviewSummary: getEventReviewSummary(formData),
    countries,
    defaultWaiverTemplate: DEFAULT_WAIVER_TEMPLATE,
    message,
    formAction: `/admin/events/${event._id}/edit`,
    backHref: returnContext.backHref,
    returnTo: returnContext.returnTo,
    mediaRemovePath: `/admin/events/${event._id}/media/remove`,
    isAdminEdit: true
  };
}

function getAdminEventTeamRedirect(eventId, type, message) {
  const query = new URLSearchParams({
    type,
    msg: String(message || '').slice(0, 240),
    eventTeam: '1'
  });
  return `/admin/events/${eventId}?${query.toString()}#event-team`;
}

// SECTION: Event Management
// ═══════════════════════════════════════════════════════════

exports.listEvents = async (req, res) => {
  try {
    const filters = normalizeAdminEventFilters(req.query);
    const isAll = filters.perPage === 'all';
    const limit = isAll ? 0 : Number(filters.perPage || 25);
    const skip = isAll ? 0 : (filters.page - 1) * limit;
    const query = buildAdminEventQuery(filters);
    if (filters.q) {
      const safePattern = new RegExp(String(filters.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const organizerMatches = await User.find({
        $or: [
          { email: safePattern },
          { firstName: safePattern },
          { lastName: safePattern }
        ]
      }).select('_id').limit(50).lean();
      if (organizerMatches.length) {
        query.$or = query.$or || [];
        query.$or.push({ organizerId: { $in: organizerMatches.map((item) => item._id) } });
      }
    }
    const sort = filters.status || filters.deleted
      ? { updatedAt: -1, createdAt: -1 }
      : { status: 1, submittedForReviewAt: 1, updatedAt: -1 };

    const eventQuery = Event.find(query)
      .populate('organizerId', 'firstName lastName email')
      .sort(sort);
    if (!isAll) {
      eventQuery.skip(skip).limit(limit);
    }

    const [totalEvents, events, statusCounts, testDataCount] = await Promise.all([
      Event.countDocuments(query),
      eventQuery.lean(),
      Event.aggregate([
        { $match: { isDeleted: { $ne: true } } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      Event.countDocuments({ isTestData: true })
    ]);
    const testDataCascadeCounts = filters.testData ? await getTestDataCounts() : null;
    const viewer = await User.findById(req.session.userId).select('adminTier').lean();

    const eventIds = events.map((event) => event._id);
    const counts = await getEventCountsById(eventIds);
    const statusCountMap = new Map(statusCounts.map((item) => [String(item._id), Number(item.count || 0)]));
    const eventRows = events.map((event) => {
      const itemCounts = counts.get(String(event._id)) || { registrations: 0, submissions: 0 };
      return {
        ...event,
        statusLabel: formatEventStatusLabel(event.status),
        organizerName: [event.organizerId?.firstName, event.organizerId?.lastName].filter(Boolean).join(' ').trim() || event.organiserName || 'N/A',
        organizerEmail: event.organizerId?.email || 'N/A',
        registrationsCount: itemCounts.registrations,
        submissionsCount: itemCounts.submissions
      };
    });

    return res.render('admin/events-list', {
      title: 'Event Management - HelloRun Admin',
      message: getAdminPageMessage(req.query),
      filters,
      events: eventRows,
      pagination: {
        page: filters.page,
        totalPages: isAll ? 1 : Math.max(1, Math.ceil(totalEvents / limit)),
        totalEvents
      },
      statusCounts: {
        pendingReview: statusCountMap.get('pending_review') || 0,
        draft: statusCountMap.get('draft') || 0,
        published: statusCountMap.get('published') || 0,
        archived: statusCountMap.get('archived') || 0
      },
      testDataCount,
      testDataCascadeCounts,
      viewerIsFullAdmin: isFullAdminTier(viewer)
    });
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while loading admin events.');
  }
};

exports.viewEvent = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id, true);
    if (!event) {
      return res.status(404).render('error', {
        title: '404 - Event Not Found',
        status: 404,
        message: 'The requested event does not exist.'
      });
    }
    const [counts, viewer, teamMembers] = await Promise.all([
      getEventCountsById([event._id]),
      User.findById(req.session.userId).select('adminTier').lean(),
      listEventTeamSummary(event._id)
    ]);
    const itemCounts = counts.get(String(event._id)) || { registrations: 0, submissions: 0 };
    const readinessErrors = event.status === 'pending_review' ? getPublishReadinessErrors(event) : [];
    const pageMessage = getAdminPageMessage(req.query);
    const isEventTeamMessage = String(req.query.eventTeam || '') === '1';
    return res.render('admin/event-detail', {
      title: `Event Management - ${event.title}`,
      event,
      counts: itemCounts,
      readinessErrors,
      statusLabel: formatEventStatusLabel(event.status),
      eventDetailsHtml: buildEventDetailsHtml(event.eventDetailsMarkdown || ''),
      viewerIsFullAdmin: isFullAdminTier(viewer),
      teamMembers,
      message: isEventTeamMessage ? null : pageMessage,
      teamMessage: isEventTeamMessage ? pageMessage : null
    });
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while loading the admin event detail.');
  }
};

exports.inviteEventCoOrganizer = async (req, res) => {
  const eventId = req.params.id;
  try {
    const result = await inviteCoOrganizer({
      eventId,
      email: req.body.email,
      invitedBy: req.session.userId,
      actorRole: 'admin'
    });
    const name = [result.user.firstName, result.user.lastName].filter(Boolean).join(' ') || result.user.email;
    return res.redirect(getAdminEventTeamRedirect(eventId, 'success', `Invitation sent to ${name}.`));
  } catch (error) {
    logger.error('Admin co-organizer invitation failed:', { eventId, error: error?.message || String(error) });
    return res.redirect(getAdminEventTeamRedirect(eventId, 'error', getCoOrganizerErrorMessage(error)));
  }
};

exports.manageEventCoOrganizer = async (req, res) => {
  const eventId = req.params.id;
  const action = String(req.params.action || '');
  if (!['cancel', 'revoke', 'resend'].includes(action)) {
    return res.redirect(getAdminEventTeamRedirect(eventId, 'error', 'Invalid co-organizer action.'));
  }
  try {
    if (action === 'resend') {
      await resendInvitation({
        eventId,
        membershipId: req.params.membershipId,
        actorId: req.session.userId,
        actorRole: 'admin'
      });
    } else {
      await cancelOrRevoke({
        eventId,
        membershipId: req.params.membershipId,
        actorId: req.session.userId,
        actorRole: 'admin',
        action
      });
    }
    const message = action === 'cancel'
      ? 'Invitation cancelled.'
      : action === 'resend'
        ? 'Invitation resent.'
        : 'Co-organizer access removed.';
    return res.redirect(getAdminEventTeamRedirect(eventId, 'success', message));
  } catch (error) {
    logger.error('Admin co-organizer action failed:', { eventId, action, error: error?.message || String(error) });
    return res.redirect(getAdminEventTeamRedirect(eventId, 'error', getCoOrganizerErrorMessage(error)));
  }
};

exports.renderEditEvent = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id, true);
    if (!event || event.isDeleted) {
      return res.status(404).render('error', {
        title: '404 - Event Not Found',
        status: 404,
        message: 'The requested event does not exist or has been deleted.'
      });
    }
    const formData = getCreateEventFormDataFromEvent(event);
    return res.render('organizer/edit-event', buildAdminEditViewData({
      req,
      event,
      formData,
      message: getAdminPageMessage(req.query)
    }));
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while loading the admin event editor.');
  }
};

exports.updateEvent = async (req, res) => {
  const uploadedKeys = [];
  try {
    const event = await findAdminEventOrNull(req.params.id, true);
    if (!event || event.isDeleted) {
      return res.status(404).render('error', {
        title: '404 - Event Not Found',
        status: 404,
        message: 'The requested event does not exist or has been deleted.'
      });
    }
    const actor = await User.findById(req.session.userId);
    const formData = getCreateEventFormData(req.body, { existingEvent: event });
    const isActiveQuestEdition = event.seriesKey === 'active-quest';
    const overrideReason = String(req.body.adminNotes || '').trim();
    if (isActiveQuestEdition && (!actor || actor.role !== 'admin' || !isFullAdminTier(actor))) {
      return res.status(403).render('error', {
        title: 'Full Admin Required',
        status: 403,
        message: 'Active Quest edition changes require full admin access.'
      });
    }
    if (isActiveQuestEdition && overrideReason.length < 8) {
      return res.status(400).render('organizer/edit-event', buildAdminEditViewData({
        req,
        event,
        formData,
        errors: { adminNotes: 'Explain this Active Quest override in at least 8 characters.' }
      }));
    }
    const incomingPaymentQrFile = req.files?.paymentQrImageFile?.[0] || null;
    if (incomingPaymentQrFile && formData.feeMode === 'paid' && !formData.paymentQrImageUrl) {
      formData.paymentQrImageUrl = 'https://pending-upload.local/payment-qr.png';
    }
    if (formData.removePaymentQrImage && !incomingPaymentQrFile) {
      formData.paymentQrImageUrl = '';
      formData.paymentQrImageKey = '';
    }
    const isDraftSubmitForReview = event.status === 'draft' && req.body.actionType === 'publish';
    formData.actionType = isDraftSubmitForReview || event.status === 'published' || event.status === 'pending_review'
      ? 'publish'
      : 'draft';

    if (req.uploadError) {
      return res.status(400).render('organizer/edit-event', buildAdminEditViewData({
        req,
        event,
        formData,
        errors: { bannerImageUrl: req.uploadError }
      }));
    }

    const validationErrors = validateCreateEventForm(formData);
    if (Object.keys(validationErrors).length) {
      return res.status(400).render('organizer/edit-event', buildAdminEditViewData({
        req,
        event,
        formData,
        errors: validationErrors
      }));
    }

    const bannerImageFile = req.files?.bannerImageFile?.[0] || null;
    const logoFile = req.files?.logoFile?.[0] || null;
    const posterImageFile = req.files?.posterImageFile?.[0] || null;
    const paymentQrImageFile = incomingPaymentQrFile;
    const galleryImageFiles = req.files?.galleryImageFiles || [];
    const previousPackageImages = (event.registrationPackages || []).map((item) => ({ imageUrl: item.imageUrl || '' }));
    eventPackageImages.restrictPackageImageUrls(formData.registrationPackages, event.registrationPackages);
    const packageImageFiles = eventPackageImages.getPackageImageFilesForPackages(req.files, formData.registrationPackages);
    const hasPackageImageFiles = Object.keys(packageImageFiles).length > 0;
    if (bannerImageFile || logoFile || posterImageFile || paymentQrImageFile || galleryImageFiles.length || hasPackageImageFiles) {
      const uploadedBranding = await uploadService.uploadEventBrandingToR2({
        userId: actor?._id || event.organizerId?._id || event.organizerId,
        slug: event.slug,
        bannerImageFile: bannerImageFile || undefined,
        logoFile: logoFile || undefined,
        posterImageFile: posterImageFile || undefined,
        paymentQrImageFile: paymentQrImageFile || undefined,
        galleryImageFiles: galleryImageFiles.length ? galleryImageFiles : undefined,
        packageImageFiles: hasPackageImageFiles ? packageImageFiles : undefined
      });
      if (uploadedBranding.banner) {
        uploadedKeys.push(uploadedBranding.banner.key);
        formData.bannerImageUrl = uploadedBranding.banner.url;
      }
      if (uploadedBranding.logo) {
        uploadedKeys.push(uploadedBranding.logo.key);
        formData.logoUrl = uploadedBranding.logo.url;
      }
      if (uploadedBranding.poster) {
        uploadedKeys.push(uploadedBranding.poster.key);
        formData.posterImageUrl = uploadedBranding.poster.url;
      }
      if (uploadedBranding.paymentQr) {
        uploadedKeys.push(uploadedBranding.paymentQr.key);
        formData.paymentQrImageUrl = uploadedBranding.paymentQr.url;
        formData.paymentQrImageKey = uploadedBranding.paymentQr.key;
      }
      if (Array.isArray(uploadedBranding.gallery) && uploadedBranding.gallery.length) {
        uploadedKeys.push(...uploadedBranding.gallery.map((item) => item.key));
        formData.galleryImageUrls = Array.from(new Set([...(formData.galleryImageUrls || []), ...uploadedBranding.gallery.map((item) => item.url)]));
      }
      uploadedKeys.push(...eventPackageImages.applyUploadedPackageImages(
        formData.registrationPackages,
        uploadedBranding.packageImages
      ));
    }

    applyEventFormData(event, formData, actor || event.organizerId);
    if (isDraftSubmitForReview) {
      event.status = 'pending_review';
      event.submittedForReviewAt = new Date();
    }
    if (isActiveQuestEdition) {
      event.seriesAdminOverrides.push({
        actorUserId: actor._id,
        reason: overrideReason,
        effectiveAt: new Date(),
        changes: {
          source: 'admin_event_editor',
          submittedFields: Object.keys(req.body || {})
            .filter((key) => !['_csrf', 'adminNotes'].includes(key))
            .sort()
        }
      });
    }
    event.adminNotes = String(req.body.adminNotes || event.adminNotes || '').trim().slice(0, 1000);
    await event.save();
    const replacedPackageImageKeys = eventPackageImages.getReplacedPackageImageKeys(
      previousPackageImages,
      event.registrationPackages,
      uploadService.extractObjectKeyFromPublicUrl
    );
    if (replacedPackageImageKeys.length) await uploadService.deleteObjects(replacedPackageImageKeys);
    if (isActiveQuestEdition) {
      recordCriticalAuditEventInBackground({
        actorMongoUserId: actor._id,
        action: 'active_quest.edition_overridden',
        targetType: 'event',
        targetId: String(event._id),
        statusFrom: event.status,
        statusTo: event.status,
        notes: overrideReason
      });
    }
    const returnContext = getAdminEditReturnContext(req, event._id);
    const successMessage = isDraftSubmitForReview ? 'Event submitted for review.' : 'Event updated.';
    return res.redirect(returnContext.returnTo
      ? appendAdminEditMessage(returnContext.returnTo, 'success', successMessage)
      : getAdminEventRedirect(event._id, 'success', successMessage));
  } catch (error) {
    if (uploadedKeys.length) await uploadService.deleteObjects(uploadedKeys);
    return renderServerError(res, error, 'An error occurred while updating the admin event.');
  }
};

exports.toggleEventSitemapExclusion = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found.' });
    if (event.isTestData) {
      return res.redirect(getAdminEventRedirect(event._id, 'error', 'Test data events cannot have their sitemap status changed.'));
    }
    event.excludeFromSitemap = req.body.excludeFromSitemap === '1';
    await event.save();
    const msg = event.excludeFromSitemap ? 'Event excluded from sitemap.' : 'Event re-included in sitemap.';
    return res.redirect(getAdminEventRedirect(event._id, 'success', msg));
  } catch (error) {
    return renderServerError(res, error, 'Unable to update sitemap exclusion.');
  }
};

exports.approveEvent = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found.' });
    if (event.status !== 'pending_review') {
      return res.status(409).json({ success: false, message: 'Only pending review events can be approved.' });
    }
    // Saving the event can depopulate organizerId. Retain the populated recipient
    // before publication so the approval communication is not silently skipped.
    const organizer = event.organizerId;
    const viewer = await User.findById(req.session.userId).select('role adminTier').lean();
    try {
      await publishEvent(event, {
        approvalSource: 'admin',
        actorUserId: req.session.userId,
        approvalNote: req.body?.approvalNote,
        ipAddress: getRequestIpAddress(req),
        userAgent: getRequestUserAgent(req),
        actorIsFullAdmin: viewer?.role === 'admin' && isFullAdminTier(viewer)
      });
    } catch (error) {
      if (Array.isArray(error.readinessErrors) && error.readinessErrors.length) {
        return res.status(400).json({ success: false, message: error.readinessErrors[0], errors: error.readinessErrors });
      }
      throw error;
    }
    if (organizer?.email) {
      const appUrl = String(process.env.APP_URL || '').replace(/\/+$/, '');
      const eventUrl = appUrl && event.slug ? `${appUrl}/events/${event.slug}` : '';
      const approvalNote = String(req.body?.approvalNote || '').trim().slice(0, 500);
      try {
        await communicationService.notify('event.published', {
          notification: {
            userId: organizer._id,
            type: 'event_published',
            title: 'Event published',
            message: `${event.title} has been approved and published.`,
            href: `/organizer/events/${event._id}`,
            metadata: {
              eventId: String(event._id),
              eventSlug: event.slug || '',
              approvalNote
            }
          },
          email: {
            to: organizer.email,
            recipientUserId: organizer._id,
            firstName: organizer.firstName || 'Organizer',
            eventTitle: event.title,
            eventUrl,
            approvalNote,
            metadata: {
              eventId: String(event._id),
              eventSlug: event.slug || ''
            }
          }
        });
      } catch (notifyError) {
        logger.error('Event published communication failed:', {
          eventId: String(event._id),
          error: notifyError?.message || String(notifyError)
        });
      }
    }
    return res.json({ success: true, message: 'Event approved and published.' });
  } catch (error) {
    logger.error('approveEvent error:', error);
    return res.status(500).json({ success: false, message: 'Failed to approve event.' });
  }
};

exports.archiveEvent = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found.' });
    const reason = String(req.body.reason || req.body.archiveReason || '').trim();
    if (reason.length < 8) return res.status(400).json({ success: false, message: 'Archive reason must be at least 8 characters.' });
    if (event.status === 'archived') return res.status(409).json({ success: false, message: 'Event is already archived.' });
    const previousStatus = event.status;
    event.status = 'archived';
    event.archivedAt = new Date();
    event.archivedBy = req.session.userId;
    event.archiveReason = reason.slice(0, 500);
    await event.save();
    recordCriticalAuditEventInBackground({
      actorMongoUserId: req.session.userId,
      action: 'event.archived',
      targetType: 'event',
      targetId: String(event._id),
      statusFrom: previousStatus,
      statusTo: 'archived',
      notes: event.archiveReason,
      ipAddress: getRequestIpAddress(req),
      userAgent: getRequestUserAgent(req),
      occurredAt: event.archivedAt
    });
    return res.json({ success: true, message: 'Event archived.' });
  } catch (error) {
    logger.error('archiveEvent error:', error);
    return res.status(500).json({ success: false, message: 'Failed to archive event.' });
  }
};

exports.deleteEvent = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: 'Event not found.' });
    const passwordResult = await verifyAdminDeletionPassword(req);
    if (!passwordResult.ok) return res.status(passwordResult.status).json({ success: false, message: passwordResult.message });
    const reason = String(req.body.reason || req.body.deleteReason || '').trim();
    if (reason.length < 8) return res.status(400).json({ success: false, message: 'Delete reason must be at least 8 characters.' });
    const previousStatus = event.isDeleted ? 'deleted' : event.status;
    event.isDeleted = true;
    event.deletedAt = new Date();
    event.deletedBy = req.session.userId;
    event.deleteReason = reason.slice(0, 500);
    await event.save();
    recordCriticalAuditEventInBackground({
      actorMongoUserId: req.session.userId,
      action: 'event.deleted',
      targetType: 'event',
      targetId: String(event._id),
      statusFrom: previousStatus,
      statusTo: 'deleted',
      notes: event.deleteReason,
      ipAddress: getRequestIpAddress(req),
      userAgent: getRequestUserAgent(req),
      occurredAt: event.deletedAt
    });
    return res.json({ success: true, message: 'Event soft-deleted.' });
  } catch (error) {
    logger.error('deleteEvent error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete event.' });
  }
};

exports.bulkDeleteEvents = async (req, res) => {
  try {
    const passwordResult = await verifyAdminDeletionPassword(req);
    if (!passwordResult.ok) return res.status(passwordResult.status).json({ success: false, message: passwordResult.message });
    const rawIds = [].concat(req.body?.eventIds || []).flatMap((v) => String(v || '').split(','));
    const eventIds = Array.from(new Set(
      rawIds.map((v) => v.trim()).filter((v) => mongoose.Types.ObjectId.isValid(v))
    ));
    if (!eventIds.length) {
      return res.status(400).json({ success: false, message: 'No valid event IDs provided.' });
    }
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 8) {
      return res.status(400).json({ success: false, message: 'Delete reason must be at least 8 characters.' });
    }
    const events = await Event.find({ _id: { $in: eventIds }, isDeleted: { $ne: true } });
    if (!events.length) {
      return res.status(404).json({ success: false, message: 'No eligible events found (they may already be deleted).' });
    }
    const now = new Date();
    const deletedIds = [];
    for (const event of events) {
      const previousStatus = event.status;
      event.isDeleted = true;
      event.deletedAt = now;
      event.deletedBy = req.session.userId;
      event.deleteReason = reason.slice(0, 500);
      await event.save();
      deletedIds.push(String(event._id));
      recordCriticalAuditEventInBackground({
        actorMongoUserId: req.session.userId,
        action: 'event.deleted',
        targetType: 'event',
        targetId: String(event._id),
        statusFrom: previousStatus,
        statusTo: 'deleted',
        notes: event.deleteReason,
        ipAddress: getRequestIpAddress(req),
        userAgent: getRequestUserAgent(req),
        occurredAt: now
      });
    }
    return res.json({ success: true, message: `${deletedIds.length} event${deletedIds.length === 1 ? '' : 's'} soft-deleted.`, deletedCount: deletedIds.length });
  } catch (error) {
    logger.error('bulkDeleteEvents error:', error);
    return res.status(500).json({ success: false, message: 'Failed to bulk-delete events.' });
  }
};

exports.purgeTestData = async (req, res) => {
  try {
    const passwordResult = await verifyAdminDeletionPassword(req);
    if (!passwordResult.ok) return res.status(passwordResult.status).json({ success: false, message: passwordResult.message });
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 8) {
      return res.status(400).json({ success: false, message: 'Purge reason must be at least 8 characters.' });
    }
    const confirmation = String(req.body?.confirmation || '').trim().toUpperCase();
    if (confirmation !== 'PURGE') {
      return res.status(400).json({ success: false, message: 'Type PURGE to confirm this action.' });
    }
    const summary = await purgeTestData({
      actorUserId: req.session.userId,
      ipAddress: getRequestIpAddress(req),
      userAgent: getRequestUserAgent(req)
    });
    if (!summary.eventsDeleted) {
      return res.json({ success: true, message: 'No test-data events found to purge.', ...summary });
    }
    return res.json({
      success: true,
      message: `Permanently deleted ${summary.eventsDeleted} test-data event${summary.eventsDeleted === 1 ? '' : 's'} and everything linked to them.`,
      ...summary
    });
  } catch (error) {
    logger.error('purgeTestData error:', error);
    return res.status(500).json({ success: false, message: 'Failed to purge test data.' });
  }
};

exports.removeEventMedia = async (req, res) => {
  try {
    const event = await findAdminEventOrNull(req.params.id, true);
    if (!event || event.isDeleted) return res.status(404).json({ success: false, message: 'Event not found.' });
    const kind = String(req.body.kind || '').trim();
    const keysToDelete = [];
    if (kind === 'logo' && event.logoUrl) {
      const key = uploadService.extractObjectKeyFromPublicUrl(event.logoUrl);
      if (key) keysToDelete.push(key);
      event.logoUrl = '';
    } else if (kind === 'banner' && event.bannerImageUrl) {
      const key = uploadService.extractObjectKeyFromPublicUrl(event.bannerImageUrl);
      if (key) keysToDelete.push(key);
      event.bannerImageUrl = '';
    } else if (kind === 'poster' && event.posterImageUrl) {
      const key = uploadService.extractObjectKeyFromPublicUrl(event.posterImageUrl);
      if (key) keysToDelete.push(key);
      event.posterImageUrl = '';
    } else if (kind === 'paymentQr' && event.paymentQrImageUrl) {
      const key = event.paymentQrImageKey || uploadService.extractObjectKeyFromPublicUrl(event.paymentQrImageUrl);
      if (key) keysToDelete.push(key);
      event.paymentQrImageUrl = '';
      event.paymentQrImageKey = '';
    } else if (kind === 'gallery') {
      const url = String(req.body.url || '').trim();
      const current = Array.isArray(event.galleryImageUrls) ? event.galleryImageUrls : [];
      const targets = req.body.all === '1' ? current : current.filter((item) => item === url);
      for (const item of targets) {
        const key = uploadService.extractObjectKeyFromPublicUrl(item);
        if (key) keysToDelete.push(key);
      }
      event.galleryImageUrls = req.body.all === '1' ? [] : current.filter((item) => item !== url);
    } else {
      return res.status(400).json({ success: false, message: 'Invalid media kind.' });
    }
    await event.save();
    if (keysToDelete.length) await uploadService.deleteObjects(keysToDelete);
    return res.json({ success: true });
  } catch (error) {
    logger.error('removeEventMedia error:', error);
    return res.status(500).json({ success: false, message: 'Failed to remove media.' });
  }
};

exports.analyticsPage = async (req, res) => {
  try {
    const { getPlatformAnalytics } = require('../../services/platform-analytics.service');
    const VALID_RANGES = ['7d', '30d', '90d', '365d'];
    const range = VALID_RANGES.includes(req.query.range) ? req.query.range : '365d';
    const rangeDays = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 };
    const since = new Date(Date.now() - rangeDays[range] * 24 * 60 * 60 * 1000);
    const analytics = await getPlatformAnalytics({ since });
    return res.render('admin/analytics', {
      title: 'Platform Analytics - HelloRun Admin',
      analytics,
      range,
      message: getAdminPageMessage(req.query)
    });
  } catch (error) {
    return renderServerError(res, error, 'Unable to load platform analytics.');
  }
};

// SECTION: Analytics Export (CSV/XLSX)
// ═══════════════════════════════════════════════════════════

const ANALYTICS_EXPORT_RANGES = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 };

function formatAnalyticsValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return value;
}

function flattenAnalyticsSections(analytics, prefix = '') {
  const sections = [];
  if (!analytics || typeof analytics !== 'object') return sections;

  const scalarRows = [];
  for (const [key, value] of Object.entries(analytics)) {
    const label = prefix ? `${prefix}.${key}` : key;
    if (value === null || value === undefined) {
      continue;
    } else if (Array.isArray(value)) {
      if (!value.length) {
        sections.push({ sectionName: label, headers: ['Value'], rows: [] });
        continue;
      }
      if (value[0] && typeof value[0] === 'object') {
        const headerSet = new Set();
        value.forEach((item) => Object.keys(item).forEach((k) => headerSet.add(k)));
        const headers = Array.from(headerSet);
        const rows = value.map((item) => headers.map((h) => formatAnalyticsValue(item[h])));
        sections.push({ sectionName: label, headers, rows });
      } else {
        sections.push({ sectionName: label, headers: ['Value'], rows: value.map((v) => [formatAnalyticsValue(v)]) });
      }
    } else if (typeof value === 'object') {
      sections.push(...flattenAnalyticsSections(value, label));
    } else {
      scalarRows.push([key, formatAnalyticsValue(value)]);
    }
  }
  if (scalarRows.length) {
    sections.unshift({ sectionName: prefix || 'summary', headers: ['Metric', 'Value'], rows: scalarRows });
  }
  return sections;
}

function sanitizeAnalyticsSheetName(name, usedNames) {
  let safe = String(name || 'Sheet').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet';
  let candidate = safe;
  let suffix = 2;
  while (usedNames.has(candidate)) {
    candidate = `${safe.slice(0, 28)}-${suffix}`;
    suffix += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

async function getAnalyticsForExport(req) {
  const { getPlatformAnalytics } = require('../../services/platform-analytics.service');
  const range = ANALYTICS_EXPORT_RANGES[req.query.range] ? req.query.range : '365d';
  const since = new Date(Date.now() - ANALYTICS_EXPORT_RANGES[range] * 24 * 60 * 60 * 1000);
  const analytics = await getPlatformAnalytics({ since });
  return { range, sections: flattenAnalyticsSections(analytics || {}) };
}

exports.exportAnalyticsCsv = async (req, res) => {
  try {
    const { range, sections } = await getAnalyticsForExport(req);
    const csvBlocks = sections.map((section) => {
      const header = `=== ${section.sectionName} ===`;
      const body = buildCsvContent(section.headers, section.rows);
      return `${header}\n${body}`;
    });
    const csvContent = csvBlocks.join('\n\n');
    const filename = buildExportFilename(`analytics-${range}`, 'csv');

    recordCriticalAuditEventInBackground({
      actorMongoUserId: req.session.userId,
      action: 'admin.analytics_exported',
      targetType: 'analytics',
      targetId: `admin.analytics.${range}`,
      notes: `CSV analytics export generated for range ${range}.`,
      ipAddress: getRequestIpAddress(req),
      userAgent: getRequestUserAgent(req),
      occurredAt: new Date()
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while exporting platform analytics.');
  }
};

exports.exportAnalyticsXlsx = async (req, res) => {
  try {
    const { range, sections } = await getAnalyticsForExport(req);
    const usedNames = new Set();
    const sheets = sections.map((section) => ({
      sheetName: sanitizeAnalyticsSheetName(section.sectionName, usedNames),
      headers: section.headers,
      rows: section.rows
    }));
    const buffer = await buildMultiSheetXlsxBuffer({ sheets });
    const filename = buildExportFilename(`analytics-${range}`, 'xlsx');

    recordCriticalAuditEventInBackground({
      actorMongoUserId: req.session.userId,
      action: 'admin.analytics_exported',
      targetType: 'analytics',
      targetId: `admin.analytics.${range}`,
      notes: `XLSX analytics export generated for range ${range}.`,
      ipAddress: getRequestIpAddress(req),
      userAgent: getRequestUserAgent(req),
      occurredAt: new Date()
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(buffer);
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while exporting platform analytics.');
  }
};

function facetCount(doc, key) {
  return (doc && doc[key] && doc[key][0] && doc[key][0].count) || 0;
}

exports.dashboard = async (req, res) => {
  try {
    const [
      totalUsers,
      openBlogReports,
      [organiserApplicationFacets],
      [blogFacets],
      [blogCommentFacets],
      [eventFacets],
      [registrationFacets],
      [submissionFacets],
      pendingApplicationQueue,
      draftEventQueue
    ] =
      await Promise.all([
        User.countDocuments(),
        BlogReport.countDocuments({ status: 'open' }),
        OrganiserApplication.aggregate([
          {
            $facet: {
              total: [{ $count: 'count' }],
              pending: [{ $match: { status: 'pending' } }, { $count: 'count' }],
              approved: [{ $match: { status: 'approved' } }, { $count: 'count' }],
              rejected: [{ $match: { status: 'rejected' } }, { $count: 'count' }]
            }
          }
        ]),
        Blog.aggregate([
          { $match: { isDeleted: { $ne: true } } },
          {
            $facet: {
              total: [{ $count: 'count' }],
              pending: [{ $match: { status: 'pending' } }, { $count: 'count' }],
              published: [{ $match: { status: 'published' } }, { $count: 'count' }],
              rejected: [{ $match: { status: 'rejected' } }, { $count: 'count' }],
              archived: [{ $match: { status: 'archived' } }, { $count: 'count' }]
            }
          }
        ]),
        BlogComment.aggregate([
          {
            $facet: {
              total: [{ $match: { isDeleted: { $ne: true } } }, { $count: 'count' }],
              removed: [{ $match: { status: 'removed' } }, { $count: 'count' }]
            }
          }
        ]),
        Event.aggregate([
          { $match: { isDeleted: { $ne: true } } },
          {
            $facet: {
              total: [{ $count: 'count' }],
              draft: [{ $match: { status: 'draft' } }, { $count: 'count' }],
              pendingReview: [{ $match: { status: 'pending_review' } }, { $count: 'count' }],
              published: [{ $match: { status: 'published' } }, { $count: 'count' }]
            }
          }
        ]),
        Registration.aggregate([
          {
            $facet: {
              total: [{ $count: 'count' }],
              pendingPayment: [{ $match: { paymentStatus: 'proof_submitted' } }, { $count: 'count' }]
            }
          }
        ]),
        Submission.aggregate([
          {
            $facet: {
              total: [{ $count: 'count' }],
              approved: [{ $match: { status: 'approved' } }, { $count: 'count' }],
              submitted: [{ $match: { status: 'submitted' } }, { $count: 'count' }]
            }
          }
        ]),
        OrganiserApplication.find({ status: { $in: ['pending', 'under_review'] } })
          .populate('userId', 'firstName lastName email')
          .sort({ submittedAt: 1 })
          .limit(8)
          .lean(),
        Event.find({ status: { $in: ['draft', 'pending_review'] }, isDeleted: { $ne: true } })
          .populate('organizerId', 'firstName lastName email')
          .sort({ updatedAt: -1, createdAt: -1 })
          .limit(8)
          .select('title status updatedAt createdAt eventStartAt organizerId')
          .lean()
      ]);

    const totalApplications = facetCount(organiserApplicationFacets, 'total');
    const pendingApplications = facetCount(organiserApplicationFacets, 'pending');
    const approvedApplications = facetCount(organiserApplicationFacets, 'approved');
    const rejectedApplications = facetCount(organiserApplicationFacets, 'rejected');

    const totalBlogs = facetCount(blogFacets, 'total');
    const pendingBlogs = facetCount(blogFacets, 'pending');
    const publishedBlogs = facetCount(blogFacets, 'published');
    const rejectedBlogs = facetCount(blogFacets, 'rejected');
    const archivedBlogs = facetCount(blogFacets, 'archived');

    const totalBlogComments = facetCount(blogCommentFacets, 'total');
    const removedBlogComments = facetCount(blogCommentFacets, 'removed');

    const totalEvents = facetCount(eventFacets, 'total');
    const draftEvents = facetCount(eventFacets, 'draft');
    const pendingEventReviews = facetCount(eventFacets, 'pendingReview');
    const publishedEvents = facetCount(eventFacets, 'published');

    const totalRegistrations = facetCount(registrationFacets, 'total');
    const pendingPaymentReviews = facetCount(registrationFacets, 'pendingPayment');

    const totalSubmissions = facetCount(submissionFacets, 'total');
    const approvedSubmissions = facetCount(submissionFacets, 'approved');
    const pendingResultReviews = facetCount(submissionFacets, 'submitted');

    const pendingApplicationsList = pendingApplicationQueue.map((application) => ({
      id: String(application._id),
      applicationId: application.applicationId || 'N/A',
      businessName: application.businessName || 'N/A',
      status: application.status || 'pending',
      submittedAt: application.submittedAt || application.createdAt || null,
      applicantName: [application.userId?.firstName, application.userId?.lastName].filter(Boolean).join(' ').trim() || 'N/A',
      applicantEmail: application.userId?.email || 'N/A'
    }));
    const draftEventsList = draftEventQueue.map((event) => ({
      id: String(event._id),
      title: event.title || 'Untitled event',
      status: event.status || 'draft',
      updatedAt: event.updatedAt || event.createdAt || null,
      eventStartAt: event.eventStartAt || null,
      organizerName: [event.organizerId?.firstName, event.organizerId?.lastName].filter(Boolean).join(' ').trim() || 'N/A',
      organizerEmail: event.organizerId?.email || 'N/A',
      actionLabel: event.status === 'pending_review' ? 'Review' : 'Open',
      actionHref: `/admin/events/${event._id}`
    }));

    return res.render('admin/dashboard', {
      title: 'Admin Dashboard - HelloRun',
      stats: {
        totalUsers,
        totalApplications,
        pendingApplications,
        approvedApplications,
        rejectedApplications,
        totalBlogs,
        pendingBlogs,
        publishedBlogs,
        rejectedBlogs,
        archivedBlogs,
        openBlogReports,
        totalBlogComments,
        removedBlogComments,
        totalEvents,
        draftEvents,
        pendingEventReviews,
        publishedEvents,
        totalRegistrations,
        pendingPaymentReviews,
        pendingPaymentReviewHref: pendingPaymentReviews > 0 ? '/admin/reviews?type=payments' : '',
        totalSubmissions,
        approvedSubmissions,
        pendingResultReviews
      },
      pendingApplicationsList,
      draftEventsList
    });
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while loading the admin dashboard.');
  }
};

exports.universalSearch = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const results = { users: [], events: [], applications: [], submissions: [], runningGroups: [] };
    if (q.length >= 2) {
      const pattern = new RegExp(escapeRegex(q), 'i');
      const objectIdQuery = require('mongoose').Types.ObjectId.isValid(q) ? [{ _id: q }] : [];
      [results.users, results.events, results.applications, results.submissions, results.runningGroups] = await Promise.all([
        User.find({ $or: [...objectIdQuery, { email: pattern }, { firstName: pattern }, { lastName: pattern }] }).select('firstName lastName email role accountStatus').limit(12).lean(),
        Event.find({ $or: [...objectIdQuery, { title: pattern }, { slug: pattern }] }).select('title slug status organizerId updatedAt').populate('organizerId', 'email firstName lastName').limit(12).lean(),
        OrganiserApplication.find({ $or: [...objectIdQuery, { applicationId: pattern }, { businessName: pattern }, { contactEmail: pattern }] }).select('applicationId businessName status userId submittedAt').populate('userId', 'email firstName lastName').limit(12).lean(),
        Submission.find({ $or: [...objectIdQuery, { status: pattern }] }).select('status runnerId eventId registrationId submittedAt').populate('runnerId', 'email firstName lastName').populate('eventId', 'title').limit(12).lean(),
        RunningGroup.find({ $or: [...objectIdQuery, { name: pattern }, { slug: pattern }, { description: pattern }] })
          .select('name slug memberCount isActive createdBy updatedAt')
          .populate('createdBy', 'email firstName lastName')
          .limit(12)
          .lean()
      ]);
    }
    return res.render('admin/search', { title: 'Admin Search - HelloRun', q, results });
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while searching platform records.');
  }
};

exports.userCaseView = async (req, res) => {
  try {
    if (!require('mongoose').Types.ObjectId.isValid(req.params.id)) return res.status(404).render('error', { title: 'Case not found', status: 404, message: 'The case subject is unavailable.' });
    const subject = await User.findById(req.params.id).select('firstName lastName email role accountStatus organizerStatus createdAt updatedAt').lean();
    if (!subject) return res.status(404).render('error', { title: 'Case not found', status: 404, message: 'The case subject is unavailable.' });
    const [registrations, submissions, applications, events] = await Promise.all([
      Registration.find({ userId: subject._id }).select('confirmationCode status paymentStatus eventId registeredAt').populate('eventId', 'title').sort({ registeredAt: -1 }).limit(20).lean(),
      Submission.find({ runnerId: subject._id }).select('status eventId registrationId submittedAt reviewedAt rejectionReason').populate('eventId', 'title').sort({ submittedAt: -1 }).limit(20).lean(),
      OrganiserApplication.find({ userId: subject._id }).select('applicationId businessName status submittedAt reviewedAt rejectionReason').sort({ submittedAt: -1 }).limit(10).lean(),
      Event.find({ organizerId: subject._id, isDeleted: { $ne: true } }).select('title status updatedAt').sort({ updatedAt: -1 }).limit(20).lean()
    ]);
    return res.render('admin/user-case', { title: 'Admin Case - HelloRun', subject, registrations, submissions, applications, events });
  } catch (error) {
    return renderServerError(res, error, 'An error occurred while loading the admin case.');
  }
};

// ═══════════════════════════════════════════════════════════
// SECTION: Event Promotion (Admin)
// ═══════════════════════════════════════════════════════════

const LIVE_PROMOTION_MAX_IDS = 20;

const PROMOTION_AUDIENCES = ['previous_participants', 'non_participants', 'all_runners', 'selected_emails'];

// Covers the pause between two sends and the moment before a new campaign's first send.
function isQueueCampaignSending(campaign, now) {
  if (campaign.status !== 'scheduled') return false;
  const lastActivity = new Date(campaign.lastProgressAt || campaign.createdAt || 0);
  return now - lastActivity < 15000;
}

function serializeLivePromotionCampaign(campaign, now = new Date(), estimate = null) {
  const organiser = campaign.organizerId && typeof campaign.organizerId === 'object' ? campaign.organizerId : null;
  const deliveries = campaign.deliveries || [];
  const isCancelled = campaign.status === 'cancelled';
  return {
    id: String(campaign._id),
    eventTitle: campaign.eventId?.title || 'Event',
    organiserName: organiser ? `${organiser.firstName || ''} ${organiser.lastName || ''}`.trim() : '',
    audience: campaign.audience,
    source: campaign.source || 'manual',
    adminTriggered: Boolean(campaign.adminTriggered),
    status: campaign.status,
    stopReason: campaign.stopReason || '',
    stalled: isCampaignStalled(campaign, now),
    isSending: isQueueCampaignSending(campaign, now),
    waitingCount: campaign.status === 'scheduled' ? promotionQueue.countWaiting(campaign) : 0,
    finishText: estimate?.finishDateKey ? promotionQueue.formatPromotionDate(estimate.finishDateKey) : '',
    selectedCount: Number(campaign.selectedCount || campaign.recipientCount || 0),
    processedCount: Number(campaign.processedCount || 0),
    sentCount: Number(campaign.sentCount || 0),
    failedCount: Number(campaign.failedCount || 0),
    skippedCount: Number(campaign.skippedCount || 0) + Number(campaign.suppressedCount || 0),
    queuedCount: Number(campaign.queuedCount || 0),
    lastProgressAt: campaign.lastProgressAt || null,
    completedAt: campaign.completedAt || null,
    deliveryListTruncated: Boolean(campaign.deliveryListTruncated) || deliveries.length > PROMOTION_DELIVERY_TRACKING_CAP,
    deliveries: deliveries.slice(0, PROMOTION_DELIVERY_TRACKING_CAP).map((d) => ({
      email: d.email,
      status: isCancelled && d.status === 'pending' ? 'cancelled' : d.status,
      reason: d.reason || ''
    }))
  };
}

async function resolveQueueablePromotionRecipients({ event, audience, selectedEmails }) {
  const selected = audience === 'selected_emails' ? await hydrateSelectedPromotionRecipients(selectedEmails) : null;
  const eligible = selected ? selected.recipients : await resolveAdminPromotionRecipients({ event, audience });
  const recipients = await promotionQueue.excludeQueuedRecipients({ eventId: event._id, recipients: eligible });
  return { selected, recipients, alreadyQueuedCount: eligible.length - recipients.length };
}

// Counts all provider email by UTC day, unlike the promotion limit, which uses Manila days.
async function getPlatformEmailUsage() {
  const DailyEmailUsage = require('../../models/DailyEmailUsage');
  const usage = await DailyEmailUsage.findOne({ dateKey: getDateKey(), provider: 'resend' }).lean();
  return { platformSent: Number(usage?.sentCount || 0), platformLimit: Number(usage?.totalLimit ?? 100) };
}

exports.promotePage = async (req, res) => {
  try {
    const EventPromotion = require('../../models/EventPromotion');

    const [events, recentCampaigns, platformUsage, liveCampaigns, viewer, queue] = await Promise.all([
      Event.find({ isDeleted: { $ne: true }, status: { $ne: 'archived' } })
        .select('_id title slug status organizerId organizerDisplayName')
        .sort({ updatedAt: -1 })
        .limit(200)
        .lean(),
      EventPromotion.find({})
        .select('-deliveries.email -deliveries.firstName -deliveries.userId')
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('eventId', 'title')
        .populate('organizerId', 'firstName lastName')
        .lean(),
      getPlatformEmailUsage(),
      EventPromotion.find({ status: { $in: ['sending', 'scheduled'] } }).select('_id').sort({ createdAt: -1 }).limit(LIVE_PROMOTION_MAX_IDS).lean(),
      User.findById(req.session.userId).select('adminTier').lean(),
      promotionQueue.getPromotionQueueOverview()
    ]);

    const liveCampaignIds = new Set(liveCampaigns.map((c) => String(c._id)));
    const requestedCampaignId = String(req.query.campaign || '');
    if (mongoose.Types.ObjectId.isValid(requestedCampaignId)) liveCampaignIds.add(requestedCampaignId);

    return res.render('admin/promote', {
      title: 'Promote Event - Admin',
      events,
      recentCampaigns: recentCampaigns.map((c) => ({
        ...c,
        waitingCount: c.status === 'scheduled' ? promotionQueue.countWaiting(c) : 0
      })),
      ...platformUsage,
      queue,
      liveCampaignIds: Array.from(liveCampaignIds).slice(0, LIVE_PROMOTION_MAX_IDS),
      canViewDeliveries: isFullAdminTier(viewer),
      message: getAdminPageMessage(req.query)
    });
  } catch (error) {
    return renderServerError(res, error, 'Unable to load promotion page.');
  }
};

exports.promotePreview = async (req, res) => {
  try {
    const { eventId, audience, selectedEmails } = req.query;
    if (!mongoose.Types.ObjectId.isValid(String(eventId || '')) || !PROMOTION_AUDIENCES.includes(audience)) {
      return res.json({ count: 0 });
    }
    const event = await Event.findById(eventId).select(promotionQueue.PROMOTABLE_EVENT_FIELDS).lean();
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    const blockedReason = promotionQueue.getPromotionBlockReason(event);
    if (blockedReason) return res.json({ count: 0, blockedReason });

    const { selected, recipients, alreadyQueuedCount } = await resolveQueueablePromotionRecipients({ event, audience, selectedEmails });
    const queue = await promotionQueue.getPromotionQueueOverview({ newCount: recipients.length });
    const { todayCount, finishDateKey } = queue.newEstimate;
    return res.json({
      count: recipients.length,
      alreadyQueuedCount,
      todayCount,
      dailyLimit: queue.dailyLimit,
      finishText: finishDateKey ? promotionQueue.formatPromotionDate(finishDateKey) : '',
      finishesAfterRegistration: Boolean(finishDateKey && event.registrationCloseAt
        && finishDateKey > promotionQueue.getPromotionDay(new Date(event.registrationCloseAt)).dateKey),
      pausedReason: queue.pausedReason,
      ...(selected ? {
        invalidCount: selected.invalid.length,
        optedOutCount: selected.optedOutCount || 0,
        capped: selected.capped,
        limit: selected.limit
      } : {})
    });
  } catch (error) {
    logger.error('Admin promote preview error:', error);
    return res.status(500).json({ error: 'Preview failed.' });
  }
};

exports.promoteLive = async (req, res) => {
  try {
    const EventPromotion = require('../../models/EventPromotion');
    const requestedIds = String(req.query.ids || '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .slice(0, LIVE_PROMOTION_MAX_IDS);

    const active = { status: { $in: ['sending', 'scheduled'] } };
    const filter = requestedIds.length ? { $or: [active, { _id: { $in: requestedIds } }] } : active;
    const [campaigns, queue, platformUsage] = await Promise.all([
      EventPromotion.find(filter)
        .sort({ createdAt: -1 })
        .limit(LIVE_PROMOTION_MAX_IDS)
        .populate('eventId', 'title')
        .populate('organizerId', 'firstName lastName')
        .lean(),
      promotionQueue.getPromotionQueueOverview(),
      getPlatformEmailUsage()
    ]);

    const now = new Date();
    res.set('Cache-Control', 'no-store');
    return res.json({
      queue: {
        ...platformUsage,
        usedToday: queue.usedToday,
        dailyLimit: queue.dailyLimit,
        isLimitUsed: queue.isLimitUsed,
        waitingCount: queue.waitingCount,
        nextBatchText: queue.nextBatchText,
        pausedReason: queue.pausedReason
      },
      campaigns: campaigns.map((c) => serializeLivePromotionCampaign(c, now, queue.estimates[String(c._id)]))
    });
  } catch (error) {
    logger.error('Admin promote live status error:', error);
    return res.status(500).json({ error: 'Live status unavailable.' });
  }
};

function redirectToPromote(res, type, msg, extra = {}) {
  return res.redirect(`/admin/promote?${new URLSearchParams({ type, msg, ...extra })}`);
}

exports.promoteSend = async (req, res) => {
  try {
    const { eventId, audience, selectedEmails } = req.body;
    if (!mongoose.Types.ObjectId.isValid(String(eventId || '')) || !PROMOTION_AUDIENCES.includes(audience)) {
      return redirectToPromote(res, 'error', 'Invalid promotion request.');
    }

    const event = await Event.findById(eventId).select(promotionQueue.PROMOTABLE_EVENT_FIELDS).lean();
    if (!event) return redirectToPromote(res, 'error', 'Event not found.');
    const blockedReason = promotionQueue.getPromotionBlockReason(event);
    if (blockedReason) return redirectToPromote(res, 'error', `Promotion not queued. ${blockedReason}`);

    const { selected, recipients, alreadyQueuedCount } = await resolveQueueablePromotionRecipients({ event, audience, selectedEmails });
    if (selected?.invalid.length) {
      return redirectToPromote(res, 'error', `${selected.invalid.length} invalid email${selected.invalid.length === 1 ? '' : 's'} found. Please fix the selected email list.`);
    }
    if (!recipients.length) {
      return redirectToPromote(res, 'error', alreadyQueuedCount
        ? 'Every eligible runner is already queued or was already emailed for this event.'
        : 'No eligible recipients found.');
    }

    const { newEstimate, dailyLimit, pausedReason } = await promotionQueue.getPromotionQueueOverview({ newCount: recipients.length });
    const campaign = await promotionQueue.enqueueAdminPromotion({ event, audience, recipients });
    // The worker sends later batches. This starts today's share without waiting for it.
    promotionQueue.runPromotionQueueInBackground();

    const queuedText = `Promotion queued for ${recipients.length} runner${recipients.length !== 1 ? 's' : ''}.`;
    const scheduleText = pausedReason
      ? `Sending is paused: ${pausedReason}`
      : `About ${newEstimate.todayCount} can go today. All admin promotions share ${dailyLimit} per day, so this should finish about ${promotionQueue.formatPromotionDate(newEstimate.finishDateKey)}.`;
    return redirectToPromote(res, 'success', `${queuedText} ${scheduleText}`, { campaign: String(campaign._id) });
  } catch (error) {
    logger.error('Admin promote send error:', error);
    return redirectToPromote(res, 'error', error?.code === 11000 && error?.keyPattern?.duplicateKey
      ? 'This event promotion was already started for the same audience today.'
      : 'An error occurred while queueing the promotion.');
  }
};

exports.promoteCancel = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return redirectToPromote(res, 'error', 'Promotion not found.');
    const isCancelled = await promotionQueue.cancelPromotionCampaign(req.params.id);
    return isCancelled
      ? redirectToPromote(res, 'success', 'Promotion cancelled. Waiting runners will not be emailed.', { campaign: req.params.id })
      : redirectToPromote(res, 'error', 'This promotion has already finished or was cancelled.');
  } catch (error) {
    logger.error('Admin promote cancel error:', error);
    return redirectToPromote(res, 'error', 'An error occurred while cancelling the promotion.');
  }
};
