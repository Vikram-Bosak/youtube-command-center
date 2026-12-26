/**
 * Google Apps Script — Paste into Extensions > Apps Script inside your Google Sheet,
 * then Deploy as Web App (Anyone can access) and paste the Web App URL into
 * GitHub Repo Secret `GOOGLE_SHEET_WEBHOOK_URL` (or Settings in Command Center).
 */
function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = JSON.parse(e.postData.contents);

  // 1. Daily Channel Summary Sheet
  var summarySheet = ss.getSheetByName('Daily_Summary') || ss.insertSheet('Daily_Summary');
  if (summarySheet.getLastRow() === 0) {
    summarySheet.appendRow([
      'Synced At',
      'Channel',
      'Handle',
      'Subscribers',
      'Total Views',
      'Today Uploads',
      'Daily Target',
      'Subs Gained Today',
      'Views Gained Today',
    ]);
  }
  (data.channels || []).forEach(function (c) {
    summarySheet.appendRow([
      data.syncedAt,
      c.title,
      c.handle || '',
      c.subscribers || 0,
      c.totalViews || 0,
      c.todayUploads || 0,
      c.dailyTarget || 0,
      c.subsGainedToday || 0,
      c.viewsGainedToday || 0,
    ]);
  });

  // 2. Tracked Videos Sheet (deduplicated by Video URL)
  var videoSheet = ss.getSheetByName('Videos') || ss.insertSheet('Videos');
  if (videoSheet.getLastRow() === 0) {
    videoSheet.appendRow(['Channel', 'Upload Date', 'Published UTC', 'Title', 'URL', 'Views', 'Likes']);
  }
  var existingUrls = {};
  if (videoSheet.getLastRow() > 1) {
    var urls = videoSheet.getRange(2, 5, videoSheet.getLastRow() - 1, 1).getValues();
    urls.forEach(function (r) {
      existingUrls[r[0]] = true;
    });
  }
  (data.videos || []).forEach(function (v) {
    if (!existingUrls[v.url]) {
      videoSheet.appendRow([v.channel, v.uploadDateLocal, v.publishedAt, v.title, v.url, v.views || 0, v.likes || 0]);
    }
  });

  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}
