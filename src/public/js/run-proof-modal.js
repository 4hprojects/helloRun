(function initRunProofModal() {
  const scriptNonce = document.currentScript ? document.currentScript.nonce : '';
  let ocrScriptsPromise = null;
  const OCR_SCRIPT_URLS = [
    '/js/vendor/tesseract/tesseract.min.js',
    '/js/ocr/ocr-source-detector.js',
    '/js/ocr/ocr-confidence.js',
    '/js/ocr/ocr-identity.js',
    '/js/ocr/ocr-location-resolver.js',
    '/js/ocr-proof-reader.js',
    '/js/ocr/ocr-parser.js',
    '/js/run-proof-integrity.js'
  ];
  const ensureOcrScriptsLoaded = () => {
    if (window.OcrProofReader) return Promise.resolve();
    if (ocrScriptsPromise) return ocrScriptsPromise;
    ocrScriptsPromise = OCR_SCRIPT_URLS.reduce((chain, src) => chain.then(() => new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="' + src + '"]');
      if (existing && existing.dataset.loaded === '1') return resolve();
      const script = existing || document.createElement('script');
      script.addEventListener('load', () => { script.dataset.loaded = '1'; resolve(); }, { once: true });
      script.addEventListener('error', () => reject(new Error('OCR script failed to load.')), { once: true });
      if (!existing) {
        script.src = src;
        script.async = false;
        if (scriptNonce) script.nonce = scriptNonce;
        document.head.appendChild(script);
      }
    })), Promise.resolve()).catch((error) => {
      ocrScriptsPromise = null;
      throw error;
    });
    return ocrScriptsPromise;
  };

  const onReady = () => {
    const modal = document.getElementById('runProofModal');
    if (!modal) return;

    const dialog = modal.querySelector('.run-proof-modal-dialog');
    const form = document.getElementById('runProofForm');
    const closeButtons = modal.querySelectorAll('[data-run-proof-close]');

    const titleEl = document.getElementById('runProofModalTitle');
    const descEl = document.getElementById('runProofModalDesc');
    const submitBtn = document.getElementById('runProofSubmitBtn');
    const submitInlineBtn = document.getElementById('runProofSubmitInlineBtn');
    const messageEl = document.getElementById('runProofMessage');

    const modeInput = document.getElementById('runProofMode');
    const submissionAttemptInput = document.getElementById('runProofSubmissionAttemptId');
    const selectedIdsInput = document.getElementById('runProofSelectedRegistrationIds');
    const primaryRegistrationInput = document.getElementById('runProofPrimaryRegistrationId');

    const eventsList = document.getElementById('runProofEventsList');
    const eventsErrorEl = document.getElementById('runProofEventsError');
    const eventsHelperEl = document.getElementById('runProofEventsHelper');

    const runDateInput = document.getElementById('runProofDate');
    const distanceInput = document.getElementById('runProofDistanceKm');
    const hoursInput = document.getElementById('runProofHours');
    const minutesInput = document.getElementById('runProofMinutes');
    const secondsInput = document.getElementById('runProofSeconds');
    const elapsedInput = document.getElementById('runProofElapsedTime');
    const locationInput = document.getElementById('runProofLocation');
    const elevationInput = document.getElementById('runProofElevationGain');
    const trackingAppDeviceInput = document.getElementById('runProofTrackingAppDevice');
    const stepsInput = document.getElementById('runProofSteps');

    const chipList = document.getElementById('runProofTypeChips');
    const runTypeInput = document.getElementById('runProofRunType');

    const uploadDropzone = document.getElementById('runProofUploadDropzone');
    const fileInput = document.getElementById('runProofImage');
    const uploadInitial = document.getElementById('runProofUploadInitial');
    const uploadPreview = document.getElementById('runProofUploadPreview');
    const uploadActions = document.getElementById('runProofUploadActions');
    const previewImage = document.getElementById('runProofPreviewImage');
    const removeImageBtn = document.getElementById('runProofRemoveImageBtn');
    const replaceImageBtn = document.getElementById('runProofReplaceImageBtn');

    // Present only while activity-file import is enabled.
    const activityFileInput = document.getElementById('runProofActivityFile');
    const activityFileStatus = document.getElementById('runProofActivityFileStatus');
    const activityFileRemove = document.getElementById('runProofActivityFileRemove');

    // Present only while activity links are enabled. Without them, Screenshot is the only method.
    const methodTabs = Array.from(modal.querySelectorAll('[data-run-proof-method]'));
    const activityUrlInput = document.getElementById('runProofActivityUrl');
    const linkEventsNote = document.getElementById('runProofLinkEventsNote');
    const trainingFields = form.querySelectorAll('[data-field-wrapper="ocrTrainingNotice"], [data-field-wrapper="ocrTrainingConsent"]');

    const ocrStatusEl = document.getElementById('runProofOcrStatus');
    const ocrResultsEl = document.getElementById('runProofOcrResults');
    const ocrSummaryEl = document.getElementById('runProofOcrSummary');
    const ocrWarningEl = document.getElementById('runProofOcrWarning');
    const ocrDistanceInput = document.getElementById('runProofOcrDistance');
    const ocrTimeInput = document.getElementById('runProofOcrTime');
    const ocrElevationInput = document.getElementById('runProofOcrElevation');
    const ocrStepsInput = document.getElementById('runProofOcrSteps');
    const ocrDateInput = document.getElementById('runProofOcrDate');
    const ocrLocationInput = document.getElementById('runProofOcrLocation');
    const ocrRunTypeExtractedInput = document.getElementById('runProofOcrRunType');
    const ocrRawTextInput = document.getElementById('runProofOcrRawText');
    const ocrConfidenceInput = document.getElementById('runProofOcrConfidence');
    const ocrDistanceMismatchInput = document.getElementById('runProofOcrDistanceMismatch');
    const ocrTimeMismatchInput = document.getElementById('runProofOcrTimeMismatch');
    const ocrElevationMismatchInput = document.getElementById('runProofOcrElevationMismatch');
    const ocrStepsMismatchInput = document.getElementById('runProofOcrStepsMismatch');
    const ocrDateMismatchInput = document.getElementById('runProofOcrDateMismatch');
    const ocrLocationMismatchInput = document.getElementById('runProofOcrLocationMismatch');
    const ocrRunTypeMismatchInput = document.getElementById('runProofOcrRunTypeMismatch');
    const ocrDetectedSourceInput = document.getElementById('runProofOcrDetectedSource');
    const ocrParserVersionInput = document.getElementById('runProofOcrParserVersion');
    const ocrPassInput = document.getElementById('runProofOcrPass');
    const ocrQualityFlagsInput = document.getElementById('runProofOcrQualityFlags');
    const ocrExtractedNameInput = document.getElementById('runProofOcrExtractedName');
    const ocrNameMatchStatusInput = document.getElementById('runProofOcrNameMatchStatus');
    const imageHashInput = document.getElementById('runProofImageHash');
    const autoFillBannerEl = document.getElementById('runProofAutoFillBanner');
    const dateSuggestionEl = document.getElementById('runProofDateSuggestion');
    const dateSuggestionText = document.getElementById('runProofDateSuggestionText');
    const useDetectedDateBtn = document.getElementById('runProofUseDetectedDate');
    const keepChosenDateBtn = document.getElementById('runProofKeepChosenDate');
    const detectedSourceEl = document.getElementById('runProofDetectedSource');
    const nameMatchEl = document.getElementById('runProofNameMatch');
    const nameMismatchDialog = document.getElementById('runProofNameMismatchDialog');
    const nameMismatchDetail = document.getElementById('runProofNameMismatchDetail');
    const nameMismatchBack = document.getElementById('runProofNameMismatchBack');
    const nameMismatchContinue = document.getElementById('runProofNameMismatchContinue');
    const nameMismatchInput = document.getElementById('runProofNameMismatch');
    const runnerName = (modal.dataset.runnerName || '').trim().toLowerCase();
    const runnerNameDisplay = String(modal.dataset.runnerName || '').trim() || 'unknown';
    const runnerDisplayName = String(modal.dataset.runnerDisplayName || '').trim();
    const analyseBtn = document.getElementById('runProofAnalyseBtn');
    const analyseHint = document.getElementById('runProofAnalyseHint');
    const backBtn = document.getElementById('runProofBackBtn');
    const step1Panel = document.getElementById('runProofStep1');
    const step2Panel = document.getElementById('runProofStep2');
    const dateStepPanel = document.getElementById('runProofStepDate');
    const dateContinueBtn = document.getElementById('runProofDateContinueBtn');
    const datePreviewEl = document.getElementById('runProofDatePreview');
    const draftPrompt = document.getElementById('runProofDraftPrompt');
    const draftResume = document.getElementById('runProofDraftResume');
    const draftStartOver = document.getElementById('runProofDraftStartOver');
    const stepIndicator = document.getElementById('runProofStepIndicator');
    const stepCount = document.getElementById('runProofStepCount');
    const stepDetail = document.getElementById('runProofStepDetail');
    const closeConfirmOverlay = document.getElementById('runProofCloseConfirm');
    const closeConfirmCancel = document.getElementById('runProofCloseConfirmCancel');
    const closeConfirmOk = document.getElementById('runProofCloseConfirmOk');
    const closeConfirmDialog = closeConfirmOverlay ? closeConfirmOverlay.querySelector('.run-proof-close-confirm-dialog') : null;
    const closeConfirmTitle = document.getElementById('runProofCloseConfirmTitle');
    const closeConfirmDesc = document.getElementById('runProofCloseConfirmDesc');

    const submitReviewOverlay = document.getElementById('runProofSubmitReview');
    const submitReviewTitle = document.getElementById('runProofSubmitReviewTitle');
    const submitReviewDesc = document.getElementById('runProofSubmitReviewDesc');
    const submitReviewRows = document.getElementById('runProofSubmitReviewRows');
    const submitReviewEdit = document.getElementById('runProofSubmitReviewEdit');
    const submitReviewConfirm = document.getElementById('runProofSubmitReviewConfirm');
    const honorSystemCheckbox = document.getElementById('runProofHonorSystemCheckbox');
    const honorSystemConfirmedField = document.getElementById('runProofHonorSystemConfirmedField');

    const postSubmitOverlay = document.getElementById('runProofPostSubmit');
    const postSubmitAnother = document.getElementById('runProofPostSubmitAnother');
    const postSubmitView = document.getElementById('runProofPostSubmitView');
    const postSubmitTitle = document.getElementById('runProofPostSubmitTitle');
    const postSubmitDesc = document.getElementById('runProofPostSubmitDesc');
    const ocrTrainingConsentCheckbox = form.querySelector('[name="ocrTrainingConsent"]');

    if (
      !dialog || !form || !titleEl || !descEl || !submitBtn || !messageEl || !modeInput || !selectedIdsInput || !primaryRegistrationInput ||
      !eventsList || !eventsErrorEl || !runDateInput || !distanceInput || !hoursInput || !minutesInput || !secondsInput || !elapsedInput ||
      !locationInput || !elevationInput || !chipList || !runTypeInput || !uploadDropzone || !fileInput || !uploadInitial || !uploadPreview ||
      !uploadActions || !previewImage || !removeImageBtn || !replaceImageBtn
    ) {
      return;
    }

    const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const maxImageBytes = 5 * 1024 * 1024;

    const defaultConfig = {
      mode: String(modal.dataset.defaultMode || 'submit').trim() || 'submit',
      title: String(modal.dataset.defaultTitle || 'Submit Run Result').trim() || 'Submit Run Result',
      description: String(modal.dataset.defaultDescription || descEl.textContent || 'Choose an activity screenshot, review the detected details, then submit to an eligible event or Personal Record.').trim(),
      submitLabel: String(modal.dataset.defaultSubmitLabel || submitBtn.dataset.defaultLabel || 'Submit Run Result').trim() || 'Submit Run Result',
      submitEndpoint: String(modal.dataset.defaultEndpoint || '').trim()
    };

    const state = {
      options: [],
      selectedRegistrationIds: new Set(),
      primaryRegistrationId: '',
      lastTrigger: null,
      currentStep: 1,
      onDateStep: false,
      lastPreferredId: '',
      isFetchingOptions: false,
      isSubmitting: false,
      previewUrl: '',
      modeConfig: { ...defaultConfig },
      defaultSelectedEventIds: [],
      initialEvents: [],
      currentSurface: '',
      emptyState: null,
      eligibilityContext: null,
      ocrRunning: false,
      ocrResult: null,
      ocrRunId: 0,
      confirmAction: 'close',
      allowPageExit: false,
      pendingUploadFile: null,
      allowFileDialogOnce: false,
      pendingNameMismatchAction: '',
      source: 'screenshot',
      targetKind: '',
      pendingDraft: null,
      phase: 'date',
      hasReachedTargetStep: false,
      preferredTargetApplied: false,
      manuallyDeselectedTargetIds: new Set(),
      ocrDateSuggestion: '',
      method: 'screenshot',
      pendingMethod: '',
      activityFile: null,
      activityFileLoading: false,
      activityFileRequestId: 0,
      flowId: '',
      flowStartedAt: 0,
      analysisStartedAt: 0,
      correctedFields: new Set()
    };

    const createFlowId = () => {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    };
    const deviceClass = () => window.innerWidth <= 640 ? 'mobile' : window.innerWidth <= 1024 ? 'tablet' : 'desktop';
    const targetKind = () => {
      if (state.selectedRegistrationIds.size > 1) return 'event_multi';
      const mode = String(state.modeConfig?.mode || '').toLowerCase();
      if (mode.includes('resubmit')) return 'resubmission';
      if (mode.includes('personal')) return 'personal_record';
      return 'standard';
    };
    const detectedFields = (result) => [
      result?.distance ? 'distance' : '', result?.time ? 'duration' : '', result?.date ? 'date' : '',
      result?.runType ? 'type' : '', result?.elevationGain ? 'elevation' : '',
      result?.steps !== null && result?.steps !== undefined ? 'steps' : '', result?.location ? 'location' : '',
      result?.extractedName ? 'name' : ''
    ].filter(Boolean);
    const recordOcrEvent = (event, details = {}) => {
      if (!state.flowId) return;
      const csrf = form.querySelector('[name="_csrf"]')?.value || '';
      fetch('/runner/ocr-events', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify({
          flowId: state.flowId,
          event,
          latencyMs: details.latencyMs,
          targetKind: targetKind(),
          deviceClass: deviceClass(),
          resultStatus: details.resultStatus || 'none',
          detectedPlatform: details.detectedPlatform || state.ocrResult?.detectedSource || 'unknown',
          fieldsDetected: details.fieldsDetected || []
        })
      }).catch(() => {});
    };
    const recordCorrection = (field, event) => {
      if (!event?.isTrusted || !state.ocrResult || state.correctedFields.has(field)) return;
      state.correctedFields.add(field);
      recordOcrEvent('fields_corrected', { fieldsDetected: [field] });
    };

    const FLOW_PHASES = Object.freeze({
      DATE: 'date',
      PROOF: 'proof',
      OCR_PROCESSING: 'ocr_processing',
      REVIEW: 'review',
      CONFIRMATION: 'confirmation',
      SUBMITTING: 'submitting',
      SUCCESS: 'success',
      RECOVERABLE_ERROR: 'recoverable_error'
    });
    const setFlowPhase = (phase) => {
      state.phase = phase;
      dialog.dataset.flowPhase = phase;
    };

    const STEP_ONE_ANALYSE_LABEL = 'Analyse Activity Screenshot';
    const STEP_ONE_CONTINUE_LABEL = 'Continue to Details';
    const LINK_FLOW_DESCRIPTION = 'Add a link to your activity, enter the run details, then submit to an eligible event or Personal Record.';
    // Quick feedback only. The server decides (src/utils/ocr/activity-url.js).
    const LINK_HOSTS = ['www.strava.com', 'strava.com', 'connect.garmin.com', 't.coros.com', 'training.coros.com'];
    const LINK_SHORT_HOSTS = ['strava.app.link', 'gar.mn', 'bit.ly', 'tinyurl.com', 't.co', 'goo.gl'];
    const STEP_ONE_ANALYSING_LABEL = 'Analysing...';
    const OCR_ANALYSIS_TIMEOUT_MS = 75000;
    const OCR_WAITING_STATUS = 'Waiting for file upload.';
    const OCR_READY_STATUS = 'Screenshot ready. Submit it to read distance and time.';
    const OCR_ESTIMATE_LABEL = 'Estimated analysis time: 10-30 seconds.';
    const OCR_ANALYSING_HINT = 'Reading your screenshot. Please wait while we extract the run details.';

    const parseInitialPayload = () => {
      const payloadNode = document.getElementById('runProofModalInitialData');
      if (!payloadNode) return;
      try {
        const parsed = JSON.parse(payloadNode.textContent || '{}');
        if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.initialEvents)) state.initialEvents = parsed.initialEvents;
          if (Array.isArray(parsed.defaultSelectedEventIds)) state.defaultSelectedEventIds = parsed.defaultSelectedEventIds.map((id) => String(id));
          state.modeConfig = {
            mode: String(parsed.mode || defaultConfig.mode),
            title: String(parsed.title || defaultConfig.title),
            description: String(parsed.description || defaultConfig.description),
            submitLabel: String(parsed.submitLabel || defaultConfig.submitLabel),
            submitEndpoint: String(parsed.submitEndpoint || defaultConfig.submitEndpoint)
          };
        }
      } catch (_error) {
        state.modeConfig = { ...defaultConfig };
      }
    };

    const getTodayIsoDate = () => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Manila',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).formatToParts(new Date()).reduce((acc, part) => {
          if (part.type !== 'literal') acc[part.type] = part.value;
          return acc;
        }, {});
        return parts.year + '-' + parts.month + '-' + parts.day;
      } catch (_error) {
        const now = new Date();
        const local = new Date(now.getTime() - now.getTimezoneOffset() * 60 * 1000);
        return local.toISOString().slice(0, 10);
      }
    };

    const setTodayDate = () => {
      runDateInput.value = getTodayIsoDate();
      runDateInput.max = getTodayIsoDate();
    };

    const setMessage = (text, type) => {
      messageEl.textContent = text || '';
      messageEl.classList.remove('is-error', 'is-success');
      if (type === 'error') messageEl.classList.add('is-error');
      if (type === 'success') messageEl.classList.add('is-success');
    };

    const setEventsHelperText = (text) => {
      if (!eventsHelperEl) return;
      eventsHelperEl.textContent = text || 'Select each eligible event that this same activity should count toward. Personal record stays selected by default.';
    };

    const setStepOneActionLabel = (text) => {
      const label = String(text || STEP_ONE_ANALYSE_LABEL).trim() || STEP_ONE_ANALYSE_LABEL;
      if (analyseBtn) analyseBtn.textContent = label;
      submitBtn.textContent = label;
      submitBtn.setAttribute('aria-label', label);
      if (submitBtn.hasAttribute('data-tooltip')) submitBtn.dataset.tooltip = label;
    };

    const setOcrStatus = (text, options = {}) => {
      if (!ocrStatusEl) return;
      const message = String(text || OCR_WAITING_STATUS).trim() || OCR_WAITING_STATUS;
      ocrStatusEl.textContent = options.withEstimate ? message + ' ' + OCR_ESTIMATE_LABEL : message;
      ocrStatusEl.hidden = Boolean(options.hidden);
    };

    const setFieldError = (errorElId, wrapperKey, text) => {
      const errorEl = document.getElementById(errorElId);
      if (errorEl) errorEl.textContent = text || '';

      if (wrapperKey === 'events') {
        eventsList.classList.toggle('is-invalid', Boolean(text));
        return;
      }
      if (wrapperKey === 'runType') {
        chipList.classList.toggle('is-invalid', Boolean(text));
        return;
      }
      if (wrapperKey === 'image') {
        uploadDropzone.classList.toggle('is-invalid', Boolean(text));
        return;
      }

      const wrapper = form.querySelector('[data-field-wrapper="' + wrapperKey + '"]');
      if (wrapper) wrapper.classList.toggle('is-invalid', Boolean(text));
    };

    const clearAllErrors = () => {
      setFieldError('runProofEventsError', 'events', '');
      setFieldError('runProofDateError', 'runDate', '');
      setFieldError('runProofDistanceError', 'distanceKm', '');
      setFieldError('runProofDurationError', 'elapsedTime', '');
      setFieldError('runProofLocationError', 'runLocation', '');
      setFieldError('runProofElevationError', 'elevationGain', '');
      setFieldError('runProofStepsError', 'steps', '');
      setFieldError('runProofActivityUrlError', 'activityUrl', '');
      setFieldError('runProofRunTypeError', 'runType', '');
      setFieldError('runProofImageError', 'image', '');
    };

    const formatEventDate = (value) => {
      if (!value) return '';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '';
      return date.toLocaleDateString();
    };

    // Mirror of the server's Asia/Manila day-level comparison (platform-date.js +
    // submission-window.js) so client auto-selection matches what the server accepts.
    const MANILA_DATE_KEY_FMT = (() => {
      try {
        return new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit'
        });
      } catch (_error) {
        return null;
      }
    })();

    const toManilaDateKey = (value) => {
      if (!value) return '';
      const date = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(date.getTime())) return '';
      if (MANILA_DATE_KEY_FMT) return MANILA_DATE_KEY_FMT.format(date); // en-CA => YYYY-MM-DD
      return date.toISOString().slice(0, 10);
    };

    const getSelectedRunDateKey = () => String(runDateInput && runDateInput.value ? runDateInput.value : '').trim();

    // A run is "aligned" with an event when its date falls inside the event's
    // activity window [eventStartAt, eventEndAt]. Personal Record has no window.
    const isOptionAligned = (item) => {
      if (!item) return false;
      if (item.isPersonalRecord) return true;
      const runKey = getSelectedRunDateKey();
      if (!runKey) return true;
      const startKey = toManilaDateKey(item.eventStartAt || item.challengeStart);
      const endKey = toManilaDateKey(item.eventEndAt || item.challengeEnd);
      if (!startKey && !endKey) return true;
      if (startKey && runKey < startKey) return false;
      if (endKey && runKey > endKey) return false;
      return true;
    };

    const needsScreenshotInstead = (item) => state.method === 'link' && item?.requiresScreenshot === true;

    const isOptionQualified = (item) => {
      if (!item || !isOptionAligned(item)) return false;
      if (item.isPersonalRecord) return true;
      if (needsScreenshotInstead(item)) return false;
      const distanceKm = Number(distanceInput?.value || 0);
      const steps = Number(stepsInput?.value || 0);
      const runType = String(runTypeInput?.value || '').trim();
      if ((item.requiresDistance !== false && (!Number.isFinite(distanceKm) || distanceKm <= 0)) || !runType) return false;
      if (item.requiresSteps === true && (!Number.isInteger(steps) || steps <= 0)) return false;
      const acceptedRunTypes = Array.isArray(item.acceptedRunTypes) ? item.acceptedRunTypes : [];
      if (acceptedRunTypes.length && !acceptedRunTypes.includes(runType)) return false;
      const mode = getSubmissionMode(item);
      const minimumDistance = mode === 'accumulated'
        ? Number(item.minimumActivityDistanceKm || 0)
        : Number(item.minimumRequiredDistanceKm || 0);
      return item.requiresDistance === false
        || !Number.isFinite(minimumDistance)
        || minimumDistance <= 0
        || distanceKm >= minimumDistance;
    };

    const updateDatePreview = () => {
      if (!datePreviewEl) return;
      datePreviewEl.innerHTML = '';
      const runKey = getSelectedRunDateKey();
      if (!runKey) {
        datePreviewEl.textContent = 'Pick a date to see which of your events this run can count toward.';
        return;
      }
      if (state.isFetchingOptions && !(state.options || []).length) {
        datePreviewEl.textContent = 'Checking your events...';
        return;
      }
      const eventOptions = (state.options || []).filter((item) => item && !item.isPersonalRecord);
      const aligned = eventOptions.filter((item) => isOptionAligned(item));
      if (!eventOptions.length) {
        datePreviewEl.textContent = 'This run can be saved as a Personal Record after you select it in Step 3.';
        return;
      }
      if (!aligned.length) {
        datePreviewEl.textContent = 'None of the events you joined include this date. Pick a date inside an event’s schedule to submit to it.';
        return;
      }
      const intro = document.createElement('p');
      intro.className = 'run-proof-date-preview-intro';
      intro.textContent = 'This date fits ' + aligned.length + (aligned.length === 1 ? ' event:' : ' events:');
      datePreviewEl.appendChild(intro);
      const chips = document.createElement('div');
      chips.className = 'run-proof-date-preview-chips';
      aligned.forEach((item) => {
        const chip = document.createElement('span');
        chip.className = 'run-proof-date-preview-chip';
        chip.textContent = String(item.eventTitle || 'Event');
        chips.appendChild(chip);
      });
      datePreviewEl.appendChild(chips);
    };

    // Re-run event selection against the current run date (event list + preview).
    const recomputeAlignment = () => {
      if (Array.isArray(state.options) && state.options.length) {
        renderEventOptions(state.options, state.lastPreferredId || '');
      } else {
        updateDatePreview();
      }
    };

    const renderEventOptions = (items, preferredRegistrationId) => {
      const dynamicCards = eventsList.querySelectorAll('[data-run-proof-event-card="1"]');
      dynamicCards.forEach((node) => node.remove());

      state.options = Array.isArray(items) ? items : [];
      state.selectedRegistrationIds.clear();

      if (!state.options.length) {
        setFieldError('runProofEventsError', 'events', 'No eligible event is currently accepting run result submissions.');
        primaryRegistrationInput.value = '';
        form.removeAttribute('action');
        setEventsHelperText('No eligible event is currently accepting run result submissions.');
        updateDatePreview();
        return;
      }

      const preferredId = String(preferredRegistrationId || '').trim();
      state.lastPreferredId = preferredId;
      const runKey = getSelectedRunDateKey();

      state.options.forEach((item) => {
        const registrationId = String(item.registrationId || '').trim();
        if (!registrationId) return;

        const aligned = isOptionAligned(item);
        const qualified = isOptionQualified(item);
        const selectable = aligned && (!state.hasReachedTargetStep || qualified);
        const checked = state.hasReachedTargetStep && qualified && !item.isPersonalRecord &&
          !state.manuallyDeselectedTargetIds.has(registrationId);

        if (checked) {
          state.selectedRegistrationIds.add(registrationId);
          state.preferredTargetApplied = true;
        }

        const label = document.createElement('label');
        label.className = 'run-proof-event-card';
        label.setAttribute('data-run-proof-event-card', '1');
        label.setAttribute('for', 'runProofEventOption-' + registrationId);

        const start = formatEventDate(item.eventStartAt || item.challengeStart);
        const end = formatEventDate(item.eventEndAt || item.challengeEnd);
        const dateRange = start && end ? start + ' - ' + end : (start || end || 'Schedule TBA');

        const targetLabel = getSubmissionTargetLabel(item);
        const targetMeta = getSubmissionTargetMeta(item, dateRange);
        const targetMetaParts = targetMeta.split(' | ').filter(Boolean);
        const targetSchedule = targetMetaParts.shift() || 'Schedule TBA';
        const targetRequirements = targetMetaParts.join(' \u00b7 ');
        let qualificationNote = '';
        if (!aligned && runKey) {
          qualificationNote = '<small class="run-proof-event-misaligned">Run date ' + escapeHtml(runKey) + ' is outside ' + escapeHtml(dateRange) + '</small>';
        } else if (needsScreenshotInstead(item)) {
          qualificationNote = '<small class="run-proof-event-misaligned">This event needs a screenshot. Go back and choose the Screenshot tab to submit to it.</small>';
        } else if (state.hasReachedTargetStep && !qualified && !item.isPersonalRecord) {
          qualificationNote = '<small class="run-proof-event-misaligned">This activity does not meet this event\'s distance or activity-type requirement.</small>';
        }

        label.innerHTML =
          '<span class="run-proof-event-main">' +
            '<input type="checkbox" id="runProofEventOption-' + registrationId + '" data-registration-id="' + registrationId + '" ' + (checked ? 'checked' : '') + (selectable ? '' : ' disabled aria-disabled="true"') + '>' +
            '<span class="run-proof-event-copy">' +
              '<strong>' + escapeHtml(String(item.eventTitle || 'Event')) + '</strong>' +
              '<span class="run-proof-event-meta">' +
                '<span class="run-proof-event-summary-row">' +
                  '<small class="run-proof-event-schedule">' + escapeHtml(targetSchedule) + '</small>' +
                  '<span class="run-proof-event-pill run-proof-event-pill-mobile">' + escapeHtml(targetLabel) + '</span>' +
                '</span>' +
                (targetRequirements ? '<small class="run-proof-event-requirements">' + escapeHtml(targetRequirements) + '</small>' : '') +
              '</span>' +
              (item.paymentPending ? '<small class="run-proof-event-requirements">Counts after your payment is approved</small>' : '') +
              qualificationNote +
            '</span>' +
          '</span>' +
          '<span class="run-proof-event-pill run-proof-event-pill-desktop">' + escapeHtml(targetLabel) + '</span>';

        if (checked) label.classList.add('is-selected');
        if (!aligned || (state.hasReachedTargetStep && !qualified)) label.classList.add('is-locked');
        eventsList.appendChild(label);
      });

      if (state.options.length === 1) {
        const onlyOption = state.options[0];
        setEventsHelperText(
          onlyOption?.isPersonalRecord
            ? (String(state.eligibilityContext?.fallbackMessage || '').trim() || 'No event is accepting this run. Select Personal Record to save it to your activity history.')
            : `${String(onlyOption?.eventTitle || 'Your eligible event')} is available. Select it to submit this run result.`
        );
      } else {
        setEventsHelperText(state.method === 'link'
          ? 'Select each eligible event this activity should count toward.'
          : 'For screenshot uploads, select each eligible event this activity should count toward.');
      }

      if (state.selectedRegistrationIds.size > 1) {
        setEventsHelperText(
          'This activity qualifies for ' + state.selectedRegistrationIds.size +
          ' events. All are selected and submitting will create ' +
          state.selectedRegistrationIds.size + ' entries that share one review: approving or rejecting any of them applies to all. ' +
          'Deselect any event you do not want to include.'
        );
      }

      syncSelectedRegistrationFields();
      state.targetKind = getSelectedTargetKind();
      syncFormAction();
      updateSubmitLabelForSelection();
      validateEvents();
      updateDatePreview();
      updateLinkEventsNote();
    };

    const renderEventOptionsLoading = () => {
      const dynamicCards = eventsList.querySelectorAll('[data-run-proof-event-card="1"]');
      dynamicCards.forEach((node) => node.remove());
      state.options = [];
      state.selectedRegistrationIds.clear();
      syncSelectedRegistrationFields();
      form.removeAttribute('action');
      setFieldError('runProofEventsError', 'events', '');
      setEventsHelperText('Loading eligible events...');

      const card = document.createElement('div');
      card.className = 'run-proof-event-card run-proof-event-loading';
      card.setAttribute('data-run-proof-event-card', '1');
      card.setAttribute('role', 'status');
      card.textContent = 'Checking eligible events...';
      eventsList.appendChild(card);
    };

    const escapeHtml = (value) => {
      return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    };

    const getSubmissionMode = (item) => {
      if (item && item.isPersonalRecord) return 'personal_record';
      const explicit = String(item?.submissionMode || '').trim().toLowerCase();
      if (explicit) return explicit;
      const completionMode = String(item?.virtualCompletionMode || '').trim().toLowerCase();
      if (completionMode === 'accumulated_distance' || completionMode === 'accumulated_activity') return 'accumulated';
      return 'standard';
    };

    const getSubmissionTargetLabel = (item) => {
      if (item?.canResubmit) return 'Resubmission';
      const mode = getSubmissionMode(item);
      if (mode === 'accumulated') return 'Challenge Activity';
      if (mode === 'personal_record') return 'Personal log';
      return 'Event Result';
    };

    const getSubmissionTargetMeta = (item, dateRange) => {
      const parts = [dateRange || 'Schedule TBA'];
      const submissionDeadline = formatEventDate(item?.submissionDeadlineAt);
      if (submissionDeadline) parts.push('Upload deadline ' + submissionDeadline);
      const mode = getSubmissionMode(item);
      if (mode === 'accumulated') {
        const metrics = Array.isArray(item?.challengeMetrics) ? item.challengeMetrics : ['distance'];
        parts.push('Adds approved ' + metrics.join(' + '));
        const minimumActivityDistanceKm = Number(item?.minimumActivityDistanceKm || 0);
        if (Number.isFinite(minimumActivityDistanceKm) && minimumActivityDistanceKm > 0) {
          parts.push('Minimum activity ' + formatDistanceKm(minimumActivityDistanceKm) + ' km');
        }
      } else if (item?.canResubmit) {
        parts.push('Rejected result can be replaced');
      } else {
        parts.push('Single result submission');
        const minimumRequiredDistanceKm = Number(item?.minimumRequiredDistanceKm || 0);
        if (Number.isFinite(minimumRequiredDistanceKm) && minimumRequiredDistanceKm > 0) {
          parts.push('Required distance ' + formatDistanceKm(minimumRequiredDistanceKm) + ' km');
        }
      }
      return parts.filter(Boolean).join(' | ');
    };

    const formatDistanceKm = (value) => {
      const numeric = Number(value || 0);
      if (!Number.isFinite(numeric)) return '0';
      return Number(numeric.toFixed(2)).toString();
    };

    const syncSelectedRegistrationFields = () => {
      const ids = Array.from(state.selectedRegistrationIds);
      selectedIdsInput.value = ids.join(',');
      const selectedOptions = ids
        .map((id) => state.options.find((item) => String(item.registrationId || '') === String(id)))
        .filter(Boolean);
      const requiresDistance = selectedOptions.length === 0
        || selectedOptions.some((item) => item.isPersonalRecord || item.requiresDistance !== false);
      const requiresSteps = selectedOptions.some((item) => item.requiresSteps === true);
      if (distanceInput) distanceInput.required = requiresDistance;
      if (stepsInput) stepsInput.required = requiresSteps;
      if (trackingAppDeviceInput) trackingAppDeviceInput.required = selectedOptions.some((item) => item.requiresTrackingDevice === true);

      if (!ids.length) {
        state.primaryRegistrationId = '';
        primaryRegistrationInput.value = '';
        return;
      }

      if (!ids.includes(state.primaryRegistrationId)) {
        state.primaryRegistrationId = ids[0];
      }

      primaryRegistrationInput.value = state.primaryRegistrationId;
    };

    // Events set to organiser review never auto-approve, so the wording must not promise it.
    const MANUAL_REVIEW_NOTE = 'The organiser reviews every submission for this event, so you will be notified once it has been reviewed.';
    const isManualReviewOption = (item) => String((item && item.submissionReviewMode) || '') === 'manual';

    const getSelectedPrimaryMeta = () => {
      if (!state.primaryRegistrationId) return null;
      return state.options.find((item) => String(item.registrationId || '') === state.primaryRegistrationId) || null;
    };

    const setSubmitBtnLabel = (text) => {
      [submitBtn, submitInlineBtn].forEach((btn) => {
        if (!btn) return;
        const textSpan = btn.querySelector('.run-proof-btn-text');
        if (textSpan) {
          textSpan.textContent = text;
        } else {
          btn.textContent = text;
        }
        btn.setAttribute('aria-label', text);
        if (btn.hasAttribute('data-tooltip')) {
          btn.dataset.tooltip = text;
        }
      });
    };

    const updateSubmitLabelForSelection = () => {
      if (state.isSubmitting) return;
      // Date and proof steps own their button label. Writing the review label here while
      // events load would leave "Loading..." behind, because step 1 never resets it.
      if (state.currentStep === 1) return;
      const selectedPrimary = getSelectedPrimaryMeta();
      const baseLabel = String(state.modeConfig.submitLabel || submitBtn.dataset.defaultLabel || 'Submit Run Result').trim() || 'Submit Run Result';
      const selectedCount = state.selectedRegistrationIds.size;
      let nextLabel = selectedPrimary?.canResubmit ? 'Resubmit Run' : baseLabel;
      if (selectedCount > 1) {
        nextLabel = 'Submit ' + selectedCount + ' Entries';
      }
      submitBtn.dataset.defaultLabel = nextLabel;
      if (submitInlineBtn) submitInlineBtn.dataset.defaultLabel = nextLabel;
      setSubmitBtnLabel(state.isFetchingOptions ? 'Loading...' : nextLabel);
    };

    const resolveFormAction = () => {
      const selectedPrimary = getSelectedPrimaryMeta();
      if (!selectedPrimary) return '';

      const forcedEndpoint = String(state.modeConfig.submitEndpoint || '').trim();
      if (forcedEndpoint) {
        return forcedEndpoint.replace('{registrationId}', encodeURIComponent(state.primaryRegistrationId));
      }

      const modePath = selectedPrimary.canResubmit ? 'resubmit-result' : 'submit-result';
      return '/my-registrations/' + encodeURIComponent(state.primaryRegistrationId) + '/' + modePath;
    };

    const syncFormAction = () => {
      const action = resolveFormAction();
      if (!action) {
        form.removeAttribute('action');
        return;
      }
      form.action = action;
    };

    const toggleSubmitState = () => {
      if (state.isSubmitting) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        submitBtn.classList.add('btn-loading');
        if (submitInlineBtn) {
          submitInlineBtn.disabled = true;
          submitInlineBtn.setAttribute('aria-busy', 'true');
          submitInlineBtn.classList.add('btn-loading');
        }
        setSubmitBtnLabel('Submitting...');
        dialog.classList.add('is-submitting');
        return;
      }

      submitBtn.classList.remove('btn-loading');
      if (submitInlineBtn) {
        submitInlineBtn.disabled = state.isFetchingOptions;
        submitInlineBtn.setAttribute('aria-busy', state.isFetchingOptions ? 'true' : 'false');
        submitInlineBtn.classList.remove('btn-loading');
      }
      dialog.classList.remove('is-submitting');

      if (state.currentStep === 1) {
        // On step 1 the header button is gated by file selection, not options loading
        submitBtn.disabled = !hasEvidence() || state.ocrRunning || state.activityFileLoading;
        submitBtn.setAttribute('aria-busy', state.ocrRunning || state.activityFileLoading ? 'true' : 'false');
      } else {
        updateSubmitLabelForSelection();
        submitBtn.disabled = state.isFetchingOptions;
        submitBtn.setAttribute('aria-busy', state.isFetchingOptions ? 'true' : 'false');
      }
    };

    const hasScreenshot = () => state.method === 'screenshot' && Boolean(fileInput.files && fileInput.files[0]);
    const hasActivityLink = () => state.method === 'link' && Boolean(String(activityUrlInput.value || '').trim());
    const hasEvidence = () => hasScreenshot() || hasActivityLink()
      || (state.method === 'screenshot' && Boolean(state.activityFile));

    // A screenshot still has to be read; an activity file already filled the form.
    const syncStepOneAction = () => {
      const blocked = !hasEvidence() || state.activityFileLoading;
      if (analyseBtn) analyseBtn.disabled = blocked;
      submitBtn.disabled = blocked;
      setStepOneActionLabel(state.method === 'link' || hasEvidence() && (!hasScreenshot() || state.ocrResult !== null)
        ? STEP_ONE_CONTINUE_LABEL
        : STEP_ONE_ANALYSE_LABEL);
    };

    // Only the chosen method is sent: inputs of the other methods are disabled.
    const updateMethodUi = () => {
      if (!methodTabs.length) return;
      methodTabs.forEach((tab) => {
        const selected = tab.dataset.runProofMethod === state.method;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
      });
      const isScreenshot = state.method === 'screenshot';
      const isLink = state.method === 'link';
      fileInput.disabled = !isScreenshot;
      if (activityFileInput) activityFileInput.disabled = !isScreenshot;
      activityUrlInput.disabled = !isLink;
      trainingFields.forEach((field) => { field.hidden = !isScreenshot; });
      if (ocrTrainingConsentCheckbox) ocrTrainingConsentCheckbox.disabled = !isScreenshot;
      if (analyseBtn) analyseBtn.hidden = state.method === 'sync';
      if (analyseHint) analyseHint.hidden = true;
      descEl.textContent = isLink ? LINK_FLOW_DESCRIPTION : state.modeConfig.description;
      if (state.currentStep === 1 && !state.onDateStep) {
        submitBtn.hidden = state.method === 'sync';
        setStepIndicator(2, isLink ? 'Add activity link' : isScreenshot ? 'Add and analyze proof' : 'Choose how to submit');
        syncStepOneAction();
      }
      updateLinkEventsNote();
    };

    const setMethod = (method) => {
      if (method === state.method) return;
      state.method = method;
      updateMethodUi();
      if (state.hasReachedTargetStep) recomputeAlignment();
    };

    const requestMethod = (method) => {
      if (method === state.method) return;
      state.pendingMethod = method;
      if (requestOcrInterrupt('switch-method')) return;
      setMethod(method);
    };

    const updateLinkEventsNote = () => {
      if (!linkEventsNote) return;
      const names = (state.options || [])
        .filter((item) => item && !item.isPersonalRecord && item.requiresScreenshot === true && isOptionAligned(item))
        .map((item) => String(item.eventTitle || 'Event'));
      linkEventsNote.textContent = names.length
        ? 'A link is not enough for: ' + names.join(', ') + '. Use the Screenshot tab to submit to ' + (names.length === 1 ? 'this event.' : 'these events.')
        : '';
    };

    const validateActivityLink = () => {
      const raw = String(activityUrlInput.value || '').trim();
      let message = '';
      let url = null;
      try { url = new URL(raw); } catch (_error) { /* reported below */ }
      if (!raw) message = 'Paste the link to your activity.';
      else if (!url || url.protocol !== 'https:') message = 'Enter a full link starting with https://.';
      else if (LINK_SHORT_HOSTS.includes(url.hostname)) message = 'Short links are not accepted. Follow the steps below to get the full link.';
      else if (!LINK_HOSTS.includes(url.hostname)) message = 'Only Strava, Garmin Connect and COROS activity links are supported.';
      else if (!/\/activit(?:y|ies)\/\d+/.test(url.pathname) && !url.searchParams.get('labelId')) message = 'This does not look like a link to a single activity.';
      setFieldError('runProofActivityUrlError', 'activityUrl', message);
      activityUrlInput.setAttribute('aria-invalid', message ? 'true' : 'false');
      return !message;
    };

    const continueWithLink = () => {
      if (!validateActivityLink()) {
        activityUrlInput.focus();
        return;
      }
      // Drop anything read from a screenshot or file, so it is not sent with the link.
      if (state.activityFile || (fileInput.files && fileInput.files[0])) {
        clearActivityFile();
        fileInput.value = '';
        clearFilePreview();
        clearOcrState();
        clearRunDetailFields();
      }
      goToStep(2);
    };

    const clearFilePreview = () => {
      if (state.previewUrl) {
        URL.revokeObjectURL(state.previewUrl);
        state.previewUrl = '';
      }
      previewImage.removeAttribute('src');
      uploadPreview.hidden = true;
      uploadActions.hidden = true;
      uploadInitial.hidden = false;
    };

    const setFilePreview = (file) => {
      clearFilePreview();
      if (!file) return;
      state.previewUrl = URL.createObjectURL(file);
      previewImage.src = state.previewUrl;
      uploadPreview.hidden = false;
      uploadActions.hidden = false;
      uploadInitial.hidden = true;
    };

    const setSelectedFileFromDrop = (file) => {
      if (!file) return;
      state.source = 'screenshot';
      clearOcrState();
      clearRunDetailFields();
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      setFilePreview(file);
      recordOcrEvent('screenshot_selected');
      void ensureOcrScriptsLoaded().catch(() => {});
      validateImage();
      computeImageHash(file).then((hash) => {
        if (imageHashInput) imageHashInput.value = hash;
      });
      syncStepOneAction();
      setOcrStatus(OCR_READY_STATUS + ' ' + OCR_ESTIMATE_LABEL);
      if (analyseHint) analyseHint.hidden = true;
    };

    const hideNameMismatchState = () => {
      if (nameMismatchDialog) nameMismatchDialog.hidden = true;
      if (nameMismatchDetail) nameMismatchDetail.textContent = '';
      if (nameMismatchInput) nameMismatchInput.value = '0';
      state.pendingNameMismatchAction = '';
      const confirmOverlay = document.getElementById('runProofNameMismatchConfirm');
      if (confirmOverlay) confirmOverlay.hidden = true;
    };

    const clearOcrState = () => {
      if (state.ocrRunning) recordOcrEvent('analysis_cancelled', { latencyMs: Date.now() - state.analysisStartedAt, resultStatus: 'cancelled' });
      state.ocrRunId += 1;
      state.ocrRunning = false;
      uploadDropzone.setAttribute('aria-busy', 'false');
      if (analyseBtn) analyseBtn.setAttribute('aria-busy', 'false');
      state.ocrResult = null;
      state.ocrDateSuggestion = '';
      if (dateSuggestionEl) dateSuggestionEl.hidden = true;
      setOcrStatus(OCR_WAITING_STATUS);
      if (analyseHint) analyseHint.hidden = true;
      if (ocrResultsEl) ocrResultsEl.hidden = true;
      if (ocrWarningEl) ocrWarningEl.hidden = true;
      if (ocrDistanceInput) ocrDistanceInput.value = '';
      if (ocrTimeInput) ocrTimeInput.value = '';
      if (ocrElevationInput) ocrElevationInput.value = '';
      if (ocrStepsInput) ocrStepsInput.value = '';
      if (ocrDateInput) ocrDateInput.value = '';
      if (ocrLocationInput) ocrLocationInput.value = '';
      if (ocrRunTypeExtractedInput) ocrRunTypeExtractedInput.value = '';
      if (ocrRawTextInput) ocrRawTextInput.value = '';
      if (ocrConfidenceInput) ocrConfidenceInput.value = '';
      if (ocrDistanceMismatchInput) ocrDistanceMismatchInput.value = '';
      if (ocrTimeMismatchInput) ocrTimeMismatchInput.value = '';
      if (ocrElevationMismatchInput) ocrElevationMismatchInput.value = '';
      if (ocrStepsMismatchInput) ocrStepsMismatchInput.value = '';
      if (ocrDateMismatchInput) ocrDateMismatchInput.value = '';
      if (ocrLocationMismatchInput) ocrLocationMismatchInput.value = '';
      if (ocrRunTypeMismatchInput) ocrRunTypeMismatchInput.value = '';
      if (ocrDetectedSourceInput) ocrDetectedSourceInput.value = '';
      if (ocrParserVersionInput) ocrParserVersionInput.value = '';
      if (ocrPassInput) ocrPassInput.value = '';
      if (ocrQualityFlagsInput) ocrQualityFlagsInput.value = '';
      if (ocrExtractedNameInput) ocrExtractedNameInput.value = '';
      if (ocrNameMatchStatusInput) ocrNameMatchStatusInput.value = 'not_checked';
      if (imageHashInput) imageHashInput.value = '';
      if (autoFillBannerEl) autoFillBannerEl.hidden = true;
      if (ocrSummaryEl) ocrSummaryEl.textContent = '';
      if (detectedSourceEl) {
        detectedSourceEl.textContent = '';
        detectedSourceEl.hidden = true;
      }
      if (nameMatchEl) {
        nameMatchEl.textContent = '';
        nameMatchEl.className = 'run-proof-name-match';
        nameMatchEl.hidden = true;
      }
      hideNameMismatchState();
      if (submitReviewOverlay) submitReviewOverlay.hidden = true;
      if (postSubmitOverlay) postSubmitOverlay.hidden = true;
    };

    const clearRunDetailFields = () => {
      distanceInput.value = '';
      hoursInput.value = '';
      minutesInput.value = '';
      secondsInput.value = '';
      elapsedInput.value = '';
      locationInput.value = '';
      if (elevationInput) elevationInput.value = '';
      if (stepsInput) stepsInput.value = '';
      runTypeInput.value = '';
      chipList.querySelectorAll('.run-proof-chip').forEach((chip) => {
        chip.classList.remove('is-selected');
        chip.setAttribute('aria-checked', 'false');
      });
      // Changing the screenshot must not lose the values read from the activity file.
      applyActivityFile();
    };

    const applyActivityFile = () => {
      const file = state.activityFile;
      if (!file) return;
      const totalSeconds = Math.round(Number(file.elapsedMs || 0) / 1000);
      applyOcrAutoFill({
        distance: { valueKm: Number(file.distanceKm) },
        time: {
          totalMs: totalSeconds * 1000,
          hours: Math.floor(totalSeconds / 3600),
          minutes: Math.floor((totalSeconds % 3600) / 60),
          seconds: totalSeconds % 60
        },
        date: file.runDate,
        elevationGain: file.elevationGain === null ? null : { value: file.elevationGain },
        steps: file.steps,
        runType: file.runType
      }, 'activity file');
      if (file.device && trackingAppDeviceInput && !String(trackingAppDeviceInput.value || '').trim()) {
        trackingAppDeviceInput.value = file.device;
      }
    };

    const clearActivityFile = () => {
      state.activityFileRequestId += 1;
      state.activityFile = null;
      state.activityFileLoading = false;
      if (!activityFileInput) return;
      activityFileInput.value = '';
      activityFileStatus.textContent = '';
      activityFileRemove.hidden = true;
      setFieldError('runProofActivityFileError', 'activityFile', '');
    };

    const readActivityFile = async () => {
      const file = activityFileInput.files && activityFileInput.files[0];
      if (!file) return;
      const previousDevice = state.activityFile && state.activityFile.device;
      const requestId = state.activityFileRequestId + 1;
      state.activityFileRequestId = requestId;
      state.activityFile = null;
      state.activityFileLoading = true;
      if (previousDevice && trackingAppDeviceInput && trackingAppDeviceInput.value === previousDevice) {
        trackingAppDeviceInput.value = '';
      }
      setFieldError('runProofActivityFileError', 'activityFile', '');
      activityFileStatus.textContent = 'Reading your activity file...';
      syncStepOneAction();

      let errorText = '';
      let activity = null;
      if (!/\.(fit|tcx)$/i.test(file.name)) {
        errorText = 'Upload a .FIT or .TCX activity file.';
      } else if (file.size > maxImageBytes) {
        errorText = 'Activity file must be 5MB or smaller.';
      } else {
        try {
          const body = new FormData();
          body.append('_csrf', form.querySelector('[name="_csrf"]')?.value || '');
          body.append('activityFile', file);
          const response = await fetch('/runner/submissions/activity-file/preview', {
            method: 'POST',
            body,
            credentials: 'same-origin',
            headers: { Accept: 'application/json' }
          });
          const payload = await response.json();
          if (response.ok && payload.success === true) activity = payload.activity;
          else errorText = String(payload.message || 'We could not read this activity file.');
        } catch (_error) {
          errorText = 'We could not read this file right now. Check your connection and try again.';
        }
      }
      // The runner removed this file or chose another one while it was being read.
      if (requestId !== state.activityFileRequestId) return;

      if (!activity) {
        clearActivityFile();
        setFieldError('runProofActivityFileError', 'activityFile', errorText);
        syncStepOneAction();
        return;
      }
      state.activityFileLoading = false;
      state.activityFile = activity;
      setFieldError('runProofImageError', 'image', '');
      clearRunDetailFields();
      if (state.ocrResult && state.ocrResult.confidence > 0) {
        applyOcrAutoFill({ ...state.ocrResult, date: activity.runDate });
        updateOcrComparison();
      }
      activityFileStatus.textContent = 'Read from file: ' + [
        activity.runDate,
        activity.distanceKm + ' km',
        formatSeconds(Number(activity.elapsedMs) / 1000),
        activity.device
      ].filter(Boolean).join(' | ');
      activityFileRemove.hidden = false;
      syncStepOneAction();
    };

    if (activityFileInput) {
      activityFileInput.addEventListener('change', () => { void readActivityFile(); });
      activityFileRemove.addEventListener('click', () => {
        clearActivityFile();
        clearRunDetailFields();
        if (trackingAppDeviceInput) trackingAppDeviceInput.value = '';
        if (state.ocrResult && state.ocrResult.confidence > 0) applyOcrAutoFill(state.ocrResult);
        syncStepOneAction();
        activityFileInput.focus();
      });
    }

    const formatOcrTime = (time) => {
      if (!time) return 'N/A';
      const parts = [
        time.hours > 0 ? time.hours + 'h' : '',
        String(time.minutes).padStart(2, '0') + 'm',
        String(time.seconds).padStart(2, '0') + 's'
      ].filter(Boolean);
      return parts.join(' ');
    };

    const updateOcrComparison = () => {
      if (!state.ocrResult) return;

      const formDistKm = Number(distanceInput.value);
      const parts = parseDurationParts();
      const formMs = (parts.h * 3600 + parts.m * 60 + parts.s) * 1000;

      const comparison = window.RunProofIntegrity
        ? window.RunProofIntegrity.compareWithForm(state.ocrResult, {
          distanceKm: formDistKm,
          elapsedMs: formMs,
          runDate: runDateInput.value,
          runLocation: locationInput.value,
          runType: runTypeInput.value,
          elevationGain: elevationInput ? elevationInput.value : '',
          steps: stepsInput ? stepsInput.value : ''
        })
        : window.OcrProofReader.compareWithForm(state.ocrResult, formDistKm, formMs);

      if (ocrDistanceMismatchInput) ocrDistanceMismatchInput.value = comparison.distanceMismatch ? '1' : '0';
      if (ocrTimeMismatchInput) ocrTimeMismatchInput.value = comparison.timeMismatch ? '1' : '0';
      if (ocrElevationMismatchInput) ocrElevationMismatchInput.value = comparison.elevationMismatch ? '1' : '0';
      if (ocrStepsMismatchInput) ocrStepsMismatchInput.value = comparison.stepsMismatch ? '1' : '0';
      if (ocrDateMismatchInput) ocrDateMismatchInput.value = comparison.dateMismatch ? '1' : '0';
      if (ocrLocationMismatchInput) ocrLocationMismatchInput.value = comparison.locationMismatch ? '1' : '0';
      if (ocrRunTypeMismatchInput) ocrRunTypeMismatchInput.value = comparison.runTypeMismatch ? '1' : '0';

      if (ocrWarningEl) {
        const warnings = Array.isArray(comparison.warnings) ? comparison.warnings : [];
        const categoryWarnings = getRegisteredCategoryMismatchWarnings();
        const accumulatedWarnings = getImplausibleAccumulatedActivityWarnings();
        const allWarnings = warnings.concat(categoryWarnings, accumulatedWarnings);
        if (allWarnings.length > 0) {
          ocrWarningEl.innerHTML = '<strong>Possible mismatch detected</strong><br>' + allWarnings.map(escapeHtml).join('<br>');
          ocrWarningEl.hidden = false;
        } else {
          ocrWarningEl.hidden = true;
        }
      }
    };

    const computeImageHash = (file) => {
      if (!file || !window.crypto || !window.crypto.subtle) return Promise.resolve('');
      return file.arrayBuffer().then((buf) => {
        return window.crypto.subtle.digest('SHA-256', buf);
      }).then((hashBuf) => {
        return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }).catch(() => '');
    };

    const SOURCE_LABELS = {
      strava: 'Strava',
      nike: 'Nike Run Club',
      garmin: 'Garmin Connect',
      apple: 'Apple Health',
      google: 'Google Fit',
      coros: 'COROS',
      unknown: ''
    };

    const namesMatch = (ocrName, accountName) => {
      const ocrNameLower = String(ocrName || '').trim().toLowerCase();
      const accountNameLower = String(accountName || '').trim().toLowerCase();
      if (!ocrNameLower || !accountNameLower) return false;

      // Exact / substring match
      if (
        ocrNameLower === accountNameLower ||
        ocrNameLower.includes(accountNameLower) ||
        accountNameLower.includes(ocrNameLower)
      ) {
        return true;
      }

      // Both first and last name appear in OCR text
      const parts = accountNameLower.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        const first = parts[0];
        const last = parts[parts.length - 1];
        if (ocrNameLower.includes(first) && ocrNameLower.includes(last)) {
          return true;
        }
      }

      // Fuzzy fallback — OCR often introduces 1-2 character substitutions
      // (e.g. "Sagorsor" → "Sagorcer"). Compare each account name part against
      // each OCR word: if positional character similarity ≥ 75%, treat as matched.
      const charSim = (a, b) => {
        if (!a || !b) return 0;
        const longer  = a.length >= b.length ? a : b;
        const shorter = a.length >= b.length ? b : a;
        if (longer.length === 0) return 1;
        let matches = 0;
        for (let i = 0; i < shorter.length; i++) {
          if (longer[i] === shorter[i]) matches++;
        }
        return matches / longer.length;
      };
      const accountParts = accountNameLower.split(/\s+/).filter(Boolean);
      const ocrWords = ocrNameLower.split(/\s+/).filter(Boolean);
      const allPartsClose = accountParts.every((part) =>
        ocrWords.some((word) => charSim(part, word) >= 0.75)
      );
      return allPartsClose;
    };

    const setNameAnalysis = (result) => {
      const extractedName = String(result && result.name ? result.name : '').trim();
      const identity = window.HelloRunOcrIdentity && typeof window.HelloRunOcrIdentity.evaluateNameMatch === 'function'
        ? window.HelloRunOcrIdentity.evaluateNameMatch({
          extractedName,
          accountName: modal.dataset.runnerName || runnerName,
          displayName: runnerDisplayName,
          hadOcrSignal: Boolean(result && (result.rawText || result.ok || result.confidence > 0))
        })
        : {
          status: extractedName && runnerName && namesMatch(extractedName, runnerName) ? 'matched' : (extractedName ? 'mismatched' : 'not_detected'),
          matchedAgainst: '',
          extractedName
        };
      let status = identity.status || 'not_checked';
      hideNameMismatchState();

      if (ocrExtractedNameInput) ocrExtractedNameInput.value = extractedName;
      if (ocrNameMatchStatusInput) ocrNameMatchStatusInput.value = status;

      if (!nameMatchEl) return status;

      if (status === 'matched') {
        nameMatchEl.textContent = '';
        const _matchLabel = document.createElement('span');
        _matchLabel.textContent = identity.matchedAgainst === 'display_name' ? 'Display name matches \u00b7 ' : 'Name matches \u00b7 ';
        const _matchName = document.createElement('strong');
        _matchName.textContent = extractedName;
        nameMatchEl.appendChild(_matchLabel);
        nameMatchEl.appendChild(_matchName);
        nameMatchEl.className = 'run-proof-name-match run-proof-name-match--ok';
        nameMatchEl.hidden = false;
        return status;
      }

      if (status === 'mismatched') {
        // Hide the inline badge — the dialog below is the sole mismatch signal
        if (nameMatchEl) nameMatchEl.hidden = true;
        if (nameMismatchDialog && nameMismatchDetail) {
          nameMismatchDetail.textContent = 'The screenshot shows the name "' + extractedName + '", but your account is registered as "' + runnerNameDisplay + '".';
          nameMismatchDialog.hidden = false;
        }
        return status;
      }

      if (status === 'not_detected') {
        nameMatchEl.textContent = 'Name not detected';
        nameMatchEl.className = 'run-proof-name-match run-proof-name-match--neutral';
        nameMatchEl.hidden = false;
        return status;
      }

      nameMatchEl.hidden = true;
      return status;
    };

    const applyOcrAutoFill = (result, sourceLabel = 'screenshot') => {
      let filled = false;
      state.ocrDateSuggestion = '';
      if (dateSuggestionEl) dateSuggestionEl.hidden = true;
      if (result.distance && result.distance.valueKm > 0 && !String(distanceInput.value || '').trim()) {
        distanceInput.value = String(result.distance.valueKm);
        distanceInput.dispatchEvent(new Event('input', { bubbles: true }));
        filled = true;
      }
      if (result.time && result.time.totalMs > 0 && ![hoursInput, minutesInput, secondsInput].some((input) => String(input.value || '').trim())) {
        hoursInput.value = String(result.time.hours);
        minutesInput.value = String(result.time.minutes).padStart(2, '0');
        secondsInput.value = String(result.time.seconds).padStart(2, '0');
        hoursInput.dispatchEvent(new Event('input', { bubbles: true }));
        filled = true;
      }
      if (result.date) {
        const chosenDate = getSelectedRunDateKey();
        if (!chosenDate) {
          runDateInput.value = result.date;
          filled = true;
          validateDate();
          recomputeAlignment();
        } else if (chosenDate !== result.date) {
          state.ocrDateSuggestion = result.date;
          if (dateSuggestionText) dateSuggestionText.textContent = 'Your ' + sourceLabel + ' suggests ' + result.date + '. You chose ' + chosenDate + '.';
          if (dateSuggestionEl) dateSuggestionEl.hidden = false;
        }
      }
      if (result.elevationGain && result.elevationGain.value >= 0 && elevationInput && !String(elevationInput.value || '').trim()) {
        elevationInput.value = String(result.elevationGain.value);
        elevationInput.dispatchEvent(new Event('input', { bubbles: true }));
        filled = true;
      }
      if (result.steps !== null && result.steps !== undefined && stepsInput && !String(stepsInput.value || '').trim()) {
        stepsInput.value = String(result.steps);
        stepsInput.dispatchEvent(new Event('input', { bubbles: true }));
        filled = true;
      }
      if (result.location && locationInput && !String(locationInput.value || '').trim()) {
        locationInput.value = result.location;
        locationInput.dispatchEvent(new Event('input', { bubbles: true }));
        filled = true;
      }
      if (result.runType && chipList && runTypeInput && !String(runTypeInput.value || '').trim()) {
        const chip = chipList.querySelector('[data-run-type="' + result.runType + '"]');
        if (chip) {
          runTypeInput.value = result.runType;
          chipList.querySelectorAll('.run-proof-chip').forEach((node) => {
            const isSelected = node === chip;
            node.classList.toggle('is-selected', isSelected);
            node.setAttribute('aria-checked', isSelected ? 'true' : 'false');
          });
          filled = true;
        }
      }
      if (filled && autoFillBannerEl) {
        autoFillBannerEl.textContent = 'Blank fields were filled from your ' + sourceLabel + '. Your existing values were kept.';
        autoFillBannerEl.hidden = false;
      }
    };

    if (useDetectedDateBtn) useDetectedDateBtn.addEventListener('click', () => {
      if (!state.ocrDateSuggestion) return;
      runDateInput.value = state.ocrDateSuggestion;
      state.ocrDateSuggestion = '';
      if (dateSuggestionEl) dateSuggestionEl.hidden = true;
      validateDate();
      recomputeAlignment();
      updateOcrComparison();
    });
    if (keepChosenDateBtn) keepChosenDateBtn.addEventListener('click', () => {
      state.ocrDateSuggestion = '';
      if (dateSuggestionEl) dateSuggestionEl.hidden = true;
      updateOcrComparison();
    });

    const focusEventSelectionPanel = () => {
      if (!eventsList || typeof eventsList.focus !== 'function') return;
      window.requestAnimationFrame(() => {
        if (step2Panel && step2Panel.hidden) return;
        eventsList.focus({ preventScroll: true });
        eventsList.scrollIntoView({ block: 'nearest' });
      });
    };

    const setBackButtonMode = (mode) => {
      if (!backBtn) return;
      const isClose = mode === 'close';
      const s = backBtn.querySelector('.run-proof-btn-text');
      if (s) s.textContent = isClose ? 'Close' : 'Back';
      backBtn.setAttribute('aria-label', isClose ? 'Close' : 'Back');
      backBtn.dataset.tooltip = isClose ? 'Close' : 'Back';
      const icon = backBtn.querySelector('[data-lucide]');
      if (icon) icon.setAttribute('data-lucide', isClose ? 'x' : 'arrow-left');
      if (window.lucide) window.lucide.createIcons({ nodes: [backBtn] });
    };

    const setStepIndicator = (step, label) => {
      if (!stepIndicator) return;
      const count = 'Step ' + step + ' of 3';
      const fullLabel = count + ' \u2014 ' + label;
      stepIndicator.dataset.currentStep = String(step);
      stepIndicator.setAttribute('aria-label', fullLabel);
      if (stepCount && stepDetail) {
        stepCount.textContent = count;
        stepDetail.textContent = '\u2014 ' + label;
        return;
      }
      stepIndicator.textContent = fullLabel;
    };

    // Page 1 of 3 \u2014 pick the run date; this drives which joined events the proof
    // can be submitted to before the user uploads anything.
    const showDateStep = () => {
      setFlowPhase(FLOW_PHASES.DATE);
      if (dateStepPanel) dateStepPanel.hidden = false;
      if (step1Panel) step1Panel.hidden = true;
      if (step2Panel) step2Panel.hidden = true;
      state.onDateStep = true;
      state.currentStep = 1;
      setBackButtonMode('close');
      setStepIndicator(1, 'Choose run date');
      submitBtn.hidden = true;
      validateDate();
      updateDatePreview();
      if (runDateInput && typeof runDateInput.focus === 'function') {
        window.requestAnimationFrame(() => {
          try { runDateInput.focus({ preventScroll: true }); } catch (_error) { /* noop */ }
        });
      }
    };

    const goToStep = (step) => {
      if (dateStepPanel) dateStepPanel.hidden = true;
      state.onDateStep = false;
      if (step === 1) {
        setFlowPhase(FLOW_PHASES.PROOF);
        if (step1Panel) step1Panel.hidden = false;
        if (step2Panel) step2Panel.hidden = true;
        state.currentStep = 1;
        // The date step now precedes upload, so back returns there.
        setBackButtonMode('back');
        setStepIndicator(2, 'Add and analyze proof');
        submitBtn.hidden = false;
        syncStepOneAction();
        submitBtn.setAttribute('aria-busy', 'false');
        updateMethodUi();
        if (analyseHint) analyseHint.hidden = true;
        // The pressed button is now hidden. Keep focus in the dialog so Tab and Escape still work.
        dialog.focus({ preventScroll: true });
      } else {
        setFlowPhase(FLOW_PHASES.REVIEW);
        // Reading a screenshot resets the date prompt, so the file has the last word.
        applyActivityFile();
        if (!state.hasReachedTargetStep) {
          state.hasReachedTargetStep = true;
          recomputeAlignment();
        }
        if (step1Panel) step1Panel.hidden = true;
        if (step2Panel) step2Panel.hidden = false;
        state.currentStep = 2;
        setBackButtonMode('back');
        submitBtn.hidden = false;
        setStepIndicator(3, 'Select event, review details, and submit');
        toggleSubmitState();
        focusEventSelectionPanel();
      }
    };

    const runOcrAnalysis = (file) => {
      if (!file) return;

      if (!window.OcrProofReader) {
        state.ocrRunning = false;
        state.ocrResult = {
          ok: false,
          errorCode: 'OCR_READER_MISSING',
          errorMessage: 'Image analysis is unavailable. Continue by entering your run details manually.'
        };
        if (ocrResultsEl && ocrSummaryEl) {
          ocrSummaryEl.textContent = 'Image analysis is unavailable. Continue by entering your run details manually.';
          ocrResultsEl.hidden = false;
        }
        goToStep(2);
        return;
      }

      clearOcrState();
      state.ocrRunning = true;
      state.analysisStartedAt = Date.now();
      recordOcrEvent('analysis_started');
      setFlowPhase(FLOW_PHASES.OCR_PROCESSING);
      uploadDropzone.setAttribute('aria-busy', 'true');
      if (analyseBtn) analyseBtn.setAttribute('aria-busy', 'true');
      const runId = state.ocrRunId;

      setOcrStatus('Starting analysis...', { withEstimate: true });
      if (analyseHint) {
        analyseHint.textContent = OCR_ANALYSING_HINT;
        analyseHint.hidden = false;
      }

      const ocrTimeout = new Promise((_, reject) => setTimeout(() => reject(new Error('OCR timed out')), OCR_ANALYSIS_TIMEOUT_MS));

      Promise.race([window.OcrProofReader.extractRunData(file, (status, progress) => {
        if (ocrStatusEl && state.ocrRunning && runId === state.ocrRunId) {
          if (status === 'loading tesseract core') {
            setOcrStatus('Loading OCR engine...', { withEstimate: true });
          } else if (status === 'initializing tesseract') {
            setOcrStatus('Initialising OCR engine...', { withEstimate: true });
          } else if (status === 'loading language traineddata') {
            const pct = Math.round((progress || 0) * 100);
            setOcrStatus('Downloading language data' + (pct > 0 ? '... ' + pct + '%' : '...'), { withEstimate: true });
          } else if (status === 'initializing api') {
            setOcrStatus('Preparing image reader...', { withEstimate: true });
          } else if (status === 'recognizing text') {
            const pct = Math.round((progress || 0) * 100);
            setOcrStatus('Reading image' + (pct > 0 ? '... ' + pct + '%' : '...'), { withEstimate: true });
          } else if (status === 'preprocessing image') {
            setOcrStatus('Preparing screenshot...', { withEstimate: true });
          } else if (status === 'preprocessed image ready') {
            setOcrStatus('Reading enhanced screenshot...', { withEstimate: true });
          } else if (status === 'retrying original image') {
            setOcrStatus('Trying the original screenshot...', { withEstimate: true });
          }
        }
      }), ocrTimeout]).then((result) => {
        if (runId !== state.ocrRunId) return;
        state.ocrRunning = false;
        uploadDropzone.setAttribute('aria-busy', 'false');
        if (analyseBtn) analyseBtn.setAttribute('aria-busy', 'false');
        state.ocrResult = result;
        recordOcrEvent('analysis_completed', {
          latencyMs: Date.now() - state.analysisStartedAt,
          resultStatus: result.confidence > 0 && (result.distance || result.time) ? 'complete' : 'partial',
          detectedPlatform: result.detectedSource || 'unknown',
          fieldsDetected: detectedFields(result)
        });

        setOcrStatus(OCR_READY_STATUS, { hidden: true });
        if (analyseHint) analyseHint.hidden = true;

        if (ocrDistanceInput) ocrDistanceInput.value = result.distance ? String(result.distance.valueKm) : '';
        if (ocrTimeInput) ocrTimeInput.value = result.time ? String(result.time.totalMs) : '';
        if (ocrElevationInput) ocrElevationInput.value = result.elevationGain ? String(result.elevationGain.value) : '';
        if (ocrStepsInput) ocrStepsInput.value = result.steps !== null && result.steps !== undefined ? String(result.steps) : '';
        if (ocrDateInput) ocrDateInput.value = result.date || '';
        if (ocrLocationInput) ocrLocationInput.value = result.location || '';
        if (ocrRunTypeExtractedInput) ocrRunTypeExtractedInput.value = result.runType || '';
        if (ocrRawTextInput) ocrRawTextInput.value = result.rawText || '';
        if (ocrConfidenceInput) ocrConfidenceInput.value = String(result.confidence || 0);
        if (ocrDetectedSourceInput) ocrDetectedSourceInput.value = result.detectedSource || '';
        if (ocrParserVersionInput) ocrParserVersionInput.value = result.parserVersion || '';
        if (ocrPassInput) ocrPassInput.value = result.ocrPass || result.pass || '';
        if (ocrQualityFlagsInput) ocrQualityFlagsInput.value = Array.isArray(result.qualityFlags) ? result.qualityFlags.join(',') : '';
        setNameAnalysis(result);

        if (result.confidence > 0 && (result.distance || result.time)) {
          if (ocrResultsEl && ocrSummaryEl) {
            const parts = [];
            if (result.distance) parts.push(result.distance.value + ' ' + result.distance.unit + (result.distance.unit === 'mi' ? ' (' + result.distance.valueKm + ' km)' : ''));
            if (result.time) parts.push(formatOcrTime(result.time));
            if (result.pace) parts.push('Pace ' + result.pace.label);
            ocrSummaryEl.textContent = 'Detected from image: ' + parts.join(' | ');
            ocrResultsEl.hidden = false;
          }
          if (detectedSourceEl && result.detectedSource && result.detectedSource !== 'unknown') {
            const sourceLabel = SOURCE_LABELS[result.detectedSource] || result.detectedSource;
            detectedSourceEl.textContent = 'Detected: ' + sourceLabel;
            detectedSourceEl.hidden = false;
          }
          applyOcrAutoFill(result);
          updateOcrComparison();
        } else {
          if (ocrResultsEl && ocrSummaryEl) {
            ocrSummaryEl.textContent = result.errorMessage || 'We could not read the screenshot automatically. You can continue by entering the details manually.';
            ocrResultsEl.hidden = false;
          }
        }
        goToStep(2);
      }).catch(() => {
        if (runId !== state.ocrRunId) return;
        state.ocrRunning = false;
        uploadDropzone.setAttribute('aria-busy', 'false');
        if (analyseBtn) analyseBtn.setAttribute('aria-busy', 'false');
        state.ocrResult = {
          ok: false,
          errorCode: 'OCR_TIMEOUT',
          errorMessage: 'We could not read the screenshot automatically. You can continue by entering the details manually.'
        };
        recordOcrEvent('analysis_failed', { latencyMs: Date.now() - state.analysisStartedAt, resultStatus: 'timeout' });
        setOcrStatus(OCR_READY_STATUS, { hidden: true });
        if (analyseHint) analyseHint.hidden = true;
        if (ocrResultsEl && ocrSummaryEl) {
          ocrSummaryEl.textContent = 'We could not read the screenshot automatically. You can continue by entering the details manually.';
          ocrResultsEl.hidden = false;
        }
        goToStep(2);
      });
    };

    const validateEvents = () => {
      if (state.selectedRegistrationIds.size > 0) {
        const imageOnly = hasScreenshot() ? null : getSelectedOptions().find((item) => item.requiresScreenshot === true);
        setFieldError('runProofEventsError', 'events', imageOnly
          ? String(imageOnly.eventTitle || 'This event') + ' needs an activity screenshot. Go back and add one, or deselect this event.'
          : '');
        return !imageOnly;
      }
      setFieldError('runProofEventsError', 'events', 'Select at least one eligible event.');
      return false;
    };

    const validateDate = () => {
      const raw = String(runDateInput.value || '').trim();
      if (!raw) {
        setFieldError('runProofDateError', 'runDate', 'Date is required.');
        return false;
      }

      const selectedDate = new Date(raw + 'T00:00:00');
      if (Number.isNaN(selectedDate.getTime())) {
        setFieldError('runProofDateError', 'runDate', 'Date is invalid.');
        return false;
      }

      const today = new Date(getTodayIsoDate() + 'T23:59:59');
      if (selectedDate.getTime() > today.getTime()) {
        setFieldError('runProofDateError', 'runDate', 'Date cannot be in the future.');
        return false;
      }

      setFieldError('runProofDateError', 'runDate', '');
      return true;
    };

    const validateDistance = () => {
      const required = getSelectedOptions().some((item) => item.isPersonalRecord || item.requiresDistance !== false);
      const raw = String(distanceInput.value || '').trim();
      if (!raw && !required) {
        setFieldError('runProofDistanceError', 'distanceKm', '');
        return true;
      }
      const value = Number(distanceInput.value);
      if (!Number.isFinite(value) || value <= 0) {
        setFieldError('runProofDistanceError', 'distanceKm', 'Distance must be a positive number.');
        return false;
      }
      if (value > 500) {
        setFieldError('runProofDistanceError', 'distanceKm', 'Distance must be 500 km or less.');
        return false;
      }
      setFieldError('runProofDistanceError', 'distanceKm', '');
      return true;
    };

    const parseDurationParts = () => {
      const h = Number.parseInt(hoursInput.value || '0', 10);
      const m = Number.parseInt(minutesInput.value || '0', 10);
      const s = Number.parseInt(secondsInput.value || '0', 10);
      return {
        h: Number.isInteger(h) ? h : NaN,
        m: Number.isInteger(m) ? m : NaN,
        s: Number.isInteger(s) ? s : NaN
      };
    };

    const validateDuration = () => {
      const parts = parseDurationParts();
      if ([parts.h, parts.m, parts.s].some((n) => !Number.isInteger(n) || n < 0)) {
        setFieldError('runProofDurationError', 'elapsedTime', 'Enter duration in hours, minutes, and seconds.');
        return false;
      }

      if (parts.m > 59 || parts.s > 59 || parts.h > 99) {
        setFieldError('runProofDurationError', 'elapsedTime', 'Use valid duration values (hh up to 99, mm/ss up to 59).');
        return false;
      }

      const totalSeconds = parts.h * 3600 + parts.m * 60 + parts.s;
      if (totalSeconds <= 0) {
        setFieldError('runProofDurationError', 'elapsedTime', 'Duration must be greater than zero.');
        return false;
      }

      elapsedInput.value = [parts.h, parts.m, parts.s].map((value) => String(value).padStart(2, '0')).join(':');
      setFieldError('runProofDurationError', 'elapsedTime', '');
      return true;
    };

    const validateLocation = () => {
      const value = String(locationInput.value || '').trim();
      if (!value) {
        setFieldError('runProofLocationError', 'runLocation', 'Location is required.');
        return false;
      }
      setFieldError('runProofLocationError', 'runLocation', '');
      return true;
    };

    const validateRunType = () => {
      const value = String(runTypeInput.value || '').trim();
      if (!value) {
        setFieldError('runProofRunTypeError', 'runType', 'Select one run type.');
        return false;
      }
      setFieldError('runProofRunTypeError', 'runType', '');
      return true;
    };

    const validateTrackingAppDevice = () => {
      const value = String(trackingAppDeviceInput?.value || '').trim();
      const required = getSelectedOptions().some((item) => item.requiresTrackingDevice === true);
      if (required && !value) {
        setFieldError('runProofTrackingAppDeviceError', 'trackingAppDevice', 'Enter the tracking app or device used.');
        return false;
      }
      setFieldError('runProofTrackingAppDeviceError', 'trackingAppDevice', '');
      return true;
    };

    const validateOptionalMetrics = () => {
      let valid = true;
      const elevationRaw = String(elevationInput?.value || '').trim();
      const elevation = Number(elevationRaw);
      if (elevationRaw && (!Number.isFinite(elevation) || elevation < 0 || elevation > 20000 || !Number.isInteger(elevation))) {
        setFieldError('runProofElevationError', 'elevationGain', 'Elevation gain must be a whole number from 0 to 20,000.');
        valid = false;
      } else {
        setFieldError('runProofElevationError', 'elevationGain', '');
      }
      const stepsRaw = String(stepsInput?.value || '').trim();
      const steps = Number(stepsRaw);
      const stepsRequired = getSelectedOptions().some((item) => item.requiresSteps === true);
      if (stepsRequired && !stepsRaw) {
        setFieldError('runProofStepsError', 'steps', 'Steps are required for the selected competition.');
        valid = false;
      } else if (stepsRaw && (!Number.isFinite(steps) || steps < (stepsRequired ? 1 : 0) || steps > 200000 || !Number.isInteger(steps))) {
        setFieldError('runProofStepsError', 'steps', stepsRequired
          ? 'Steps must be a whole number from 1 to 200,000.'
          : 'Steps must be a whole number from 0 to 200,000.');
        valid = false;
      } else {
        setFieldError('runProofStepsError', 'steps', '');
      }
      return valid;
    };

    const validateImage = () => {
      if (state.method === 'link') return validateActivityLink();
      const selectedFile = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      if (!selectedFile && state.activityFile) {
        // Events that still need an image are reported beside the event list.
        setFieldError('runProofImageError', 'image', '');
        return true;
      }
      if (!selectedFile) {
        setFieldError('runProofImageError', 'image', activityFileInput
          ? 'Add a screenshot or an activity file.'
          : 'Proof image is required.');
        return false;
      }
      if (!allowedImageMimes.has(selectedFile.type)) {
        setFieldError('runProofImageError', 'image', 'Only JPG, PNG, and WebP files are allowed.');
        return false;
      }
      if (Number(selectedFile.size || 0) > maxImageBytes) {
        setFieldError('runProofImageError', 'image', 'Image must be 5MB or smaller.');
        return false;
      }
      setFieldError('runProofImageError', 'image', '');
      return true;
    };

    const validateAll = () => {
      const allValid = [
        validateEvents(),
        validateDate(),
        validateDistance(),
        validateDuration(),
        validateLocation(),
        validateRunType(),
        validateTrackingAppDevice(),
        validateOptionalMetrics(),
        validateImage()
      ].every(Boolean);

      return allValid;
    };

    const requireNameMismatchAcknowledgement = (nextAction) => {
      const isMismatch = ocrNameMatchStatusInput && ocrNameMatchStatusInput.value === 'mismatched';
      const isAcknowledged = nameMismatchInput && nameMismatchInput.value === '1';
      // Never gate on mismatch if the name was confirmed as matched
      const isConfirmedMatch = nameMatchEl && nameMatchEl.classList.contains('run-proof-name-match--ok');
      if (!isMismatch || isAcknowledged || isConfirmedMatch) return true;
      state.pendingNameMismatchAction = String(nextAction || '');
      const mismatchWarningWasVisible = Boolean(nameMismatchDialog && !nameMismatchDialog.hidden);
      if (nameMismatchDialog) nameMismatchDialog.hidden = false;
      const confirmOverlay = document.getElementById('runProofNameMismatchConfirm');
      const confirmOk = document.getElementById('runProofNameMismatchConfirmOk');
      if (confirmOverlay && mismatchWarningWasVisible) {
        confirmOverlay.hidden = false;
        if (confirmOk) confirmOk.focus();
      } else if (nameMismatchContinue) {
        nameMismatchContinue.focus();
      }
      setMessage('Review the detected name before submitting. Choose Change Screenshot or Continue Anyway.', 'error');
      return false;
    };

    const applyModeConfig = (incomingConfig) => {
      const config = {
        mode: String(incomingConfig.mode || defaultConfig.mode || 'submit').trim() || 'submit',
        title: String(incomingConfig.title || defaultConfig.title || 'Submit Run Result').trim() || 'Submit Run Result',
        description: String(incomingConfig.description || defaultConfig.description || 'Choose an activity screenshot, review the detected details, then submit to an eligible event or Personal Record.').trim(),
        submitLabel: String(incomingConfig.submitLabel || defaultConfig.submitLabel || 'Submit Run Result').trim() || 'Submit Run Result',
        submitEndpoint: String(incomingConfig.submitEndpoint || defaultConfig.submitEndpoint || '').trim()
      };

      state.modeConfig = config;
      modeInput.value = config.mode;
      titleEl.textContent = config.title;
      descEl.textContent = config.description;
      submitBtn.dataset.defaultLabel = config.submitLabel;
      setSubmitBtnLabel(config.submitLabel);
      toggleSubmitState();
    };

    const applyTriggerOverrides = (triggerElement) => {
      const overrides = {
        mode: triggerElement?.getAttribute?.('data-run-proof-mode') || '',
        title: triggerElement?.getAttribute?.('data-run-proof-title') || '',
        description: triggerElement?.getAttribute?.('data-run-proof-description') || '',
        submitLabel: triggerElement?.getAttribute?.('data-run-proof-submit-label') || '',
        submitEndpoint: triggerElement?.getAttribute?.('data-run-proof-submit-endpoint') || ''
      };

      applyModeConfig({
        ...state.modeConfig,
        ...overrides
      });
    };

    const loadEligibleOptions = async (preferredRegistrationId) => {
      state.isFetchingOptions = true;
      toggleSubmitState();
      updateDatePreview();
      setMessage('', '');
      try {
        const items = await fetchEligibleOptions();
        renderEventOptions(items, preferredRegistrationId);
        return items;
      } catch (error) {
        renderEventOptions([], '');
        setMessage(String(error?.message || 'Unable to load eligible events.'), 'error');
        return [];
      } finally {
        state.isFetchingOptions = false;
        toggleSubmitState();
        updateDatePreview();
      }
    };

    const resetFormState = () => {
      clearAllErrors();
      setMessage('', '');
      form.reset();
      setTodayDate();
      setEventsHelperText('Select each eligible event that this same activity should count toward. Personal record stays selected by default.');
      clearFilePreview();
      clearActivityFile();
      clearOcrState();
      clearRunDetailFields();
      state.method = 'screenshot';
      updateMethodUi();
      state.isSubmitting = false;
      state.currentSurface = '';
      state.emptyState = null;
      state.eligibilityContext = null;
      state.pendingDraft = null;
      state.hasReachedTargetStep = false;
      state.preferredTargetApplied = false;
      state.manuallyDeselectedTargetIds.clear();
      if (draftPrompt) draftPrompt.hidden = true;
      if (submissionAttemptInput) submissionAttemptInput.value = createSubmissionAttemptId();
      toggleSubmitState();
      showDateStep();
    };

    const runProofDraftKey = 'helloRun:runProofDraft:v1';
    const canStoreRunProofDraft = Boolean(window.HelloRunPrivacy?.functional && window.localStorage);
    const createSubmissionAttemptId = () => {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
      return 'attempt-' + Date.now() + '-' + Math.random().toString(16).slice(2);
    };
    const saveRunProofDraft = () => {
      if (!canStoreRunProofDraft) return;
      try {
        const values = {};
        [runDateInput, distanceInput, hoursInput, minutesInput, secondsInput, locationInput, elevationInput, stepsInput, runTypeInput].filter(Boolean).forEach((field) => { values[field.id] = field.value; });
        window.localStorage.setItem(runProofDraftKey, JSON.stringify({ savedAt: Date.now(), values }));
      } catch (_) {}
    };
    const syncRunTypeChip = () => {
      const restoredType = String(runTypeInput.value || '').trim();
      chipList.querySelectorAll('.run-proof-chip').forEach((chip) => {
        const selected = String(chip.dataset.runType || '') === restoredType;
        chip.classList.toggle('is-selected', selected);
        chip.setAttribute('aria-checked', selected ? 'true' : 'false');
      });
    };
    const applyRunProofDraft = (draft) => {
      Object.entries(draft?.values || {}).forEach(([id, value]) => {
        const field = document.getElementById(id);
        if (field) field.value = value;
      });
      syncRunTypeChip();
      recomputeAlignment();
      updateDatePreview();
      if (draftPrompt) draftPrompt.hidden = true;
      state.pendingDraft = null;
      setMessage(methodTabs.length
        ? 'Your saved run details were restored. Add your screenshot or link again for privacy and browser security.'
        : 'Your saved run details were restored. Select the proof image again for privacy and browser security.', 'info');
    };
    const offerRunProofDraft = () => {
      if (!canStoreRunProofDraft) return;
      try {
        const draft = JSON.parse(window.localStorage.getItem(runProofDraftKey) || 'null');
        if (!draft) return;
        if (Date.now() - Number(draft.savedAt || 0) > 7 * 24 * 60 * 60 * 1000) { window.localStorage.removeItem(runProofDraftKey); return; }
        state.pendingDraft = draft;
        if (draftPrompt) draftPrompt.hidden = false;
      } catch (_) { window.localStorage.removeItem(runProofDraftKey); }
    };
    form.addEventListener('input', saveRunProofDraft);
    if (draftResume) {
      draftResume.addEventListener('click', () => {
        if (state.pendingDraft) applyRunProofDraft(state.pendingDraft);
      });
    }
    if (draftStartOver) {
      draftStartOver.addEventListener('click', () => {
        if (canStoreRunProofDraft) window.localStorage.removeItem(runProofDraftKey);
        state.pendingDraft = null;
        if (draftPrompt) draftPrompt.hidden = true;
        resetFormState();
        setMessage('Saved entry cleared. Start with your run date.', 'info');
      });
    }

    const showModalShell = () => {
      modal.removeAttribute('hidden');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      dialog.focus();
    };

    const redirectToLogin = () => {
      const loginUrl = new URL(String(modal.dataset.loginUrl || '/login').trim() || '/login', window.location.origin);
      loginUrl.searchParams.set('redirect', '/runner/dashboard?openRunProof=1');
      window.location.href = loginUrl.pathname + loginUrl.search;
    };

    const getTriggerConfig = (triggerElement) => {
      const surface = String(triggerElement?.getAttribute?.('data-run-proof-surface') || '').trim();
      const emptyMessage = String(triggerElement?.getAttribute?.('data-run-proof-empty-message') || '').trim();
      const emptyLinkHref = String(triggerElement?.getAttribute?.('data-run-proof-empty-link-href') || '').trim();
      const emptyLinkLabel = String(triggerElement?.getAttribute?.('data-run-proof-empty-link-label') || '').trim();

      return {
        surface,
        emptyState: emptyMessage
          ? {
              type: 'error',
              text: emptyMessage,
              linkHref: emptyLinkHref,
              linkLabel: emptyLinkLabel
            }
          : null
      };
    };

    const fetchEligibleOptions = async () => {
      const response = await fetch('/runner/submissions/eligible?limit=100', {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });

      if (!response.ok) {
        throw new Error('Unable to load eligible events.');
      }

      const payload = await response.json();
      if (!payload || payload.success !== true) {
        throw new Error(payload?.message || 'Unable to load eligible events.');
      }

      state.eligibilityContext = payload.context && typeof payload.context === 'object'
        ? payload.context
        : null;
      return Array.isArray(payload.items) ? payload.items : [];
    };

    const showSurfaceMessage = (payload) => {
      if (!payload || !payload.text) return;
      if (state.currentSurface === 'runner-dashboard' && typeof window.showRunnerDashboardFlashMessage === 'function') {
        window.showRunnerDashboardFlashMessage(payload);
        return;
      }
      setMessage(payload.text, payload.type || 'error');
    };

    const parseRedirectMessage = (urlString) => {
      const fallback = { type: 'error', text: 'Unable to save your result right now.' };
      if (!urlString) return fallback;

      let parsedUrl;
      try {
        parsedUrl = new URL(urlString, window.location.origin);
      } catch (_error) {
        return fallback;
      }

      const messageText = String(parsedUrl.searchParams.get('msg') || '').trim();
      return {
        type: String(parsedUrl.searchParams.get('type') || '').trim().toLowerCase() === 'error' ? 'error' : 'success',
        text: messageText || fallback.text,
        pathname: parsedUrl.pathname
      };
    };

    const submitViaFetch = async () => {
      const action = String(form.getAttribute('action') || '').trim();
      if (!action) {
        setMessage('Select at least one eligible event before submitting.', 'error');
        return;
      }
      const manualReviewSelected = getSelectedOptions().some(isManualReviewOption);

      try {
        const response = await fetch(action, {
          method: 'POST',
          body: new FormData(form),
          credentials: 'same-origin',
          headers: { Accept: 'application/json' }
        });

        if (response.status === 401 || (response.url && new URL(response.url, window.location.origin).pathname === '/login')) {
          redirectToLogin();
          return;
        }

        const contentType = String(response.headers.get('content-type') || '').toLowerCase();
        const payload = contentType.includes('application/json') ? await response.json().catch(() => ({})) : null;
        const resultMessage = payload
          ? {
              type: response.ok && payload.success === true ? 'success' : 'error',
              text: String(payload.message || 'Unable to save your result right now.'),
              code: String(payload.code || ''),
              retryable: payload.retryable === true,
              proofCheckQueued: payload.proofCheckQueued === true,
              fieldErrors: payload.fieldErrors && typeof payload.fieldErrors === 'object' ? payload.fieldErrors : {},
              submittedEntries: Array.isArray(payload.submittedEntries) ? payload.submittedEntries : []
            }
          : parseRedirectMessage(response.url);
        const isDuplicate = resultMessage.type === 'error' && /already been submitted/i.test(resultMessage.text);

        if (resultMessage.type === 'success' || isDuplicate) {
          setFlowPhase(FLOW_PHASES.SUCCESS);
          if (resultMessage.type === 'success') {
            recordOcrEvent('submission_succeeded', { resultStatus: 'submitted' });
            recordOcrEvent('flow_completed', { latencyMs: Date.now() - state.flowStartedAt, resultStatus: 'submitted' });
          }
          if (resultMessage.type === 'success' && canStoreRunProofDraft) window.localStorage.removeItem(runProofDraftKey);
          // Dashboard-specific: refresh the result card on success
          if (resultMessage.type === 'success' && state.currentSurface === 'runner-dashboard') {
            if (typeof window.refreshRunnerDashboard === 'function') {
              await window.refreshRunnerDashboard();
            }
          }

          // Set context-sensitive overlay copy
          if (isDuplicate) {
            if (postSubmitTitle) postSubmitTitle.textContent = resultMessage.code === 'DUPLICATE_ACTIVITY' ? 'Activity already submitted' : 'Screenshot already submitted';
            if (postSubmitDesc) postSubmitDesc.textContent = resultMessage.code === 'DUPLICATE_ACTIVITY'
              ? 'You have already submitted this activity. Choose a different one, or view your existing submissions.'
              : 'This exact screenshot has already been submitted. Upload a different image to submit another entry, or view your existing submissions.';
          } else {
            if (postSubmitTitle) postSubmitTitle.textContent = resultMessage.proofCheckQueued ? 'Checking proof' : 'Run result submitted';
            if (postSubmitDesc) {
              const names = resultMessage.submittedEntries
                ? resultMessage.submittedEntries.map((item) => String(item.eventTitle || '')).filter(Boolean)
                : [];
              const manualNote = manualReviewSelected ? ' ' + MANUAL_REVIEW_NOTE : '';
              const checkingNote = resultMessage.proofCheckQueued
                ? ' HelloRun is checking the screenshot. You will see whether it was approved, needs organizer review, or could not be read.'
                : ' The organizer will review your entry.';
              postSubmitDesc.textContent = names.length
                ? 'Submitted to: ' + names.join(', ') + '.' + checkingNote + manualNote
                : 'Your activity details were received.' + checkingNote + manualNote;
            }
          }

          // All surfaces: show the post-submit overlay
          if (postSubmitOverlay) {
            postSubmitOverlay.hidden = false;
            if (postSubmitView) postSubmitView.focus();
          } else {
            // Fallback if overlay element is missing
            closeModal();
            showSurfaceMessage({ type: isDuplicate ? 'error' : 'success', text: resultMessage.text });
          }
          return;
        }

        const serverFieldMap = {
          runDate: [runDateInput, 'runProofDateError', 'runDate'],
          distanceKm: [distanceInput, 'runProofDistanceError', 'distanceKm'],
          elapsedTime: [hoursInput, 'runProofDurationError', 'elapsedTime'],
          runLocation: [locationInput, 'runProofLocationError', 'runLocation'],
          runType: [chipList, 'runProofRunTypeError', 'runType'],
          resultProofFile: [fileInput, 'runProofImageError', 'image'],
          activityFile: [activityFileInput, 'runProofActivityFileError', 'activityFile'],
          elevationGain: [elevationInput, 'runProofElevationError', 'elevationGain'],
          trackingAppDevice: [trackingAppDeviceInput, 'runProofTrackingAppDeviceError', 'trackingAppDevice'],
          steps: [stepsInput, 'runProofStepsError', 'steps'],
          activityUrl: [activityUrlInput, 'runProofActivityUrlError', 'activityUrl'],
          selectedRegistrationIds: [eventsList, 'runProofEventsError', 'events']
        };
        let firstInvalid = null;
        Object.entries(resultMessage.fieldErrors || {}).forEach(([key, value]) => {
          const target = serverFieldMap[key];
          if (!target) return;
          if (key === 'activityUrl') goToStep(1);
          setFieldError(target[1], target[2], String(value || 'Check this field.'));
          if (!firstInvalid) firstInvalid = target[0];
        });
        if (firstInvalid && typeof firstInvalid.focus === 'function') firstInvalid.focus();
        setFlowPhase(FLOW_PHASES.RECOVERABLE_ERROR);
        recordOcrEvent('submission_failed', { resultStatus: 'rejected' });
        setMessage(resultMessage.text + (resultMessage.retryable ? ' Your details are safe; try again when ready.' : ''), 'error');
      } catch (_error) {
        setFlowPhase(FLOW_PHASES.RECOVERABLE_ERROR);
        recordOcrEvent('submission_failed', { resultStatus: 'failed' });
        setMessage('Unable to save your result right now. Your details are safe; check your connection and try again.', 'error');
      } finally {
        state.isSubmitting = false;
        toggleSubmitState();
      }
    };

    const formatSeconds = (value) => {
      const total = Math.max(0, Math.round(Number(value || 0)));
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      const seconds = total % 60;
      if (hours > 0) return hours + 'h ' + String(minutes).padStart(2, '0') + 'm ' + String(seconds).padStart(2, '0') + 's';
      return minutes + 'm ' + String(seconds).padStart(2, '0') + 's';
    };

    const openModal = async (triggerElement, overrides) => {
      const isAuthenticated = String(modal.dataset.authenticated || '') === '1';
      if (!isAuthenticated) {
        redirectToLogin();
        return;
      }

      state.lastTrigger = triggerElement || null;
      resetFormState();
      state.flowId = createFlowId();
      state.flowStartedAt = Date.now();
      state.correctedFields = new Set();
      recordOcrEvent('modal_opened');
      if (ocrTrainingConsentCheckbox) recordOcrEvent('consent_shown');
      if (submissionAttemptInput) submissionAttemptInput.value = createSubmissionAttemptId();
      offerRunProofDraft();

      if (overrides && typeof overrides === 'object') {
        applyModeConfig({ ...state.modeConfig, ...overrides });
      } else {
        applyTriggerOverrides(triggerElement);
      }

      const triggerConfig = getTriggerConfig(triggerElement);
      state.currentSurface = triggerConfig.surface;
      state.emptyState = triggerConfig.emptyState;

      const preferredRegistrationId = String(
        triggerElement?.getAttribute?.('data-registration-id') ||
        triggerElement?.getAttribute?.('data-run-proof-registration-id') ||
        ''
      ).trim();

      if (state.currentSurface === 'runner-dashboard') {
        showModalShell();
        renderEventOptionsLoading();
        state.isFetchingOptions = true;
        toggleSubmitState();
        updateDatePreview();
        try {
          const items = await fetchEligibleOptions();
          if (!items.length) {
            renderEventOptions([], '');
            setMessage((state.emptyState && state.emptyState.text) || 'No eligible event is currently accepting run result submissions.', 'error');
            return;
          }
          renderEventOptions(items, preferredRegistrationId);
        } catch (error) {
          renderEventOptions([], '');
          setMessage(String(error?.message || 'Unable to load eligible events.'), 'error');
          return;
        } finally {
          state.isFetchingOptions = false;
          toggleSubmitState();
          updateDatePreview();
        }
      } else {
        showModalShell();

        if (state.initialEvents.length) {
          renderEventOptions(state.initialEvents, preferredRegistrationId);
        }
        await loadEligibleOptions(preferredRegistrationId);
        return;
      }
    };

    const closeModal = () => {
      modal.setAttribute('hidden', '');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      clearFilePreview();
      if (submitReviewOverlay) submitReviewOverlay.hidden = true;
      if (postSubmitOverlay) postSubmitOverlay.hidden = true;
      state.isSubmitting = false;
      toggleSubmitState();
      if (state.lastTrigger && typeof state.lastTrigger.focus === 'function') {
        state.lastTrigger.focus();
      }
      state.lastTrigger = null;
    };

    const hasDraftWork = () => {
      const hasFile = Boolean(fileInput.files && fileInput.files[0]);
      const hasDetails = Boolean(
        String(distanceInput.value || '').trim() ||
        String(hoursInput.value || '').trim() ||
        String(minutesInput.value || '').trim() ||
        String(secondsInput.value || '').trim() ||
        String(locationInput.value || '').trim() ||
        String(runTypeInput.value || '').trim()
      );
      return hasFile || Boolean(state.activityFile) || hasActivityLink() || hasDetails || state.currentStep > 1;
    };

    const setCloseConfirmCopy = (hasDraft, action = 'close') => {
      const isRefresh = action === 'refresh';
      const isUploadInterrupt = action === 'replace-image' || action === 'drop-image';
      const isRemoveInterrupt = action === 'remove-image';
      const isMethodInterrupt = action === 'switch-method';
      if (closeConfirmTitle) {
        if (isRefresh) {
          closeConfirmTitle.textContent = 'Refresh page?';
        } else if (isUploadInterrupt) {
          closeConfirmTitle.textContent = 'Upload a different screenshot?';
        } else if (isRemoveInterrupt) {
          closeConfirmTitle.textContent = 'Remove screenshot?';
        } else if (isMethodInterrupt) {
          closeConfirmTitle.textContent = 'Stop reading this screenshot?';
        } else {
          closeConfirmTitle.textContent = hasDraft ? 'Discard submission?' : 'Exit submission?';
        }
      }
      if (closeConfirmDesc) {
        if (isRefresh) {
          closeConfirmDesc.textContent = hasDraft
            ? "Refreshing will close this modal and your upload and details will be lost."
            : "Refreshing will close this modal. You can reopen it from the dashboard when you're ready.";
        } else if (isUploadInterrupt) {
          closeConfirmDesc.textContent = "Image analysis is still running. Uploading a different screenshot will stop this analysis and clear any detected details from the current image.";
        } else if (isRemoveInterrupt) {
          closeConfirmDesc.textContent = "Image analysis is still running. Removing this screenshot will stop the analysis and clear any detected details from the current image.";
        } else if (isMethodInterrupt) {
          closeConfirmDesc.textContent = "Image analysis is still running. Switching tabs will stop it. Your screenshot stays selected.";
        } else {
          closeConfirmDesc.textContent = hasDraft
            ? "Your upload and any details you've entered will be lost."
            : "You can reopen this modal from the dashboard when you're ready.";
        }
      }
      if (closeConfirmOk) {
        closeConfirmOk.textContent = isRefresh
          ? 'Refresh'
          : (isUploadInterrupt ? 'Upload again' : '')
            || (isRemoveInterrupt ? 'Remove' : '')
            || (isMethodInterrupt ? 'Stop and switch' : '')
            || (hasDraft ? 'Discard and close' : 'Exit');
      }
    };

    const shouldConfirmPageExit = () => {
      return !state.allowPageExit && !modal.hasAttribute('hidden') && !state.isSubmitting;
    };

    const requestCloseModal = (options = {}) => {
      if (state.isSubmitting) return;
      const shouldConfirm = Boolean(options.forceConfirm) || hasDraftWork();
      if (shouldConfirm) {
        state.confirmAction = 'close';
        setCloseConfirmCopy(hasDraftWork(), 'close');
        openCloseConfirm();
        return;
      }
      closeModal();
    };

    const requestRefreshPage = () => {
      if (!shouldConfirmPageExit()) return false;
      state.confirmAction = 'refresh';
      setCloseConfirmCopy(hasDraftWork(), 'refresh');
      openCloseConfirm();
      return true;
    };

    const requestOcrInterrupt = (action, file = null) => {
      if (!state.ocrRunning) return false;
      state.confirmAction = action;
      state.pendingUploadFile = file;
      setCloseConfirmCopy(true, action);
      openCloseConfirm();
      return true;
    };

    const openFilePicker = () => {
      state.allowFileDialogOnce = true;
      fileInput.value = '';
      fileInput.click();
    };

    const removeSelectedImage = () => {
      fileInput.value = '';
      clearFilePreview();
      clearOcrState();
      clearRunDetailFields();
      validateImage();
      syncStepOneAction();
      if (analyseHint) analyseHint.textContent = 'Upload a screenshot to enable analysis';
      if (step2Panel && !step2Panel.hidden) goToStep(1);
    };

    const handleConfirmedOcrInterrupt = () => {
      const action = state.confirmAction;
      const pendingFile = state.pendingUploadFile;
      state.pendingUploadFile = null;
      clearOcrState();

      if (action === 'remove-image') {
        removeSelectedImage();
        return true;
      }

      if (action === 'drop-image' && pendingFile) {
        setSelectedFileFromDrop(pendingFile);
        return true;
      }

      if (action === 'replace-image') {
        openFilePicker();
        return true;
      }

      if (action === 'switch-method') {
        setMethod(state.pendingMethod);
        methodTabs.find((tab) => tab.dataset.runProofMethod === state.method)?.focus();
        return true;
      }

      return false;
    };

    parseInitialPayload();
    applyModeConfig(state.modeConfig);
    setTodayDate();

    closeButtons.forEach((button) => {
      button.addEventListener('click', () => requestCloseModal({ forceConfirm: true }));
    });

    modal.addEventListener('click', (event) => {
      if (event.target === modal) requestCloseModal({ forceConfirm: true });
    });

    modal.addEventListener('keydown', (event) => {
      const activeOverlay = [closeConfirmOverlay, submitReviewOverlay, nameMismatchConfirmOverlay, postSubmitOverlay]
        .find((overlay) => overlay && !overlay.hidden);
      const focusRoot = activeOverlay
        ? activeOverlay.querySelector('[role="dialog"]')
        : dialog;
      if (event.key === 'Tab' && focusRoot) {
        // Only controls that are actually rendered: collapsed steps and hidden panels
        // stay in the DOM, and counting them let Tab leave the modal from the last
        // visible control.
        const focusable = Array.from(focusRoot.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter((node) => !node.hidden
          && node.getAttribute('aria-hidden') !== 'true'
          && node.getClientRects().length > 0);
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
      if (event.key === 'Escape' && !state.isSubmitting) {
        event.preventDefault();
        if (closeConfirmOverlay && !closeConfirmOverlay.hidden) {
          dismissCloseConfirm();
        } else if (submitReviewOverlay && !submitReviewOverlay.hidden) {
          dismissSubmitReview();
          if (submitInlineBtn) submitInlineBtn.focus();
        } else if (nameMismatchConfirmOverlay && !nameMismatchConfirmOverlay.hidden) {
          nameMismatchConfirmOverlay.hidden = true;
          if (nameMismatchContinue) nameMismatchContinue.focus();
        } else if (postSubmitOverlay && !postSubmitOverlay.hidden) {
          // Success is a terminal state; keep its next actions visible.
          if (postSubmitView) postSubmitView.focus();
        } else {
          requestCloseModal();
        }
      }
    });

    window.addEventListener('keydown', (event) => {
      const key = String(event.key || '').toLowerCase();
      const isKeyboardRefresh = key === 'f5' || ((event.ctrlKey || event.metaKey) && key === 'r');
      if (!isKeyboardRefresh) return;
      if (!requestRefreshPage()) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    eventsList.addEventListener('change', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.type !== 'checkbox') return;

      const registrationId = String(input.dataset.registrationId || '').trim();
      if (!registrationId) return;

      if (input.checked) {
        const selectedOption = state.options.find((item) => String(item.registrationId || '') === registrationId);
        state.manuallyDeselectedTargetIds.delete(registrationId);
        state.selectedRegistrationIds.add(registrationId);
      } else {
        state.selectedRegistrationIds.delete(registrationId);
        state.manuallyDeselectedTargetIds.add(registrationId);
      }

      const card = input.closest('.run-proof-event-card');
      if (card) card.classList.toggle('is-selected', input.checked);

      syncSelectedRegistrationFields();
      syncFormAction();
      updateSubmitLabelForSelection();
      validateEvents();
    });

    [runDateInput, distanceInput, locationInput, trackingAppDeviceInput].filter(Boolean).forEach((input) => {
      input.addEventListener('input', (event) => {
        if (input === runDateInput) recordCorrection('date', event);
        if (input === distanceInput) recordCorrection('distance', event);
        if (input === locationInput) recordCorrection('location', event);
        if (input === runDateInput) { validateDate(); recomputeAlignment(); updateOcrComparison(); }
        if (input === distanceInput) { validateDistance(); updateOcrComparison(); if (state.hasReachedTargetStep) recomputeAlignment(); }
        if (input === locationInput) { validateLocation(); updateOcrComparison(); }
        if (input === trackingAppDeviceInput) validateTrackingAppDevice();
      });
      input.addEventListener('blur', () => {
        if (input === runDateInput) { validateDate(); recomputeAlignment(); updateOcrComparison(); }
        if (input === distanceInput) { validateDistance(); updateOcrComparison(); if (state.hasReachedTargetStep) recomputeAlignment(); }
        if (input === locationInput) { validateLocation(); updateOcrComparison(); }
        if (input === trackingAppDeviceInput) validateTrackingAppDevice();
      });
    });

    [elevationInput, stepsInput].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', (event) => { recordCorrection(input === elevationInput ? 'elevation' : 'steps', event); validateOptionalMetrics(); updateOcrComparison(); });
      input.addEventListener('blur', () => { validateOptionalMetrics(); updateOcrComparison(); });
    });

    const durationInputs = [hoursInput, minutesInput, secondsInput];
    durationInputs.forEach((input, index) => {
      input.addEventListener('input', (event) => {
        recordCorrection('duration', event);
        const numeric = String(input.value || '').replace(/[^0-9]/g, '').slice(0, 2);
        input.value = numeric;
        if (numeric.length === 2 && index < durationInputs.length - 1) {
          durationInputs[index + 1].focus();
          durationInputs[index + 1].select();
        }
        validateDuration();
        updateOcrComparison();
      });
      input.addEventListener('blur', () => {
        validateDuration();
        updateOcrComparison();
      });
    });

    chipList.addEventListener('click', (event) => {
      const chip = event.target.closest('.run-proof-chip');
      if (!chip) return;

      const value = String(chip.dataset.runType || '').trim();
      recordCorrection('type', event);
      runTypeInput.value = value;

      chipList.querySelectorAll('.run-proof-chip').forEach((node) => {
        const isSelected = node === chip;
        node.classList.toggle('is-selected', isSelected);
        node.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      });
      validateRunType();
      updateOcrComparison();
      if (state.hasReachedTargetStep) recomputeAlignment();
    });

    chipList.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const chip = event.target.closest('.run-proof-chip');
      if (!chip) return;
      event.preventDefault();
      chip.click();
    });

    fileInput.addEventListener('click', (event) => {
      if (state.allowFileDialogOnce) {
        state.allowFileDialogOnce = false;
        return;
      }
      if (!requestOcrInterrupt('replace-image')) return;
      event.preventDefault();
      event.stopPropagation();
    });

    fileInput.addEventListener('change', () => {
      const selectedFile = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      clearOcrState();
      clearRunDetailFields();
      setFilePreview(selectedFile);
      validateImage();
      if (selectedFile) {
        recordOcrEvent('screenshot_selected');
        void ensureOcrScriptsLoaded().catch(() => {});
        computeImageHash(selectedFile).then((hash) => {
          if (imageHashInput) imageHashInput.value = hash;
        });
        syncStepOneAction();
        setOcrStatus(OCR_READY_STATUS + ' ' + OCR_ESTIMATE_LABEL);
        if (analyseHint) analyseHint.textContent = 'Click to detect your run data from the image';
      } else {
        syncStepOneAction();
        setOcrStatus(OCR_WAITING_STATUS);
        if (analyseHint) analyseHint.textContent = 'Upload a screenshot to enable analysis';
      }
    });

    ['dragenter', 'dragover'].forEach((eventName) => {
      uploadDropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        uploadDropzone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach((eventName) => {
      uploadDropzone.addEventListener(eventName, (event) => {
        event.preventDefault();
        uploadDropzone.classList.remove('is-dragover');
      });
    });

    uploadDropzone.addEventListener('drop', (event) => {
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
        ? event.dataTransfer.files[0]
        : null;
      if (file && requestOcrInterrupt('drop-image', file)) return;
      if (file) setSelectedFileFromDrop(file);
    });

    uploadDropzone.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (requestOcrInterrupt('replace-image')) return;
      openFilePicker();
    });

    removeImageBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (requestOcrInterrupt('remove-image')) return;
      removeSelectedImage();
    });

    replaceImageBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (requestOcrInterrupt('replace-image')) return;
      openFilePicker();
    });

    const triggerAnalyse = async () => {
      const selectedFile = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      if (state.ocrRunning || state.activityFileLoading || state.method === 'sync') return;
      if (state.method === 'link') {
        continueWithLink();
        return;
      }
      if (!selectedFile) {
        if (state.activityFile) goToStep(2);
        return;
      }
      // OCR already ran for the current file — go straight to step 2
      if (state.ocrResult !== null) {
        goToStep(2);
        return;
      }
      if (analyseBtn) {
        analyseBtn.disabled = true;
      }
      submitBtn.disabled = true;
      setStepOneActionLabel(STEP_ONE_ANALYSING_LABEL);
      if (analyseHint) {
        analyseHint.textContent = OCR_ANALYSING_HINT;
        analyseHint.hidden = false;
      }
      try {
        await ensureOcrScriptsLoaded();
      } catch (_error) {
        state.ocrResult = { ok: false, errorCode: 'OCR_READER_MISSING', errorMessage: 'Image analysis is unavailable. Continue by entering your run details manually.' };
        recordOcrEvent('analysis_failed', { resultStatus: 'failed' });
        goToStep(2);
        return;
      }
      computeImageHash(selectedFile).then((hash) => {
        if (imageHashInput) imageHashInput.value = hash;
      });
      runOcrAnalysis(selectedFile);
    };

    if (analyseBtn) {
      analyseBtn.addEventListener('click', triggerAnalyse);
    }

    methodTabs.forEach((tab, index) => {
      tab.addEventListener('click', () => requestMethod(tab.dataset.runProofMethod));
      tab.addEventListener('keydown', (event) => {
        const last = methodTabs.length - 1;
        const next = {
          ArrowRight: index === last ? 0 : index + 1,
          ArrowLeft: index === 0 ? last : index - 1,
          Home: 0,
          End: last
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        methodTabs[next].focus();
        requestMethod(methodTabs[next].dataset.runProofMethod);
      });
    });
    if (activityUrlInput) {
      activityUrlInput.addEventListener('input', () => {
        setFieldError('runProofActivityUrlError', 'activityUrl', '');
        activityUrlInput.removeAttribute('aria-invalid');
        syncStepOneAction();
      });
    }

    const openCloseConfirm = () => {
      if (!closeConfirmOverlay) { closeModal(); return; }
      closeConfirmOverlay.removeAttribute('hidden');
      if (closeConfirmDialog) closeConfirmDialog.focus();
    };

    const dismissCloseConfirm = () => {
      if (!closeConfirmOverlay) return;
      closeConfirmOverlay.setAttribute('hidden', '');
    };

    if (backBtn) {
      backBtn.addEventListener('click', () => {
        if (state.onDateStep) {
          requestCloseModal({ forceConfirm: true });
        } else if (state.currentStep === 1) {
          showDateStep();
        } else {
          goToStep(1);
        }
      });
    }

    if (dateContinueBtn) {
      dateContinueBtn.addEventListener('click', () => {
        if (!validateDate()) {
          if (runDateInput && typeof runDateInput.focus === 'function') runDateInput.focus();
          return;
        }
        recomputeAlignment();
        goToStep(1);
      });
    }

    if (closeConfirmCancel) {
      closeConfirmCancel.addEventListener('click', dismissCloseConfirm);
    }

    const nameMismatchConfirmOverlay = document.getElementById('runProofNameMismatchConfirm');
    const nameMismatchConfirmCancel = document.getElementById('runProofNameMismatchConfirmCancel');
    const nameMismatchConfirmOk = document.getElementById('runProofNameMismatchConfirmOk');

    if (nameMismatchBack) {
      nameMismatchBack.addEventListener('click', () => {
        state.pendingNameMismatchAction = '';
        if (nameMismatchDialog) nameMismatchDialog.hidden = true;
        goToStep(1);
      });
    }

    if (nameMismatchContinue) {
      nameMismatchContinue.addEventListener('click', () => {
        if (nameMismatchConfirmOverlay) {
          nameMismatchConfirmOverlay.hidden = false;
          if (nameMismatchConfirmOk) nameMismatchConfirmOk.focus();
        }
      });
    }

    if (nameMismatchConfirmCancel) {
      nameMismatchConfirmCancel.addEventListener('click', () => {
        state.pendingNameMismatchAction = '';
        if (nameMismatchConfirmOverlay) nameMismatchConfirmOverlay.hidden = true;
      });
    }

    if (nameMismatchConfirmOk) {
      nameMismatchConfirmOk.addEventListener('click', () => {
        if (nameMismatchInput) nameMismatchInput.value = '1';
        if (nameMismatchConfirmOverlay) nameMismatchConfirmOverlay.hidden = true;
        if (nameMismatchDialog) nameMismatchDialog.hidden = true;
        if (nameMatchEl) {
          nameMatchEl.textContent = 'Name difference acknowledged';
          nameMatchEl.className = 'run-proof-name-match run-proof-name-match--neutral';
          nameMatchEl.hidden = false;
        }
        // Always proceed to the review overlay so the runner can verify all
        // details before the final submit — regardless of original pending action.
        state.pendingNameMismatchAction = 'submit-review';
        continueAfterNameMismatchAcknowledgement();
      });
    }

    if (nameMismatchConfirmOverlay) {
      nameMismatchConfirmOverlay.addEventListener('click', (event) => {
        if (event.target === nameMismatchConfirmOverlay) {
          state.pendingNameMismatchAction = '';
          nameMismatchConfirmOverlay.hidden = true;
        }
      });
    }



    if (closeConfirmOk) {
      closeConfirmOk.addEventListener('click', () => {
        dismissCloseConfirm();
        if (handleConfirmedOcrInterrupt()) return;
        if (state.confirmAction === 'refresh') {
          state.allowPageExit = true;
          window.location.reload();
          return;
        }
        if (canStoreRunProofDraft) window.localStorage.removeItem(runProofDraftKey);
        state.pendingDraft = null;
        closeModal();
      });
    }

    if (closeConfirmOverlay) {
      closeConfirmOverlay.addEventListener('click', (event) => {
        if (event.target === closeConfirmOverlay) dismissCloseConfirm();
      });
    }

    window.addEventListener('beforeunload', (event) => {
      if (!shouldConfirmPageExit()) return;
      event.preventDefault();
      event.returnValue = '';
    });

    // ── Post-submission overlay ─────────────────────────────────────────────

    const dismissPostSubmitOverlay = () => {
      if (postSubmitOverlay) postSubmitOverlay.hidden = true;
    };

    if (postSubmitAnother) {
      postSubmitAnother.addEventListener('click', () => {
        dismissPostSubmitOverlay();
        resetFormState();
        // Re-load eligible options so the new submission can pick events
        void loadEligibleOptions('');
      });
    }

    if (postSubmitView) {
      postSubmitView.addEventListener('click', () => {
        dismissPostSubmitOverlay();
        closeModal();
        window.location.assign('/runner/submissions');
      });
    }

    // ── Submit review overlay ──────────────────────────────────────────────

    const dismissSubmitReview = ({ restoreFocus = false } = {}) => {
      if (submitReviewOverlay) submitReviewOverlay.hidden = true;
      if (restoreFocus && submitInlineBtn && typeof submitInlineBtn.focus === 'function') {
        submitInlineBtn.focus();
      }
    };

    const makeReviewRow = (label, value, modifier) => {
      const li = document.createElement('li');
      const labelEl = document.createElement('span');
      labelEl.className = 'run-proof-submit-review-row-label';
      labelEl.textContent = label;
      const valueEl = document.createElement('span');
      const cls = 'run-proof-submit-review-row-value' + (modifier ? ' run-proof-submit-review-row-value--' + modifier : '');
      valueEl.className = cls;
      valueEl.textContent = value;
      li.appendChild(labelEl);
      li.appendChild(valueEl);
      return li;
    };

    const getSelectedOptions = () => {
      const selected = [];
      state.selectedRegistrationIds.forEach((registrationId) => {
        const item = state.options.find((option) => String(option.registrationId || '') === String(registrationId));
        if (item) selected.push(item);
      });
      return selected;
    };

    const getSelectedTargetKind = () => {
      const selected = getSelectedOptions();
      if (!selected.length) return '';
      if (selected.length > 1) return 'event_multi';
      const item = selected[0];
      if (item.isPersonalRecord) return 'personal_record';
      if (getSubmissionMode(item) === 'accumulated') return 'accumulated';
      if (item.canResubmit || item.existingSubmissionStatus === 'rejected') return 'resubmission';
      return 'standard';
    };

    const getDetectedReviewDistanceKm = () => {
      const ocrDistance = state.ocrResult && state.ocrResult.distance ? Number(state.ocrResult.distance.valueKm) : NaN;
      if (Number.isFinite(ocrDistance) && ocrDistance > 0) return ocrDistance;
      const submittedDistance = Number(distanceInput ? distanceInput.value : 0);
      return Number.isFinite(submittedDistance) && submittedDistance > 0 ? submittedDistance : null;
    };

    const getBelowMinimumStandardSelections = () => {
      const detectedDistanceKm = getDetectedReviewDistanceKm();
      if (!detectedDistanceKm) return [];
      return getSelectedOptions()
        .filter((item) => getSubmissionMode(item) === 'standard')
        .map((item) => ({
          item,
          detectedDistanceKm,
          minimumRequiredDistanceKm: Number(item.minimumRequiredDistanceKm || 0)
        }))
        .filter((entry) => (
          Number.isFinite(entry.minimumRequiredDistanceKm) &&
          entry.minimumRequiredDistanceKm > 0 &&
          entry.detectedDistanceKm < entry.minimumRequiredDistanceKm
        ));
    };

    const getRegisteredCategoryMismatchWarnings = () => getBelowMinimumStandardSelections().map((entry) => (
      'You registered for ' + (entry.item.raceDistance || (formatDistanceKm(entry.minimumRequiredDistanceKm) + ' km')) +
      ', but this screenshot shows about ' + formatDistanceKm(entry.detectedDistanceKm) +
      ' km. Double check you selected the right event/category before submitting.'
    ));

    const getImplausibleAccumulatedActivitySelections = () => {
      const detectedDistanceKm = getDetectedReviewDistanceKm();
      if (!detectedDistanceKm) return [];
      return getSelectedOptions()
        .filter((item) => getSubmissionMode(item) === 'accumulated')
        .map((item) => ({
          item,
          detectedDistanceKm,
          targetDistanceKm: Number(item.targetDistanceKm || 0)
        }))
        .filter((entry) => (
          entry.detectedDistanceKm > 100 ||
          (Number.isFinite(entry.targetDistanceKm) && entry.targetDistanceKm > 0 && entry.detectedDistanceKm >= entry.targetDistanceKm)
        ));
    };

    const getImplausibleAccumulatedActivityWarnings = () => getImplausibleAccumulatedActivitySelections().map((entry) => (
      'This looks unusually long for a single activity update (detected about ' + formatDistanceKm(entry.detectedDistanceKm) + ' km' +
      (entry.targetDistanceKm > 0 ? ' vs. your ' + formatDistanceKm(entry.targetDistanceKm) + ' km challenge target' : '') +
      '). If this is a lifetime/monthly total from your app, please upload a screenshot of just this one activity.'
    ));

    const buildSubmitReview = () => {
      if (!submitReviewRows) return;
      submitReviewRows.innerHTML = '';
      const belowMinimumSelections = getBelowMinimumStandardSelections();
      const implausibleAccumulatedSelections = getImplausibleAccumulatedActivitySelections();
      const hasBelowMinimumSelection = belowMinimumSelections.length > 0;
      const hasForcedReviewSelection = hasBelowMinimumSelection || implausibleAccumulatedSelections.length > 0;

      if (submitReviewTitle) {
        submitReviewTitle.textContent = hasBelowMinimumSelection
          ? 'Run proof does not meet the minimum distance'
          : (implausibleAccumulatedSelections.length > 0 ? 'Activity distance looks unusually long' : 'Review before submitting');
      }
      if (submitReviewDesc) {
        submitReviewDesc.textContent = hasForcedReviewSelection
          ? 'This proof can still be submitted, but it will not be auto-approved. It will be held for organiser review.'
          : 'Please confirm your details are correct. Once submitted, changes require admin assistance.' +
            (getSelectedOptions().some(isManualReviewOption) ? ' ' + MANUAL_REVIEW_NOTE : '');
      }
      if (submitReviewEdit) {
        submitReviewEdit.textContent = hasForcedReviewSelection ? 'Cancel and Upload Another Proof' : 'Edit Details';
      }
      if (submitReviewConfirm) {
        submitReviewConfirm.textContent = hasForcedReviewSelection ? 'Submit for Review' : 'Submit Now';
      }

      // Event (selected event name or Personal Record)
      const selectedCards = eventsList ? eventsList.querySelectorAll('.run-proof-event-card.is-selected input[type="checkbox"]') : [];
      const eventNames = [];
      selectedCards.forEach((cb) => {
        const card = cb.closest('.run-proof-event-card');
        const strong = card ? card.querySelector('strong') : null;
        if (strong) eventNames.push(strong.textContent.trim());
      });
      const eventLabel = eventNames.length ? eventNames.join(', ') : 'Personal Record';
      submitReviewRows.appendChild(makeReviewRow('Event', eventLabel));
      if (eventNames.length > 1) {
        submitReviewRows.appendChild(makeReviewRow('Submitting to', eventNames.length + ' events'));
      }
      state.targetKind = getSelectedTargetKind();
      const targetLabels = {
        standard: 'Event Result',
        resubmission: 'Resubmission',
        accumulated: 'Challenge Activity',
        personal_record: 'Personal Record',
        event_multi: 'Multiple Event Results'
      };
      if (state.targetKind && targetLabels[state.targetKind]) {
        submitReviewRows.appendChild(makeReviewRow('Target Type', targetLabels[state.targetKind]));
      }

      state.source = state.method;
      submitReviewRows.appendChild(makeReviewRow('Proof Source', [
        hasScreenshot() ? 'Activity Screenshot' : '',
        state.activityFile ? 'Activity File' : '',
        hasActivityLink() ? 'Activity Link' : ''
      ].filter(Boolean).join(' and ')));

      // Activity type
      const runTypeLabels = { run: 'Run', walk: 'Walk', hike: 'Hike', trail_run: 'Trail Run' };
      const runTypeVal = String(runTypeInput ? runTypeInput.value : '').trim();
      if (runTypeVal) {
        submitReviewRows.appendChild(makeReviewRow('Activity Type', runTypeLabels[runTypeVal] || runTypeVal));
      } else {
        submitReviewRows.appendChild(makeReviewRow('Activity Type', 'Not selected', 'missing'));
      }

      // Date
      const dateVal = String(runDateInput ? runDateInput.value : '').trim();
      if (dateVal) {
        const [y, m, d] = dateVal.split('-');
        const formatted = d && m && y ? d + '/' + m + '/' + y : dateVal;
        submitReviewRows.appendChild(makeReviewRow('Date', formatted));
      } else {
        submitReviewRows.appendChild(makeReviewRow('Date', 'Not entered', 'missing'));
      }

      // Distance
      const distVal = String(distanceInput ? distanceInput.value : '').trim();
      if (distVal) {
        submitReviewRows.appendChild(makeReviewRow('Distance', distVal + ' km'));
      } else {
        submitReviewRows.appendChild(makeReviewRow('Distance', 'Not entered', 'missing'));
      }

      belowMinimumSelections.forEach((entry) => {
        const registeredDistance = String(entry.item.raceDistance || (formatDistanceKm(entry.minimumRequiredDistanceKm) + ' km'));
        submitReviewRows.appendChild(makeReviewRow(
          'Minimum distance',
          'You registered for ' + registeredDistance + ', but this screenshot shows about ' + formatDistanceKm(entry.detectedDistanceKm) + ' km. This entry will be sent for organiser review.',
          'warn'
        ));
      });

      implausibleAccumulatedSelections.forEach((entry) => {
        submitReviewRows.appendChild(makeReviewRow(
          'Activity distance',
          'This looks unusually long for a single activity update (detected about ' + formatDistanceKm(entry.detectedDistanceKm) + ' km' +
          (entry.targetDistanceKm > 0 ? ' vs. your ' + formatDistanceKm(entry.targetDistanceKm) + ' km challenge target' : '') +
          '). It will be sent for organiser review.',
          'warn'
        ));
      });

      // Duration
      const h = String(hoursInput ? hoursInput.value : '').padStart(2, '0') || '00';
      const m = String(minutesInput ? minutesInput.value : '').padStart(2, '0') || '00';
      const s = String(secondsInput ? secondsInput.value : '').padStart(2, '0') || '00';
      const hasTime = (hoursInput && hoursInput.value) || (minutesInput && minutesInput.value) || (secondsInput && secondsInput.value);
      if (hasTime) {
        submitReviewRows.appendChild(makeReviewRow('Duration', h + 'h ' + m + 'm ' + s + 's'));
      } else {
        submitReviewRows.appendChild(makeReviewRow('Duration', 'Not entered', 'missing'));
      }

      // Location
      const locVal = String(locationInput ? locationInput.value : '').trim();
      if (locVal) {
        submitReviewRows.appendChild(makeReviewRow('Location', locVal));
      } else {
        submitReviewRows.appendChild(makeReviewRow('Location', 'Not entered', 'missing'));
      }

      // Elevation (optional)
      const elevVal = String(elevationInput ? elevationInput.value : '').trim();
      if (elevVal) {
        submitReviewRows.appendChild(makeReviewRow('Elevation Gain', elevVal + ' m'));
      }

      // Steps (optional)
      const stepsVal = String(stepsInput ? stepsInput.value : '').trim();
      if (stepsVal) {
        const stepsNum = parseInt(stepsVal, 10);
        submitReviewRows.appendChild(makeReviewRow('Steps', isNaN(stepsNum) ? stepsVal : stepsNum.toLocaleString()));
      }

      // Name mismatch warning
      const hasMismatch = nameMismatchInput && nameMismatchInput.value === '1';
      if (hasMismatch) {
        submitReviewRows.appendChild(makeReviewRow('Name on screenshot', 'Mismatch — pending admin review', 'warn'));
      }
    };

    const appendIntegrityReviewWarnings = () => {
      if (!submitReviewRows || !state.ocrResult || !window.RunProofIntegrity) return;
      const durationParts = parseDurationParts();
      const comparison = window.RunProofIntegrity.compareWithForm(state.ocrResult, {
        distanceKm: Number(distanceInput.value),
        elapsedMs: (durationParts.h * 3600 + durationParts.m * 60 + durationParts.s) * 1000,
        runDate: runDateInput.value,
        runLocation: locationInput.value,
        runType: runTypeInput.value,
        elevationGain: elevationInput ? elevationInput.value : '',
        steps: stepsInput ? stepsInput.value : ''
      });
      if (comparison.warnings && comparison.warnings.length) {
        submitReviewRows.appendChild(makeReviewRow('Analysis warnings', comparison.warnings.join(' '), 'warn'));
      }
    };

    const showSubmitReview = () => {
      setFlowPhase(FLOW_PHASES.CONFIRMATION);
      recordOcrEvent('review_opened');
      buildSubmitReview();
      appendIntegrityReviewWarnings();
      if (honorSystemCheckbox) honorSystemCheckbox.checked = false;
      if (honorSystemConfirmedField) honorSystemConfirmedField.value = '';
      if (submitReviewConfirm) submitReviewConfirm.disabled = true;
      if (submitReviewOverlay) {
        submitReviewOverlay.hidden = false;
        if (honorSystemCheckbox) honorSystemCheckbox.focus();
      }
    };

    const revalidateSelectedTargets = async () => {
      const selectedIds = Array.from(state.selectedRegistrationIds);
      try {
        const freshItems = await fetchEligibleOptions();
        const freshById = new Map(freshItems.map((item) => [String(item.registrationId || ''), item]));
        const invalidIds = selectedIds.filter((id) => {
          const fresh = freshById.get(String(id));
          return !fresh || !isOptionAligned(fresh);
        });
        if (invalidIds.length) {
          setFlowPhase(FLOW_PHASES.RECOVERABLE_ERROR);
          renderEventOptions(freshItems, '');
          goToStep(2);
          setMessage('Your available submission targets changed. Select an eligible target again; your activity details were kept.', 'error');
          return false;
        }
        state.options = freshItems;
        return true;
      } catch (_error) {
        setFlowPhase(FLOW_PHASES.RECOVERABLE_ERROR);
        setMessage('We could not recheck event availability. Your details are safe; check your connection and try again.', 'error');
        return false;
      }
    };

    const submitConfirmedRunProof = async () => {
      if (state.isSubmitting) return;

      syncSelectedRegistrationFields();
      syncFormAction();

      if (!form.getAttribute('action')) {
        setMessage('Select at least one eligible event before submitting.', 'error');
        validateEvents();
        return;
      }

      const isValid = validateAll();
      if (!isValid) {
        setMessage('Please fix the highlighted fields before submitting.', 'error');
        return;
      }
      if (!requireNameMismatchAcknowledgement('final-submit')) {
        return;
      }

      state.isSubmitting = true;
      setFlowPhase(FLOW_PHASES.SUBMITTING);
      setMessage('Checking event availability...', '');
      toggleSubmitState();

      if (!(await revalidateSelectedTargets())) {
        state.isSubmitting = false;
        toggleSubmitState();
        return;
      }
      setMessage('', '');

      void submitViaFetch();
    };

    const continueAfterNameMismatchAcknowledgement = () => {
      const action = state.pendingNameMismatchAction;
      state.pendingNameMismatchAction = '';
      setMessage('', '');
      if (action === 'submit-review') {
        showSubmitReview();
        return;
      }
      if (action === 'final-submit') {
        void submitConfirmedRunProof();
      }
    };

    if (submitReviewEdit) {
      submitReviewEdit.addEventListener('click', () => dismissSubmitReview({ restoreFocus: true }));
    }

    if (honorSystemCheckbox) {
      honorSystemCheckbox.addEventListener('change', () => {
        if (honorSystemConfirmedField) honorSystemConfirmedField.value = honorSystemCheckbox.checked ? '1' : '';
        if (submitReviewConfirm) submitReviewConfirm.disabled = !honorSystemCheckbox.checked;
      });
    }

    if (ocrTrainingConsentCheckbox) {
      ocrTrainingConsentCheckbox.addEventListener('change', () => {
        if (ocrTrainingConsentCheckbox.checked) recordOcrEvent('consent_granted');
      });
    }

    if (submitReviewConfirm) {
      submitReviewConfirm.addEventListener('click', () => {
        if (honorSystemCheckbox && !honorSystemCheckbox.checked) return;
        dismissSubmitReview();
        void submitConfirmedRunProof();
      });
    }

    if (submitReviewOverlay) {
      submitReviewOverlay.addEventListener('click', (event) => {
        if (event.target === submitReviewOverlay) dismissSubmitReview({ restoreFocus: true });
      });
    }

    // ── Form submit event ────────────────────────────────────────────────────

    form.addEventListener('submit', (event) => {
      if (state.onDateStep) {
        event.preventDefault();
        if (!validateDate()) {
          if (runDateInput && typeof runDateInput.focus === 'function') runDateInput.focus();
          return;
        }
        recomputeAlignment();
        goToStep(1);
        return;
      }
      if (state.currentStep === 1) {
        event.preventDefault();
        triggerAnalyse();
        return;
      }

      if (state.isSubmitting) {
        event.preventDefault();
        return;
      }

      // Always prevent default on step 2 first pass — show the review dialog instead
      event.preventDefault();

      syncSelectedRegistrationFields();
      syncFormAction();

      if (!form.getAttribute('action')) {
        setMessage('Select at least one eligible event before submitting.', 'error');
        validateEvents();
        return;
      }

      const isValid = validateAll();
      if (!isValid) {
        setMessage('Please fix the highlighted fields before submitting.', 'error');
        return;
      }

      // Show review/confirm overlay — actual submission happens in submitReviewConfirm handler
      if (!requireNameMismatchAcknowledgement('submit-review')) {
        return;
      }

      showSubmitReview();
    });

    document.addEventListener('click', (event) => {
      const button = event.target.closest?.('[data-open-run-proof-modal]');
      if (!button) return;
      event.preventDefault();
      openModal(button, null);
    });

    window.openRunProofModal = (overrides) => openModal(null, overrides || null);

    const params = new URLSearchParams(window.location.search || '');
    if (params.get('openRunProof') === '1') {
      const requestedRegistrationId = String(params.get('registrationId') || '').trim();
      params.delete('openRunProof');
      params.delete('registrationId');
      const nextQuery = params.toString();
      const nextUrl = window.location.pathname + (nextQuery ? '?' + nextQuery : '') + window.location.hash;
      window.history.replaceState({}, '', nextUrl);

      window.setTimeout(() => {
        const requestedTrigger = requestedRegistrationId
          ? Array.from(document.querySelectorAll('[data-open-run-proof-modal]')).find((trigger) => {
              return String(trigger.getAttribute('data-registration-id') || trigger.getAttribute('data-run-proof-registration-id') || '') === requestedRegistrationId;
            })
          : null;
        const dashboardTrigger = document.querySelector('[data-open-run-proof-modal][data-run-proof-surface="runner-dashboard"]');
        const fallbackTrigger = document.querySelector('[data-open-run-proof-modal]');
        openModal(requestedTrigger || dashboardTrigger || fallbackTrigger || null, null);
      }, 0);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady, { once: true });
    return;
  }

  onReady();
})();
