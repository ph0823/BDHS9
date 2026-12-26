/** V3.0 Modular C++ Learning System — API router; cần toàn bộ CPP_*.gs và tnIfForDsChuoi.gs.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.api) return apiGetResponse_(p);

  const page = String(p.page || '').toLowerCase();
  if (page === 'theory_teacher' || page === 'quanlytn') {
    return HtmlService.createHtmlOutputFromFile('quanLyTN')
      .setTitle('Bảng điểm trắc nghiệm C++ 9')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  if(page === 'teacher_unified' || page === 'gv') {
    return HtmlService.createHtmlOutputFromFile('QuanLyBaiTap').setTitle('Quản lý bài tập C++');
  }
  if(page === 'while_teacher_v3') {return HtmlService.createHtmlOutputFromFile('While_Quest_GV_V3').setTitle('WHILE QUEST V3 - Giáo viên').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);}
  if(page === 'while_teacher') {return HtmlService.createHtmlOutputFromFile('While_Quest_GV').setTitle('WHILE QUEST - Giáo viên').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);}
  if (page === 'dowhilecode_gv') {return HtmlService.createHtmlOutputFromFile('DoWhileCode_GV').setTitle('DoWhileCode - Giáo viên').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);}
  if (page === 'whilecode_gv') {return HtmlService.createHtmlOutputFromFile('WhileCode_GV').setTitle('WhileCode - Giáo viên').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);}
  if (page === 'for_gv' || page === 'for_p1_teacher') {
     return HtmlService.createHtmlOutputFromFile('For_gv').setTitle('FOR P1 - Giáo viên').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
   }
  if (page === 'for_teacher') {
     return HtmlService.createHtmlOutputFromFile('for_giaovien').setTitle('FOR - Giáo viên').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
   }
   if (page === 'teacher') {
    return HtmlService.createHtmlOutputFromFile('if_morong_p1_giaovien')
      .setTitle('IF mở rộng - Giáo viên')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return HtmlService.createHtmlOutput(
    '<!doctype html><meta charset="utf-8"><title>IF Tuần 4 API</title>' +
    '<div style="font-family:Arial;padding:24px"><h3>IF mở rộng - Backend đa bộ bài</h3>' +
    '<p>Trang học sinh được nhúng trực tiếp trên Google Sites. Dùng <b>?page=teacher</b> để mở trang giáo viên.</p></div>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Nhận POST từ HTML nhúng/host bên ngoài. Trình duyệt có thể dùng fetch(..., mode:'no-cors'). */
function doPost(e) {
  try {
    let payload = {};
    if (e && e.parameter && e.parameter.payload) {
      payload = JSON.parse(e.parameter.payload);
    } else if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    }
    const result = studentApiPost_(payload || {});
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ok:false,error:errorText_(err)}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/** Giữ tương thích nếu HTML cũ vẫn chạy trong Apps Script. */
function studentAction(payload) {
  return studentApiPost_(payload || {});
}

function studentApiPost_(payload) {
  const action = String(payload.action || '').toLowerCase();
  if (action === 'theory_submit') return cppTheorySubmit_(payload);
  if (action === 'register') return registerStudent_(payload);
  if (action === 'judge_sample' || action === 'judge_submit' || action === 'judge_custom') return runJudgeAction_(payload);
  if (action === 'for_sync') return forSync_(payload);
  if (action === 'while_sync') return String(payload.assignmentId||'')===WHILE_V3_TRACE_ID?whileV3Sync_(payload):whileSync_(payload);
  if (action === 'feedback_read_ack') return feedbackReadAck_(payload);
   if (['activity','save','submit','help'].indexOf(action) >= 0) return studentActionCore_(payload);
  throw new Error('Hành động không hợp lệ.');
}

/** API GET/JSONP cho HTML nằm ngoài Apps Script. */
function apiGetResponse_(p) {
  let data;
  try {
    const api = String(p.api || '').toLowerCase();
    if (api === 'theory_login') {data = cppTheoryLogin_(p);
    } else if (api === 'theory_ack') {data = cppTheoryAck_(p);
    } else if (api === 'theory_exam_start') {data = cppExamStart_(p);
    } else if (api === 'theory_exam_status') {data = cppExamUpdate_(p,'status');
    } else if (api === 'theory_exam_save') {data = cppExamUpdate_(p,'save');
    } else if (api === 'theory_exam_submit') {data = cppExamUpdate_(p,'submit');
    } else if (api === 'while_login') {data = whileLogin_(p);
    } else if (api === 'while_status') {data = String(p.assignmentId||'')===WHILE_V3_TRACE_ID?whileV3Status_(p):whileStatus_(p);
    } else if(api === 'while_ack') {data = String(p.assignmentId||'')===WHILE_V3_TRACE_ID?whileV3Ack_(p):whileAck_(p);
    } else if (api === 'feedback_reads') { data = feedbackReads_(p);
    } else if (api === 'for_status') { data = forStatus_(p);
     } else if (api === 'ping') {
      data = {ok:true,version:CONFIG.VERSION,serverTime:new Date().toISOString()};
    } else if (api === 'resume') {
      data = apiResume_(p);
    } else if (api === 'problem') {
      data = apiProblem_(p);
    } else if (api === 'judge') {
      data = apiJudgeResult_(p);
    } else if (api === 'leaderboard') {
      data = apiLeaderboard_(p);
    } else {
      throw new Error('API không hợp lệ.');
    }
  } catch (err) {
    data = {ok:false,error:errorText_(err),version:CONFIG.VERSION};
  }

  const cb = String(p.callback || '');
  if (cb) {
    if (!/^[A-Za-z_$][0-9A-Za-z_$\.]*$/.test(cb)) {
      return ContentService.createTextOutput('/* callback invalid */')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService.createTextOutput(cb + '(' + JSON.stringify(data) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

