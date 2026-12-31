// Progressive enhancement for /support. Provider links and the text work without it.
(function initSupportPage() {
  'use strict';

  var status = document.querySelector('[data-support-status]');

  function announce(message) {
    if (!status) return;
    status.textContent = message;
  }

  function copy(value, message) {
    navigator.clipboard.writeText(value).then(function () {
      announce(message);
    }, function () {
      announce('Copy did not work. Please select the text and copy it.');
    });
  }

  if (navigator.clipboard) {
    document.querySelectorAll('[data-support-copy]').forEach(function (button) {
      button.hidden = false;
      button.addEventListener('click', function () {
        copy(button.getAttribute('data-support-copy'), button.getAttribute('data-support-copied'));
      });
    });
  }

  var share = document.querySelector('[data-support-share]');
  if (share && (navigator.share || navigator.clipboard)) {
    var url = share.getAttribute('data-support-share');
    share.hidden = false;
    share.addEventListener('click', function () {
      if (!navigator.share) return copy(url, 'Link copied.');
      navigator.share({ title: 'Support HelloRun', url: url }).catch(function (error) {
        // Closing the share sheet is not a failure.
        if (error && error.name !== 'AbortError') announce('Sharing did not work. Use the link below.');
      });
    });
  }

  var figure = document.querySelector('[data-support-qr]');
  if (figure) {
    var image = figure.querySelector('img');
    var showMissing = function () {
      figure.hidden = true;
      var note = document.querySelector('[data-support-qr-missing]');
      if (note) note.hidden = false;
    };
    if (image.complete && !image.naturalWidth) showMissing();
    else image.addEventListener('error', showMissing);
  }
})();
