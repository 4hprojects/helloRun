'use strict';

function isEditSuggestionsEnabled() {
  const value = String(process.env.SUBMISSION_EDIT_SUGGESTIONS_ENABLED || '').trim().toLowerCase();
  return value === 'true' || value === '1';
}

module.exports = { isEditSuggestionsEnabled };
