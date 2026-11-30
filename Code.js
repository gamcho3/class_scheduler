// ── 스프레드시트 시트명 ──────────────────────────────────
const SHEET_CALENDAR = "일정"; // 컬럼: 날짜 | 제목 | 설명 | 상태 | 색상
const SHEET_NOTICE = "공지사항"; // 컬럼: 제목 | 날짜 | 내용
const SHEET_VACATION = "휴가신청"; // 컬럼: 이름 | 날짜 | 신청일시

// ── CORS 헤더 ────────────────────────────────────────────
function corsHeaders() {
  return ContentService.createTextOutput().setMimeType(
    ContentService.MimeType.JSON,
  );
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON,
  );
}



// ── GET ──────────────────────────────────────────────────
function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : "";

  if (action === "calendar") return getCalendar();
  if (action === "notices") return getNotices();

  return HtmlService.createHtmlOutputFromFile("index").setTitle("수업 스케줄러");
}

// 캘린더 (공휴일 + 이벤트 통합)
// 반환: [{날짜:"YY-MM-DD", 제목, 설명, 상태, 색상}, ...]
function buildCalendarItems(rows) {
  const result = [];

  for (let i = 1; i < rows.length; i++) {
    // 1행은 헤더
    const [날짜, 제목, 설명, 상태, 색상] = rows[i];
    if (!날짜) continue;

    result.push({
      날짜: formatDate(날짜), // "YY-MM-DD"
      제목: String(제목 || ""),
      설명: String(설명 || ""),
      상태: String(상태 || ""),
      색상: String(색상 || "#888888"),
    });
  }

  return result;
}

function getCalendar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_CALENDAR);
  const rows = sheet.getDataRange().getValues();

  return jsonResponse(buildCalendarItems(rows));
}

// 공지사항
// 반환: [{id, title, date, content}, ...]  최신순
function getNotices() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NOTICE);
  const rows = sheet.getDataRange().getValues();

  const result = [];
  for (let i = 1; i < rows.length; i++) {
    const [제목, 날짜, 내용] = rows[i];
    if (!제목) continue;

    result.push({
      id: i,
      title: String(제목 || ""),
      date: formatDate(날짜),
      content: String(내용 || ""),
    });
  }
  result.reverse(); // 최신 공지가 위로
  return jsonResponse(result);
}

// ── POST ─────────────────────────────────────────────────
function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return jsonResponse({ status: "error", message: "잘못된 요청입니다." });
  }

  // 휴가신청: {action:'vacation', name, date}
  if (data.action === "vacation") {
    return submitVacation(data);
  }

  // FCM 토큰 저장: {token, userAgent}
  if (data.token) {
    return saveToken(data);
  }

  return jsonResponse({ status: "error", message: "알 수 없는 요청입니다." });
}

// ── FCM 토큰 저장 ────────────────────────────────────────
function saveToken(data) {
  var token = data.token;
  var userAgent = data.userAgent || "Unknown Device";

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["등록 시간", "FCM 토큰", "기기 정보"]);
  }

  var lastRow = sheet.getLastRow();
  var isDuplicate = false;
  if (lastRow > 1) {
    var existingTokens = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
    isDuplicate = existingTokens.some(function (row) {
      return row[0] === token;
    });
  }

  if (!isDuplicate) {
    sheet.appendRow([new Date(), token, userAgent]);
    return jsonResponse({
      status: "success",
      message: "새로운 토큰이 성공적으로 저장되었습니다.",
    });
  } else {
    return jsonResponse({
      status: "success",
      message: "이미 등록된 기기 토큰입니다.",
    });
  }
}

// ── 휴가신청 저장 ────────────────────────────────────────
function submitVacation(data) {
  var name = String(data.name || "").trim();
  var date = String(data.date || "").trim();

  if (!name || !date) {
    return jsonResponse({
      success: false,
      message: "이름과 날짜를 입력해 주세요.",
    });
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_VACATION);
  sheet.appendRow([name, date, new Date()]);

  return jsonResponse({
    success: true,
    message: name + "님의 휴가신청이 완료되었습니다.",
  });
}

// ── 공통 JSON 응답 헬퍼 ──────────────────────────────────
function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

// ── 날짜 포맷 헬퍼 ───────────────────────────────────────
// 스프레드시트 날짜 셀(Date 객체) 또는 문자열 → "YY-MM-DD"
function formatDate(value) {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d)) return String(value); // 이미 문자열이면 그대로

  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

// function setupDailyTrigger() {
//   // 기존에 설정된 동일한 트리거가 있다면 중복 방지를 위해 삭제합니다.
//   var triggers = ScriptApp.getProjectTriggers();
//   for (var i = 0; i < triggers.length; i++) {
//       ScriptApp.deleteTrigger(triggers[i]);
//   }

//   // 매일 아침 9시 10분 설정
//   ScriptApp.newTrigger('checkInPush')
//     .timeBased()
//     .everyDays(1)
//     .atHour(9)
//     .nearMinute(10)
//     .create();

//   ScriptApp.newTrigger('checkOutPush')
//     .timeBased()
//     .everyDays(1)
//     .atHour(16)
//     .nearMinute(40)
//     .create();

//   Logger.log("주말 제외 매일 9시 10분 트리거가 성공적으로 설정되었습니다.");
// }
