/**
 * Portal Unduh Sertifikat - SD National Global School (Code and Robo Champs)
 * Backend Google Apps Script
 *
 * Cara pakai:
 * 1. Buka Google Sheets target -> Extensions -> Apps Script.
 * 2. Tempel file ini ke Code.gs, lalu buat file HTML bernama "index" dan tempel isi index.html.
 * 3. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. URL Web App bisa langsung dibagikan, atau ditempel ke konstanta APPS_SCRIPT_API_URL
 *    di index.html jika ingin hosting frontend di GitHub Pages.
 */

const CONFIG = {
  SPREADSHEET_ID: '1B10VWcwVg-Z5xEWJ6udKNRTpzk7H0AmUE72QU6NHY5o',
  SHEETS: [
    { sheetName: 'Absen Siswa Sesi 1', rombel: 'Sesi 1', label: 'Rombel Sesi 1' },
    { sheetName: 'Absen Siswa Sesi 2', rombel: 'Sesi 2', label: 'Rombel Sesi 2' },
    { sheetName: 'Absen Siswa Sesi 3', rombel: 'Sesi 3', label: 'Rombel Sesi 3' }
  ],
  HEADER_ROW: 5,
  DATA_START_ROW: 7,
  CACHE_TTL_SECONDS: 120
};

/**
 * Entry point Web App:
 * - ?action=api -> mengembalikan JSON data siswa untuk frontend eksternal (misal GitHub Pages)
 * - tanpa parameter -> menyajikan halaman index.html langsung dari Apps Script
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).toLowerCase() : '';

  if (action === 'api') {
    const forceRefresh = e && e.parameter && e.parameter.refresh === '1';
    const payload = getCertificateData(forceRefresh);
    return ContentService
      .createTextOutput(JSON.stringify(payload))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return HtmlService
    .createTemplateFromFile('index')
    .evaluate()
    .setTitle('Unduh Sertifikat Siswa - SD National Global School')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Mengambil seluruh data siswa dari 3 tab rombel (Sesi 1, 2, 3).
 * Bisa dipanggil via google.script.run.getCertificateData() maupun endpoint ?action=api.
 */
