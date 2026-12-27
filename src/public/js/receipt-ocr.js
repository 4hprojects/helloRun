/**
 * Fills the payment details from a receipt picture. The picture is read on the runner's own
 * device, and its text is never logged, stored, or sent. The runner checks and can change
 * every detail, and a failed reading never blocks sending the receipt.
 */
(function () {
  'use strict';

  var ENGINE_URL = '/js/vendor/tesseract/tesseract.min.js';
  // The first use downloads the engine, which is slow on mobile data.
  var LOAD_TIMEOUT_MS = 60000;
  var READ_TIMEOUT_MS = 30000;
  var MAX_IMAGE_SIDE = 3200;
  var FIELDS = {
    method: 'paidMethod', amount: 'paidAmount', paidOn: 'paidOn', paidTime: 'paidTime', reference: 'paidReference'
  };
  var READINGS = { amount: 'readAmount', paidOn: 'readPaidOn', paidTime: 'readPaidTime', reference: 'readReference' };

  var nonce = document.currentScript ? document.currentScript.nonce : '';
  var workerPromise = null;
  var queue = Promise.resolve();

  function withTimeout(promise, ms) {
    var timer;
    return Promise.race([
      promise,
      new Promise(function (_, reject) {
        timer = setTimeout(function () { reject(new Error('Receipt reading timed out.')); }, ms);
      })
    ]).finally(function () { clearTimeout(timer); });
  }

  function loadEngine() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = ENGINE_URL;
      if (nonce) script.nonce = nonce;
      script.addEventListener('load', resolve, { once: true });
      script.addEventListener('error', function () {
        script.remove();
        reject(new Error('The receipt reader did not load.'));
      }, { once: true });
      document.head.appendChild(script);
    });
  }

  function getWorker() {
    if (!workerPromise) {
      workerPromise = loadEngine().then(function () {
        return window.Tesseract.createWorker('eng', 1, {
          workerPath: '/js/vendor/tesseract/worker.min.js',
          corePath: '/js/vendor/tesseract',
          langPath: '/assets/tessdata'
        });
      });
    }
    return workerPromise;
  }

  function dropWorker() {
    var old = workerPromise;
    workerPromise = null;
    if (old) old.then(function (worker) { return worker.terminate(); }).catch(function () {});
  }

  function prepareImage(file) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      var url = URL.createObjectURL(file);
      image.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('The receipt picture could not be opened.'));
      };
      image.onload = function () {
        URL.revokeObjectURL(url);
        var scale = MAX_IMAGE_SIDE / Math.max(image.naturalWidth, image.naturalHeight);
        if (scale >= 1) return resolve(file);
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        return resolve(canvas);
      };
      image.src = url;
    });
  }

  function mergeReadings(first, second) {
    var merged = Object.assign({}, first);
    Object.keys(FIELDS).forEach(function (key) {
      if (merged[key] || !second[key]) return;
      // A time belongs to the date it was printed beside.
      if (key === 'paidTime' && second.paidOn !== merged.paidOn) return;
      merged[key] = second[key];
    });
    return merged;
  }

  function recognize(worker, image, mode) {
    return worker.setParameters({ tessedit_pageseg_mode: mode })
      .then(function () { return worker.recognize(image); })
      .then(function (result) { return window.HelloRunReceiptParser.parseReceiptText(result.data.text); });
  }

  function readImage(file) {
    var job = queue.then(function () {
      return Promise.all([withTimeout(getWorker(), LOAD_TIMEOUT_MS), prepareImage(file)]).then(function (ready) {
        // Mode 6 keeps a label and its value on one line. Mode 11 finds scattered text.
        return withTimeout(recognize(ready[0], ready[1], '6').then(function (first) {
          var isComplete = Object.keys(FIELDS).every(function (key) { return first[key]; });
          if (isComplete) return first;
          return recognize(ready[0], ready[1], '11').then(function (second) { return mergeReadings(first, second); });
        }), READ_TIMEOUT_MS);
      }).catch(function (error) {
        dropWorker();
        throw error;
      });
    });
    queue = job.catch(function () {});
    return job;
  }

  function attach(form, read) {
    var fileInput = form.querySelector('input[type="file"][name="paymentProofFile"]');
    var status = form.querySelector('[data-receipt-status]');
    var noTime = form.querySelector('[name="paidTimeMissing"]');
    if (!fileInput || !status) return;
    var field = function (name) { return form.querySelector('[name="' + name + '"]'); };
    var filled = {};
    var latest = 0;

    var updateTime = function () {
      var time = field(FIELDS.paidTime);
      time.required = !noTime.checked;
      time.disabled = noTime.checked;
      if (noTime.checked) time.value = '';
    };
    var clearReadings = function () {
      Object.keys(READINGS).forEach(function (key) { field(READINGS[key]).value = ''; });
    };

    Object.keys(FIELDS).forEach(function (key) {
      // From here on the value is the runner's own, so a later reading leaves it alone.
      ['input', 'change'].forEach(function (type) {
        field(FIELDS[key]).addEventListener(type, function () { delete filled[key]; });
      });
    });
    noTime.addEventListener('change', updateTime);
    updateTime();
    clearReadings();

    fileInput.addEventListener('change', function () {
      var run = ++latest;
      var file = fileInput.files && fileInput.files[0];
      clearReadings();
      Object.keys(filled).forEach(function (key) { field(FIELDS[key]).value = ''; });
      filled = {};
      if (!file) { status.textContent = ''; return undefined; }
      if (!/^image\/(?:jpeg|png)$/.test(file.type)) {
        status.textContent = 'We can only read pictures. Enter the details from your receipt.';
        return undefined;
      }
      status.textContent = 'Reading your receipt…';
      return read(file).then(function (result) {
        if (run !== latest) return;
        var hasReading = false;
        var hasFilled = false;
        Object.keys(FIELDS).forEach(function (key) {
          if (!result[key]) return;
          hasReading = true;
          if (READINGS[key]) field(READINGS[key]).value = result[key];
          var input = field(FIELDS[key]);
          if (input.value || input.disabled) return;
          input.value = result[key];
          if (!input.value) return;
          filled[key] = true;
          hasFilled = true;
        });
        if (hasFilled) status.textContent = 'We filled in what we could read. Check each detail before you send.';
        else if (hasReading) status.textContent = 'We kept the details you entered. Check them against your receipt.';
        else status.textContent = 'We could not read this receipt. Enter the details yourself.';
      }).catch(function () {
        if (run === latest) status.textContent = 'We could not read this receipt. Enter the details yourself.';
      });
    });
  }

  window.HelloRunReceiptOcr = { attach: attach, readImage: readImage };
  document.querySelectorAll('[data-receipt-status]').forEach(function (status) {
    var form = status.closest('form');
    if (form) attach(form, readImage);
  });
})();
