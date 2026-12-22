/**
 * S.R. Associates — Admin-Only Enquiry Register (Google Apps Script)
 *
 * Security:
 * - Append-only doPost(e). No doGet() read/list/download endpoint exists.
 * - Execute as: Me (owner). Visitors have zero access to the Sheet or Drive folder.
 * - Run setupRegister() once from the Apps Script editor to initialize tabs,
 *   dropdowns, conditional formatting, Summary formulas, Restricted sharing,
 *   and the nightly .xlsx backup trigger.
 */

var BUSINESS_EMAILS = 'srassociatesdaund@gmail.com,amirmulani82@gmail.com';
var REGISTER_TITLE = 'SR Associates - Enquiry Register';
var BACKUP_FOLDER_NAME = 'SR Associates - Enquiry Backups';
var MAX_BACKUPS = 30;

var ENQUIRY_HEADERS = [
  'Enquiry ID',
  'Date',
  'Time (IST)',
  'Name',
  'Mobile',
  'Email',
  'Survey Type',
  'Location',
  'Area',
  'Preferred Date (dd/mm/yyyy)',
  'Message',
  'Status',
  'Assigned To',
  'Follow-up Date',
  'Remarks',
];

var STATUS_OPTIONS = ['New', 'Contacted', 'Site Visit', 'Quoted', 'Completed', 'Cancelled'];
var TEAM_OPTIONS = ['Sohel Shaikh', 'Anwar Shaikh', 'Sahil Mulani'];

/**
 * Run this function ONCE from the Apps Script editor to set up:
 * 1. "Enquiries" tab (headers, frozen row, filter, text Mobile, dropdowns, status colors)
 * 2. "Summary" tab (by Month, Survey Type, and Status)
 * 3. Restricted sharing (only srassociatesdaund@gmail.com & amirmulani82@gmail.com)
 * 4. Nightly .xlsx backup trigger
 */
function setupRegister() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getName() !== REGISTER_TITLE) {
    ss.rename(REGISTER_TITLE);
  }

  // 1. Setup Enquiries tab
  var sheet = ss.getSheetByName('Enquiries') || ss.insertSheet('Enquiries');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ENQUIRY_HEADERS);
  } else {
    sheet.getRange(1, 1, 1, ENQUIRY_HEADERS.length).setValues([ENQUIRY_HEADERS]);
  }

  var headerRange = sheet.getRange(1, 1, 1, ENQUIRY_HEADERS.length);
  headerRange
    .setBackground('#0B1F3A')
    .setFontColor('#F7F6F1')
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sheet.setFrozenRows(1);

  if (!sheet.getFilter()) {
    sheet.getRange(1, 1, Math.max(2, sheet.getMaxRows()), ENQUIRY_HEADERS.length).createFilter();
  }

  // Keep Mobile column (col 5) as plain text
  sheet.getRange(2, 5, sheet.getMaxRows() - 1, 1).setNumberFormat('@');

  // Status dropdown (col 12) & Assigned To dropdown (col 13)
  var statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPTIONS, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, 12, sheet.getMaxRows() - 1, 1).setDataValidation(statusRule);

  var teamRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(TEAM_OPTIONS, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange(2, 13, sheet.getMaxRows() - 1, 1).setDataValidation(teamRule);

  // Conditional formatting by Status (col L / 12)
  var statusRange = sheet.getRange(2, 1, sheet.getMaxRows() - 1, ENQUIRY_HEADERS.length);
  var statusColors = [
    ['New', '#FDEEE4', '#9A3412'],
    ['Contacted', '#E0F2FE', '#075985'],
    ['Site Visit', '#FEF3C7', '#92400E'],
    ['Quoted', '#EDE9FE', '#5B21B6'],
    ['Completed', '#E3EFE8', '#166534'],
    ['Cancelled', '#F1F5F9', '#475569'],
  ];
  var rules = statusColors.map(function (c) {
    return SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=$L2="' + c[0] + '"')
      .setBackground(c[1])
      .setFontColor(c[2])
      .setRanges([statusRange])
      .build();
  });
  sheet.setConditionalFormatRules(rules);

  // 2. Setup Summary tab
  var summary = ss.getSheetByName('Summary') || ss.insertSheet('Summary');
  summary.clear();
  summary.getRange('A1:B1').setValues([['Status', 'Count']]).setFontWeight('bold').setBackground('#0B1F3A').setFontColor('#FFFFFF');
  for (var i = 0; i < STATUS_OPTIONS.length; i++) {
    summary.getRange(i + 2, 1).setValue(STATUS_OPTIONS[i]);
    summary.getRange(i + 2, 2).setFormula('=COUNTIF(Enquiries!L:L, A' + (i + 2) + ')');
  }

  summary.getRange('D1:E1').setValues([['Survey Type', 'Count']]).setFontWeight('bold').setBackground('#0B1F3A').setFontColor('#FFFFFF');
  summary.getRange('D2').setFormula('=QUERY(Enquiries!G2:G, "SELECT G, COUNT(G) WHERE G IS NOT NULL GROUP BY G LABEL G \'\', COUNT(G) \'\'", 0)');

  summary.getRange('G1:H1').setValues([['Month (YYYY-MM)', 'Count']]).setFontWeight('bold').setBackground('#0B1F3A').setFontColor('#FFFFFF');
  summary.getRange('G2').setFormula('=ARRAYFORMULA(QUERY(IF(Enquiries!B2:B="", "", TEXT(Enquiries!B2:B, "yyyy-mm")), "SELECT Col1, COUNT(Col1) WHERE Col1 <> \'\' GROUP BY Col1 ORDER BY Col1 DESC LABEL Col1 \'\', COUNT(Col1) \'\'", 0))');

  // 3. Restrict sharing to admins only
  var file = DriveApp.getFileById(ss.getId());
  file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  ['srassociatesdaund@gmail.com', 'amirmulani82@gmail.com'].forEach(function (adminEmail) {
    try {
      file.addEditor(adminEmail);
    } catch (err) {
      // Ignore if already owner or same account
    }
  });

  // 4. Create nightly .xlsx backup trigger (11 PM - midnight IST)
  var triggers = ScriptApp.getProjectTriggers();
  var hasBackupTrigger = triggers.some(function (t) {
    return t.getHandlerFunction() === 'backupRegisterToXlsx';
  });
  if (!hasBackupTrigger) {
    ScriptApp.newTrigger('backupRegisterToXlsx').timeBased().everyDays(1).atHour(23).create();
  }
}