function getCertificateData(forceRefresh) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'ngs_cert_data_v1';

  if (!forceRefresh) {
    const cached = cache.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (err) {
        // Lanjut baca ulang dari spreadsheet jika cache korup
      }
    }
  }

  const ss = getTargetSpreadsheet_();
  const students = [];
  const rombelSummary = [];

  CONFIG.SHEETS.forEach(function (cfg) {
    const sheet = ss.getSheetByName(cfg.sheetName);
    if (!sheet) {
      rombelSummary.push({
        rombel: cfg.rombel,
        sheetName: cfg.sheetName,
        total: 0,
        ready: 0,
        missing: true
      });
      return;
    }

    const lastRow = sheet.getLastRow();
    const lastCol = Math.max(sheet.getLastColumn(), 9);
    if (lastRow < CONFIG.DATA_START_ROW) {
      rombelSummary.push({
        rombel: cfg.rombel,
        sheetName: cfg.sheetName,
        total: 0,
        ready: 0
      });
      return;
    }

    const numRows = lastRow - CONFIG.DATA_START_ROW + 1;
    const range = sheet.getRange(CONFIG.DATA_START_ROW, 1, numRows, lastCol);
    const values = range.getDisplayValues();
    const richTextRows = range.getRichTextValues();

    let countTotal = 0;
    let countReady = 0;

    for (let i = 0; i < values.length; i++) {
      const row = values[i];
      const namaMurid = String(row[1] || '').trim();
      if (!namaMurid) continue;

      const no = String(row[0] || '').trim();
      const namaPanggilan = String(row[2] || '').trim();
      const jenisKelamin = String(row[3] || '').trim();
      const kelas = String(row[4] || '').trim();
      const jenisProgram = String(row[5] || '').trim() || 'Code and Robo Champs';
      const kelompokPengajar = String(row[6] || '').trim();

      // Cek baik teks polos di kolom I maupun hyperlink tertanam (rich text)
      const rawCellText = String(row[8] || '').trim();
      const richCell = richTextRows[i] && richTextRows[i][8];
      const embeddedUrl = extractUrlFromRichText_(richCell);
      const rawLink = embeddedUrl || extractFirstUrl_(rawCellText);

      const links = normalizeCertificateLink_(rawLink);
      countTotal += 1;
      if (links.hasCertificate) countReady += 1;

      students.push({
        id: cfg.rombel.toLowerCase().replace(/\s+/g, '-') + '-' + (no || (i + 1)),
        no: no,
        nama: namaMurid,
        panggilan: namaPanggilan,
        jenisKelamin: jenisKelamin,
        kelas: kelas,
        program: jenisProgram,
        kelompokPengajar: kelompokPengajar,
        rombel: cfg.rombel,
        sheetName: cfg.sheetName,
        hasCertificate: links.hasCertificate,
        rawUrl: links.rawUrl,
        previewUrl: links.previewUrl,
        downloadUrl: links.downloadUrl,
        openUrl: links.openUrl,
        fileType: links.fileType
      });
    }

    rombelSummary.push({
      rombel: cfg.rombel,
      sheetName: cfg.sheetName,
      total: countTotal,
      ready: countReady
    });
  });

  const result = {
    ok: true,
    school: 'SD National Global School',
    program: 'Code and Robo Champs',
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd MMM yyyy, HH:mm') + ' WIB',
    rombelSummary: rombelSummary,
    students: students
  };

  try {
    const serialized = JSON.stringify(result);
    if (serialized.length < 95000) {
      cache.put(cacheKey, serialized, CONFIG.CACHE_TTL_SECONDS);
    }
  } catch (err) {
    // Abaikan jika payload melebihi batas CacheService
  }

  return result;
}

function getTargetSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active && active.getId() === CONFIG.SPREADSHEET_ID) {
    return active;
  }
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function extractUrlFromRichText_(richText) {
  if (!richText) return '';
  const direct = richText.getLinkUrl();
  if (direct) return String(direct).trim();

  const runs = richText.getRuns ? richText.getRuns() : [];
  for (let i = 0; i < runs.length; i++) {
    const runUrl = runs[i].getLinkUrl();
    if (runUrl) return String(runUrl).trim();
  }
  return '';
}

function extractFirstUrl_(text) {
  if (!text) return '';
  const match = String(text).match(/https?:\/\/[^\s]+/i);
  return match ? match[0].trim() : '';
}

/**
 * Mengubah tautan Google Drive / PDF / Gambar menjadi link preview & direct download.
 */
function normalizeCertificateLink_(url) {
  if (!url) {
    return {
      hasCertificate: false,
      rawUrl: '',
      previewUrl: '',
      downloadUrl: '',
      openUrl: '',
      fileType: ''
    };
  }

  const clean = String(url).trim();
  const driveId = extractGoogleDriveFileId_(clean);

  if (driveId) {
    return {
      hasCertificate: true,
      rawUrl: clean,
      previewUrl: 'https://drive.google.com/file/d/' + driveId + '/preview',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + driveId,
      openUrl: 'https://drive.google.com/file/d/' + driveId + '/view',
      fileType: 'drive'
    };
  }

  const isImage = /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(clean);
  return {
    hasCertificate: true,
    rawUrl: clean,
    previewUrl: clean,
    downloadUrl: clean,
    openUrl: clean,
    fileType: isImage ? 'image' : 'url'
  };
}

function extractGoogleDriveFileId_(url) {
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/uc\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i,
    /docs\.google\.com\/(?:presentation|document)\/d\/([a-zA-Z0-9_-]+)/i
  ];

  for (let i = 0; i < patterns.length; i++) {
    const m = url.match(patterns[i]);
    if (m && m[1]) return m[1];
  }
  return '';
}
