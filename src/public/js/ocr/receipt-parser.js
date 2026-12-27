/**
 * Reads payment details from the text of a receipt. Every detail is left empty when the text
 * is unclear, because a blank field is safer than a wrong one. No DOM access.
 */
(function () {
  'use strict';

  var MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  var MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  // Tesseract has no peso sign, so it reads one as a similar character.
  var AMOUNT = /(?:(PHP|[₱P#£¥BF])\s*)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{2})?(?![\d,.:/-]|\s*(?:km|mi|kg)\b)/gi;
  var NOT_THE_PAYMENT = /\b(?:fees?|charges?|balance|up to|cash\s?back|rewards?|points|vouchers?|discount|limit)\b/i;
  var ACCOUNT_LINE = /\b(?:acct|account|mobile|phone|card)\b/i;
  var DATE_LABEL = /\b(?:date|paid on|sent on|completed on)\b/i;

  function pad(value) { return String(value).padStart(2, '0'); }

  function toDate(year, month, day) {
    var date = new Date(Date.UTC(year, month - 1, day));
    if (year < 2000 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
    return year + '-' + pad(month) + '-' + pad(day);
  }

  function monthNumber(name) { return MONTH_KEYS.indexOf(name.slice(0, 3).toLowerCase()) + 1; }

  /** The clock time printed straight after a date. A phone's status bar clock never is. */
  function timeAfter(text) {
    var match = /^[\s,;|@•·-]*(?:(?:at|time)\b[\s:]*)?(\d{1,2}):(\d{2})(?::\d{2})?(?!\d)\s*([ap])?\.?(?:m\b)?/i.exec(text);
    if (!match) return '';
    var hour = Number(match[1]);
    if (Number(match[2]) > 59) return '';
    if (match[3]) {
      if (hour < 1 || hour > 12) return '';
      hour = (hour % 12) + (match[3].toLowerCase() === 'p' ? 12 : 0);
    } else if (hour > 23 || match[1].length === 1) {
      // "1:13" without AM or PM: the letters were probably missed.
      return '';
    }
    return pad(hour) + ':' + match[2];
  }

  function readDateTime(text) {
    var formats = [
      [new RegExp('\\b(\\d{1,2})[\\s-]+(' + MONTHS + ')\\.?,?[\\s-]+(\\d{4})(?!\\d)', 'gi'),
        function (m) { return toDate(Number(m[3]), monthNumber(m[2]), Number(m[1])); }],
      [new RegExp('\\b(' + MONTHS + ')\\.?\\s*(\\d{1,2}),?\\s*(\\d{4})(?!\\d)', 'gi'),
        function (m) { return toDate(Number(m[3]), monthNumber(m[1]), Number(m[2])); }],
      [/\b(\d{4})-(\d{2})-(\d{2})(?:T(?=\d))?/g,
        function (m) { return toDate(Number(m[1]), Number(m[2]), Number(m[3])); }],
      [/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?!\d)/g, function (m) {
        var first = Number(m[1]);
        var second = Number(m[2]);
        // 03/04/2026 is March 4 or April 3, so it is not used.
        if (first <= 12 && second <= 12 && first !== second) return '';
        return first > 12 ? toDate(Number(m[3]), second, first) : toDate(Number(m[3]), first, second);
      }]
    ];
    var found = [];
    formats.forEach(function (format) {
      var match;
      while ((match = format[0].exec(text))) {
        var paidOn = format[1](match);
        if (!paidOn) continue;
        var before = text.slice(0, match.index).split('\n');
        var label = before.slice(-2).join(' ');
        found.push({
          paidOn: paidOn,
          paidTime: timeAfter(text.slice(match.index + match[0].length)),
          labelled: DATE_LABEL.test(label)
        });
      }
    });
    var labelled = found.filter(function (item) { return item.labelled; });
    var candidates = labelled.length ? labelled : found;
    if (!candidates.length) return { paidOn: '', paidTime: '' };
    var sameDay = candidates.every(function (item) { return item.paidOn === candidates[0].paidOn; });
    if (!sameDay) return { paidOn: '', paidTime: '' };
    var times = unique(candidates.map(function (item) { return item.paidTime; }).filter(Boolean));
    return { paidOn: candidates[0].paidOn, paidTime: times.length === 1 ? times[0] : '' };
  }

  function unique(values) {
    return values.filter(function (value, index) { return values.indexOf(value) === index; });
  }

  /** Amounts in one line. Without a label, only money written with centavos counts. */
  function amountsIn(line, needsCentavos) {
    var values = [];
    var match;
    AMOUNT.lastIndex = 0;
    while ((match = AMOUNT.exec(line))) {
      if (!match[3] && (needsCentavos || !match[1])) continue;
      var value = Number(match[2].replace(/,/g, '') + (match[3] || ''));
      if (value > 0 && value <= 1000000) values.push(value.toFixed(2));
    }
    return values;
  }

  function readAmount(lines) {
    // The transfer amount comes before the total, because a total can include the app's fee.
    var labels = [
      /\b(?:amount|you sent|you paid)\b/i,
      /\btotal\b/i
    ];
    for (var i = 0; i < labels.length; i++) {
      var labelled = [];
      for (var j = 0; j < lines.length; j++) {
        var label = labels[i].exec(lines[j]);
        if (!label || NOT_THE_PAYMENT.test(lines[j]) || (i === 0 && /\btotal\b/i.test(lines[j]))) continue;
        var values = amountsIn(lines[j].slice(label.index + label[0].length), false);
        // Some layouts print the amount under its label.
        if (!values.length && /^[^A-Za-z0-9]*(?:(?:PHP|[P#£¥BF])\s*)?[\d,]+\.\d{2}\W*$/i.test(lines[j + 1] || '')) {
          values = amountsIn(lines[j + 1], true);
        }
        labelled = labelled.concat(values);
      }
      labelled = unique(labelled);
      if (labelled.length) return labelled.length === 1 ? labelled[0] : '';
    }
    var all = [];
    lines.forEach(function (line, index) {
      var isFeeValue = NOT_THE_PAYMENT.test(lines[index - 1] || '') && !/\d/.test(lines[index - 1]);
      if (!NOT_THE_PAYMENT.test(line) && !isFeeValue) all = all.concat(amountsIn(line, true));
    });
    all = unique(all);
    return all.length === 1 ? all[0] : '';
  }

  function cleanReference(text) {
    // Some receipts print the date on the same line as the reference.
    var value = text.split(new RegExp('\\b(?:' + MONTHS + ')\\b|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}/\\d{1,2}/', 'i'))[0];
    var tokens = value.replace(/^[^A-Za-z0-9]+/, '').split(/\s+/);
    var kept = [];
    for (var i = 0; i < tokens.length; i++) {
      // A copy icon beside the number is read as brackets or stray letters.
      if (!/^[A-Z0-9-]+$/.test(tokens[i]) || !(/\d/.test(tokens[i]) || tokens[i].length === 4)) break;
      kept.push(tokens[i]);
    }
    while (kept.length > 1 && kept[kept.length - 1].length === 1) kept.pop();
    var reference = kept.join(' ');
    var key = reference.replace(/[^A-Z0-9]/g, '');
    return key.length >= 4 && key.length <= 40 && /\d/.test(key) ? reference : '';
  }

  function readReference(lines) {
    var accounts = lines.filter(function (line) { return ACCOUNT_LINE.test(line); })
      .map(function (line) { return line.replace(/\D/g, ''); }).filter(Boolean);
    var labels = [
      /\b(?:reference|ref)\b\.?\s*(?:(?:number|num|no|id|code)\b)?[.:#\s]*/i,
      /\b(?:transaction|trace|confirmation|invoice)\s*(?:number|num|no|id|code)\b[.:#\s]*/i
    ];
    for (var i = 0; i < labels.length; i++) {
      for (var j = 0; j < lines.length; j++) {
        var match = labels[i].exec(lines[j]);
        if (!match || ACCOUNT_LINE.test(lines[j])) continue;
        var rest = lines[j].slice(match.index + match[0].length);
        var next = lines[j + 1] || '';
        var reference = cleanReference(rest);
        if (!reference && !/[A-Za-z0-9]{3}/.test(rest) && !ACCOUNT_LINE.test(next)) reference = cleanReference(next);
        if (reference && accounts.indexOf(reference.replace(/\D/g, '')) === -1) return reference;
      }
    }
    return '';
  }

  /** The account that received the money, not the app that sent it. */
  function readMethod(lines) {
    var brands = [
      ['maya', /\b(?:pay)?maya\b/i],
      ['gcash', /\bg-?\s?cash\b|\bg-?xchange\b/i],
      ['bpi', /\bbpi\b|bank of the philippine islands/i],
      ['cimb', /\bcimb\b/i],
      ['bank_transfer', /bank\b|\bbdo\b|\brcbc\b|\bpnb\b/i]
    ];
    var start = -1;
    for (var i = 0; i < lines.length && start < 0; i++) {
      if (/^\W*(?:(?:sent|paid|send|transfer(?:red)?)\s+to|to|recipient|receiver|payee|beneficiary|destination)\b/i.test(lines[i])) start = i;
    }
    if (start >= 0) {
      var block = [];
      for (var j = start; j < lines.length && j < start + 6; j++) {
        if (j > start && /^\W*(?:from|source|(?:transfer |total )?amount|total|ref|reference|date|transaction|transfer|fee)\b/i.test(lines[j])) break;
        block.push(lines[j]);
      }
      var text = block.join('\n');
      for (var k = 0; k < brands.length; k++) if (brands[k][1].test(text)) return brands[k][0];
    }
    var all = lines.join('\n');
    return /\bsent via g-?\s?cash\b/i.test(all) && !/insta\s?pay|pesonet|\bbank\b/i.test(all) ? 'gcash' : '';
  }

  function parseReceiptText(rawText) {
    var lines = String(rawText || '').split(/\r?\n/)
      .map(function (line) { return line.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var when = readDateTime(lines.join('\n'));
    return {
      amount: readAmount(lines),
      paidOn: when.paidOn,
      paidTime: when.paidTime,
      reference: readReference(lines),
      method: readMethod(lines)
    };
  }

  window.HelloRunReceiptParser = { parseReceiptText: parseReceiptText };
})();
