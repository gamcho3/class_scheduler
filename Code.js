// ── 스프레드시트 시트명 ──────────────────────────────────
const SHEET_CALENDAR = "schedule"; // 컬럼: 날짜 | 제목 | 설명 | 상태 | 색상
const SHEET_NOTICE = "notice"; // 컬럼: 제목 | 날짜 | 내용
const SHEET_VACATION = "휴가신청"; // 컬럼: 이름 | 날짜 | 신청일시

// ── 화면 라우팅 ──────────────────────────────────────────
function doGet(e) {
  const page = e && e.parameter ? e.parameter.page : "";
  const pages = {
    calendar: { file: "index", title: "수업 스케줄러" },
    notice: { file: "notice", title: "공지사항" },
    vacation: { file: "vacation", title: "휴가신청" },
  };
  const selectedPage = Object.prototype.hasOwnProperty.call(pages, page)
    ? pages[page]
    : pages.calendar;
  const template = HtmlService.createTemplateFromFile(selectedPage.file);
  template.webAppUrl = ScriptApp.getService().getUrl();
  return template.evaluate().setTitle(selectedPage.title);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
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

function getCalendarData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_CALENDAR);
  const rows = sheet.getDataRange().getValues();

  return buildCalendarItems(rows);
}

// 공지사항
// 반환: [{id, title, date, content}, ...]  최신순
function getNoticesData() {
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
  return result;
}

// ── 휴가신청 저장 ────────────────────────────────────────
function submitVacation(name, date) {
  name = String(name || "").trim();
  date = String(date || "").trim();

  if (!name || !date) {
    return {
      success: false,
      message: "이름과 날짜를 입력해 주세요.",
    };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_VACATION);
  sheet.appendRow([name, date, new Date()]);

  return {
    success: true,
    message: name + "님의 휴가신청이 완료되었습니다.",
  };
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