/**
 * Append-only endpoint for website quote requests.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return jsonResponse({ ok: false, message: 'Server busy. Please try again in a moment.' });
  }

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, message: 'Empty request body.' });
    }

    var data = JSON.parse(e.postData.contents);

    // Honeypot spam check
    if (data.honeypot && String(data.honeypot).trim().length > 0) {
      return jsonResponse({ ok: false, message: 'Blocked by spam check.' });
    }

    var name = String(data.name || '').trim();
    var mobile = String(data.mobile || '').replace(/\D/g, '');
    var email = String(data.email || '').trim();
    var surveyType = String(data.surveyType || '').trim();
    var location = String(data.location || '').trim();
    var area = String(data.area || '').trim();
    var preferredDate = String(data.preferredDate || '').trim();
    var message = String(data.message || '').trim();

    if (name.length < 2) return jsonResponse({ ok: false, message: 'Please provide a valid name.' });
    if (mobile.length < 10 || mobile.length > 13) return jsonResponse({ ok: false, message: 'Please provide a valid 10-digit mobile number.' });
    if (location.length < 3) return jsonResponse({ ok: false, message: 'Please provide the plot location.' });

    // Rate limit / duplicate protection (60 seconds)
    var cache = CacheService.getScriptCache();
    var dupKey = 'dup_' + mobile + '_' + surveyType.slice(0, 20);
    if (cache.get(dupKey)) {
      return jsonResponse({ ok: false, message: 'Duplicate submission detected. Please wait 1 minute.' });
    }
    cache.put(dupKey, '1', 60);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Enquiries');
    if (!sheet) {
      setupRegister();
      sheet = ss.getSheetByName('Enquiries');
    }

    var now = new Date();
    var istDate = Utilities.formatDate(now, 'Asia/Kolkata', 'dd/MM/yyyy');
    var istTime = Utilities.formatDate(now, 'Asia/Kolkata', 'HH:mm:ss');
    var enquiryId = 'SR-' + Utilities.formatDate(now, 'Asia/Kolkata', 'yyMMdd-HHmmss');

    sheet.appendRow([
      enquiryId,
      istDate,
      istTime,
      safeCell(name),
      "'" + mobile, // Keep mobile number as plain text
      safeCell(email),
      safeCell(surveyType),
      safeCell(location),
      safeCell(area),
      safeCell(preferredDate),
      safeCell(message),
      'New',
      '',
      '',
      '',
    ]);

    // Email admins
    var waDigits = mobile.length === 10 ? '91' + mobile : mobile;
    var waReply =
      'https://wa.me/' +
      waDigits +
      '?text=' +
      encodeURIComponent('Hello ' + name + ', thank you for contacting S.R. Associates regarding ' + surveyType + '.');

    MailApp.sendEmail({
      to: BUSINESS_EMAILS,
      subject: '[S.R. Associates] New Enquiry ' + enquiryId + ' — ' + surveyType,
      body:
        'New Survey Enquiry: ' + enquiryId + '\n' +
        'Date/Time (IST): ' + istDate + ' ' + istTime + '\n\n' +
        'Name: ' + name + '\n' +
        'Mobile: +' + waDigits + ' (Call: tel:+' + waDigits + ')\n' +
        'WhatsApp Customer: ' + waReply + '\n' +
        'Email: ' + (email || 'Not provided') + '\n' +
        'Survey Type: ' + surveyType + '\n' +
        'Location: ' + location + '\n' +
        'Area: ' + (area || 'Not specified') + '\n' +
        'Preferred Date: ' + (preferredDate || 'Not specified') + '\n' +
        'Message: ' + (message || 'None') + '\n',
    });

    // Customer confirmation email
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      MailApp.sendEmail({
        to: email,
        subject: 'S.R. Associates — Enquiry Received (' + enquiryId + ')',
        body:
          'Hello ' + name + ',\n\n' +
          'Thank you for contacting S.R. Associates, Daund, Pune.\n' +
          'Your enquiry reference ID is: ' + enquiryId + '\n\n' +
          'Survey Type: ' + surveyType + '\n' +
          'Location: ' + location + '\n\n' +
          'Our team will contact you shortly. For urgent queries, call +91 99757 65600.\n\n' +
          'Regards,\nS.R. Associates',
      });
    }

    // Instant Telegram alert
    var props = PropertiesService.getScriptProperties();
    var tgToken = props.getProperty('TELEGRAM_BOT_TOKEN');
    var tgChatId = props.getProperty('TELEGRAM_CHAT_ID');
    if (tgToken && tgChatId) {
      UrlFetchApp.fetch('https://api.telegram.org/bot' + tgToken + '/sendMessage', {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: tgChatId,
          text:
            '📍 New Enquiry (' + enquiryId + ')\n' +
            'Name: ' + name + '\n' +
            'Mobile: +' + waDigits + '\n' +
            'Type: ' + surveyType + '\n' +
            'Location: ' + location,
        }),
        muteHttpExceptions: true,
      });
    }

    return jsonResponse({ ok: true, id: enquiryId, message: 'Enquiry saved! Reference ID: ' + enquiryId });
  } catch (err) {
    return jsonResponse({ ok: false, message: 'Server error: ' + (err && err.message ? err.message : 'Unknown error') });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Nightly backup: exports the register as .xlsx into a private Drive folder
 * and keeps only the last 30 copies.
 */
function backupRegisterToXlsx() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var folders = DriveApp.getFoldersByName(BACKUP_FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(BACKUP_FOLDER_NAME);
  folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);

  var url = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx';
  var res = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
  });

  var stamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd_HHmm');
  var blob = res.getBlob().setName('SR_Associates_Register_' + stamp + '.xlsx');
  folder.createFile(blob);

  // Retain only the last 30 .xlsx backups
  var files = [];
  var iter = folder.getFiles();
  while (iter.hasNext()) {
    files.push(iter.next());
  }
  files.sort(function (a, b) {
    return b.getDateCreated().getTime() - a.getDateCreated().getTime();
  });
  for (var i = MAX_BACKUPS; i < files.length; i++) {
    files[i].setTrashed(true);
  }
}

function safeCell(val) {
  var s = String(val || '');
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
