'use strict';

// Marks an event's leaderboard dirty around any write that can change it. The mark is made
// before the write, so a crash can cause a needless rebuild but not a missed one, and again
// after it, in case a rebuild ran in between. Does nothing unless the read model is enabled.
//
// Not covered: bulkWrite and direct collection writes. The hourly reconciliation finds those.

const logger = require('../../utils/logger');

const QUERY_WRITES = [
  'findOneAndUpdate', 'updateOne', 'updateMany', 'replaceOne',
  'deleteOne', 'deleteMany', 'findOneAndDelete', 'findOneAndReplace'
];
const NAME_FIELDS = ['firstName', 'lastName', 'displayName'];

// Required late: these services load models, and the models load this plugin.
const dirty = () => require('../../services/leaderboard-dirty.service');

function touchesName(update = {}) {
  return NAME_FIELDS.some((field) => field in update || field in (update.$set || {}) || field in (update.$unset || {}));
}

async function eventIdsForUsers(mongooseInstance, userIds) {
  if (!userIds.length) return [];
  return mongooseInstance.model('Registration').distinct('eventId', { userId: { $in: userIds } });
}

// kind: 'entry' (has eventId), 'event' (is the event) or 'user' (names appear on boards).
function leaderboardDirtyPlugin(schema, { kind }) {
  const markAfter = async (ids) => {
    if (!ids?.length) return;
    try {
      await dirty().markEventsDirty(ids);
    } catch (error) {
      logger.error('Leaderboard change was not re-marked after its write:', { error: error.message });
    }
  };

  const idsForDocuments = async (docs, mongooseInstance) => {
    if (kind === 'event') return docs.map((doc) => doc._id);
    if (kind === 'user') return eventIdsForUsers(mongooseInstance, docs.map((doc) => doc._id));
    return docs.map((doc) => doc.eventId?._id || doc.eventId);
  };

  const needsNameCheck = (doc) => kind !== 'user' || (!doc.isNew && NAME_FIELDS.some((field) => doc.isModified(field)));

  schema.pre('save', async function markBeforeSave() {
    this.$locals.leaderboardEventIds = null;
    if (!dirty().isReadModelEnabled() || !needsNameCheck(this)) return;
    const ids = await idsForDocuments([this], this.constructor.base);
    this.$locals.leaderboardEventIds = ids;
    await dirty().markEventsDirty(ids);
  });
  schema.post('save', async function markAfterSave(doc) {
    await markAfter(doc.$locals.leaderboardEventIds);
  });

  schema.pre('insertMany', async function markBeforeInsert(next, docs) {
    try {
      if (dirty().isReadModelEnabled() && kind !== 'user') {
        await dirty().markEventsDirty(await idsForDocuments([].concat(docs), this.base));
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  schema.pre(QUERY_WRITES, { document: false, query: true }, async function markBeforeQuery() {
    this._leaderboardEventIds = null;
    if (!dirty().isReadModelEnabled()) return;
    if (kind === 'user' && !touchesName(this.getUpdate() || {})) return;
    const field = kind === 'entry' ? 'eventId' : '_id';
    let ids = await this.model.distinct(field, this.getFilter());
    if (kind === 'user') ids = await eventIdsForUsers(this.model.base, ids);
    this._leaderboardEventIds = ids;
    await dirty().markEventsDirty(ids);
  });
  schema.post(QUERY_WRITES, { document: false, query: true }, async function markAfterQuery() {
    await markAfter(this._leaderboardEventIds);
  });

  schema.pre('deleteOne', { document: true, query: false }, async function markBeforeRemove() {
    this.$locals.leaderboardEventIds = null;
    if (!dirty().isReadModelEnabled() || kind === 'user') return;
    this.$locals.leaderboardEventIds = await idsForDocuments([this], this.constructor.base);
    await dirty().markEventsDirty(this.$locals.leaderboardEventIds);
  });
  schema.post('deleteOne', { document: true, query: false }, async function markAfterRemove(doc) {
    await markAfter(doc?.$locals?.leaderboardEventIds);
  });
}

module.exports = leaderboardDirtyPlugin;
