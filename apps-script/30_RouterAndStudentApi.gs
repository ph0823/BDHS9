function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.api) return apiGetResponse_(p);

  const page = String(p.page || '').toLowerCase();
  if(page === 'teacher_unified' || page === 'gv') {
    return HtmlService.createHtmlOutputFromFile('QuanLyBaiTap_CPP').setTitle('Quản lý bài tập C++');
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

/** Chạy 1 lần sau khi cập nhật backend V2. */
function setupSystem() {
  const ss=getSpreadsheet_();
  const st=ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);
  st.setFrozenRows(1); st.getRange('A:E').setNumberFormat('@');
  [210,80,60,180,270,155,155,160,180,80].forEach((w,i)=>st.setColumnWidth(i+1,w));
  Object.keys(ASSIGNMENTS).forEach(id=>{
    const env=ASSIGNMENTS[id];
    const p=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);
    const s=ensureSheet_(ss,env.submissionSheet,SUBMISSION_HEADERS);
    const j=ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS);
    p.setFrozenRows(1);s.setFrozenRows(1);j.setFrozenRows(1);
    p.getRange('A:E').setNumberFormat('@');p.getRange('J:J').setNumberFormat('@');
    s.getRange('A:F').setNumberFormat('@');s.getRange('J:J').setNumberFormat('@');
    j.getRange('A:Q').setNumberFormat('@');
    [230,210,80,60,180,80,70,110,70,430,155,155,155,155,85,240,90,160,180,155,320,170].forEach((w,i)=>p.setColumnWidth(i+1,w));
  });
  return {ok:true,version:CONFIG.VERSION,assignments:Object.keys(ASSIGNMENTS)};
}

/** Giữ tương thích nếu HTML cũ vẫn chạy trong Apps Script. */
function studentAction(payload) {
  return studentApiPost_(payload || {});
}

function studentApiPost_(payload) {
  const action = String(payload.action || '').toLowerCase();
  if (action === 'register') return registerStudent_(payload);
  if (action === 'judge_sample' || action === 'judge_submit' || action === 'judge_custom') return runJudgeAction_(payload);
  if (action === 'for_sync') return forSync_(payload);
  if (action === 'while_sync') return String(payload.assignmentId||'')===WHILE_V3_TRACE_ID?whileV3Sync_(payload):whileSync_(payload);
  if (action === 'feedback_read_ack') return feedbackReadAck_(payload);
   if (['activity','save','submit','help'].indexOf(action) >= 0) return studentActionCore_(payload);
  throw new Error('Hành động không hợp lệ.');
}

function registerStudent_(payload) {
  const identity = normalizeIdentity_(payload, true);
  const pinHash = normalizePinHash_(payload.pinHash);
  const clientId = limitText_(payload.clientId || '', 160);
  const operationId = limitText_(payload.operationId || '', 180);
  const now = new Date().toISOString();

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getSpreadsheet_();
    const sh = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
    const rows = readObjects_(sh, STUDENT_HEADERS);

    const samePerson = rows.find(r =>
      normalizeKeyPart_(r.CLASS) === normalizeKeyPart_(identity.className) &&
      String(r.STT) === String(identity.stt) &&
      normalizeKeyPart_(r.NAME) === normalizeKeyPart_(identity.name)
    );

    if (samePerson) {
      if (String(samePerson.PIN_HASH) !== pinHash) {
        throw new Error('Hồ sơ này đã có mã key khác. Hãy dùng đúng mã cũ hoặc liên hệ giáo viên.');
      }
      samePerson.LAST_LOGIN_AT = now;
      samePerson.LAST_CLIENT_ID = clientId;
      samePerson.LAST_OPERATION_ID = operationId;
      samePerson.STATUS = 'ACTIVE';
      writeStudentById_(sh, samePerson.STUDENT_ID, samePerson);
      return studentPublic_(samePerson, operationId);
    }

    const studentId = 'S-' + Utilities.getUuid();
    const rec = {
      STUDENT_ID: studentId,
      CLASS: identity.className,
      STT: identity.stt,
      NAME: identity.name,
      PIN_HASH: pinHash,
      CREATED_AT: now,
      LAST_LOGIN_AT: now,
      LAST_CLIENT_ID: clientId,
      LAST_OPERATION_ID: operationId,
      STATUS: 'ACTIVE'
    };
    sh.appendRow(objectToRow_(STUDENT_HEADERS, rec));
    return studentPublic_(rec, operationId);
  } finally {
    lock.releaseLock();
  }
}

function studentActionCore_(payload) {
  const env=assignmentEnv_(payload.assignmentId);
  const student=authenticateStudentById_(payload.studentId,payload.pinHash);
  const problemId=parseInt(payload.problemId,10);
  if(!(problemId>=1&&problemId<=assignmentProblemCount_(env)))throw new Error('Mã bài không hợp lệ.');
  const action=String(payload.action||'activity').toLowerCase();
  const groupId=groupForProblem_(problemId,env);
  const key=makeProgressKey_(student.STUDENT_ID,problemId);
  const clientId=limitText_(payload.clientId||'',160);
  const operationId=limitText_(payload.operationId||'',180);
  const now=new Date().toISOString();
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    const ss=getSpreadsheet_();
    const p=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);
    const s=ensureSheet_(ss,env.submissionSheet,SUBMISSION_HEADERS);
    const rowIndex=findRowByKey_(p,key);
    let rec=rowIndex?rowToObject_(PROGRESS_HEADERS,p.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]):blankProgressRecord_(key,student,problemId,groupId,now,clientId);
    if(!rec.FIRST_OPENED_AT)rec.FIRST_OPENED_AT=now;
    rec.STUDENT_ID=student.STUDENT_ID;rec.CLASS=student.CLASS;rec.STT=student.STT;rec.NAME=student.NAME;rec.PROBLEM_ID=problemId;rec.GROUP_ID=groupId;rec.LAST_ACTIVE_AT=now;rec.CLIENT_ID=clientId||rec.CLIENT_ID||'';rec.LAST_OPERATION_ID=operationId;rec.UPDATED_AT=now;
    if(action==='activity'){if(!rec.STATUS)rec.STATUS='OPENED';}
    if(action==='help'){rec.NEED_HELP=(String(payload.needHelp)==='true'||payload.needHelp===true)?'YES':'NO';if(!rec.STATUS)rec.STATUS='OPENED';}
    if(action==='save'||action==='submit'){const source=String(payload.sourceCode||'');if(source.length>CONFIG.MAX_SOURCE_CHARS)throw new Error('Mã nguồn quá dài.');if(action==='submit'&&source.trim().length<20)throw new Error('Mã nguồn quá ngắn hoặc đang trống.');rec.SOURCE_CODE=source;rec.SAVED_AT=now;rec.STATUS=action==='submit'?'SUBMITTED':'DRAFT';}
    if(action==='submit'){rec.ATTEMPT=(parseInt(rec.ATTEMPT,10)||0)+1;rec.SUBMITTED_AT=now;s.appendRow(objectToRow_(SUBMISSION_HEADERS,{RECORD_ID:Utilities.getUuid(),KEY:key,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,PROBLEM_ID:problemId,GROUP_ID:groupId,ATTEMPT:rec.ATTEMPT,SOURCE_CODE:rec.SOURCE_CODE,SUBMITTED_AT:now,CLIENT_ID:clientId}));}
    writeProgressRecord_(p,rowIndex,rec);touchStudent_(student.STUDENT_ID,clientId,operationId,now);
    return {ok:true,action,key,problemId,status:rec.STATUS,attempt:Number(rec.ATTEMPT)||0,needHelp:rec.NEED_HELP==='YES',savedAt:rec.SAVED_AT||'',submittedAt:rec.SUBMITTED_AT||'',lastOperationId:operationId,updatedAt:rec.UPDATED_AT||'',assignmentId:env.id,version:CONFIG.VERSION};
  }finally{lock.releaseLock();}
}

/** API GET/JSONP cho HTML nằm ngoài Apps Script. */
function apiGetResponse_(p) {
  let data;
  try {
    const api = String(p.api || '').toLowerCase();
    if (api === 'while_login') {data = whileLogin_(p);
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

function apiResume_(p) {
  const env=assignmentEnv_(p.assignmentId);
  let student;
  if(p.studentId)student=authenticateStudentById_(p.studentId,p.pinHash);
  else{const className=limitText_(String(p.className||'').trim().toUpperCase(),30);const stt=limitText_(String(p.stt||'').trim(),20);const pinHash=normalizePinHash_(p.pinHash);const name=limitText_(String(p.name||'').trim().replace(/\s+/g,' '),120);if(!className||!/^\d{1,3}$/.test(stt)||Number(stt)<=0)throw new Error('Lớp hoặc STT không hợp lệ.');student=findStudentByCredentials_(className,stt,pinHash,name);if(!student)throw new Error('Không tìm thấy hồ sơ. Kiểm tra Lớp, STT và mã key.');}
  const now=new Date().toISOString();touchStudent_(student.STUDENT_ID,limitText_(p.clientId||'',160),'',now);
  const sh=ensureSheet_(getSpreadsheet_(),env.progressSheet,PROGRESS_HEADERS);
  const rows=readObjects_(sh,PROGRESS_HEADERS).filter(r=>String(r.STUDENT_ID)===String(student.STUDENT_ID));
  const judgeMap=latestJudgeMapForStudent_(student.STUDENT_ID,env);
  const progress=rows.map(r=>{const j=judgeMap[Number(r.PROBLEM_ID)]||null;return {problemId:Number(r.PROBLEM_ID),groupId:r.GROUP_ID,status:r.STATUS||'OPENED',attempt:Number(r.ATTEMPT)||0,needHelp:r.NEED_HELP==='YES',savedAt:r.SAVED_AT||'',submittedAt:r.SUBMITTED_AT||'',updatedAt:r.UPDATED_AT||'',judgeVerdict:j?j.VERDICT:'',judgePassed:j?(Number(j.PASSED)||0):0,judgeTotal:j?(Number(j.TOTAL)||0):0,judgeAt:j?(j.CREATED_AT||''):'',teacherFeedback:r.TEACHER_FEEDBACK||'',feedbackAt:r.FEEDBACK_AT||''};});
  return {ok:true,profile:studentPublic_(student,''),progress,assignmentId:env.id,version:CONFIG.VERSION};
}

function apiProblem_(p) {
  const env=assignmentEnv_(p.assignmentId);
  const student=authenticateStudentById_(p.studentId,p.pinHash);const problemId=parseInt(p.problemId,10);if(!(problemId>=1&&problemId<=assignmentProblemCount_(env)))throw new Error('Mã bài không hợp lệ.');
  const key=makeProgressKey_(student.STUDENT_ID,problemId);const sh=ensureSheet_(getSpreadsheet_(),env.progressSheet,PROGRESS_HEADERS);const rowIndex=findRowByKey_(sh,key);
  if(!rowIndex){const j0=latestJudgeFor_(student.STUDENT_ID,problemId,env);return {ok:true,problemId,status:'NONE',attempt:0,sourceCode:'',needHelp:false,lastOperationId:'',updatedAt:'',savedAt:'',submittedAt:'',judgeVerdict:j0?j0.VERDICT:'',judgePassed:j0?(Number(j0.PASSED)||0):0,judgeTotal:j0?(Number(j0.TOTAL)||0):0,judgeAt:j0?(j0.CREATED_AT||''):'',teacherFeedback:'',feedbackAt:'',assignmentId:env.id};}
  const r=rowToObject_(PROGRESS_HEADERS,sh.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]);const j=latestJudgeFor_(student.STUDENT_ID,problemId,env);
  return {ok:true,problemId:Number(r.PROBLEM_ID),status:r.STATUS||'OPENED',attempt:Number(r.ATTEMPT)||0,sourceCode:r.SOURCE_CODE||'',needHelp:r.NEED_HELP==='YES',lastOperationId:r.LAST_OPERATION_ID||'',updatedAt:r.UPDATED_AT||'',savedAt:r.SAVED_AT||'',submittedAt:r.SUBMITTED_AT||'',judgeVerdict:j?j.VERDICT:'',judgePassed:j?(Number(j.PASSED)||0):0,judgeTotal:j?(Number(j.TOTAL)||0):0,judgeAt:j?(j.CREATED_AT||''):'',teacherFeedback:r.TEACHER_FEEDBACK||'',feedbackAt:r.FEEDBACK_AT||'',assignmentId:env.id};
}

function authenticateStudentById_(studentId, pinHash) {
  studentId = limitText_(studentId || '',210);
  pinHash = normalizePinHash_(pinHash);
  if (!studentId) throw new Error('Thiếu mã học sinh.');
  const ss = getSpreadsheet_();
  const sh = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
  const rowIndex = findRowByStudentId_(sh, studentId);
  if (!rowIndex) throw new Error('Không tìm thấy hồ sơ học sinh.');
  const r = rowToObject_(STUDENT_HEADERS, sh.getRange(rowIndex,1,1,STUDENT_HEADERS.length).getValues()[0]);
  if (String(r.PIN_HASH) !== pinHash) throw new Error('Mã key không đúng.');
  if (String(r.STATUS || 'ACTIVE') === 'LOCKED') throw new Error('Hồ sơ đang bị khóa.');
  return r;
}

function findStudentByCredentials_(className, stt, pinHash, name) {
  const ss = getSpreadsheet_();
  const sh = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
  let candidates = readObjects_(sh, STUDENT_HEADERS).filter(r =>
    normalizeKeyPart_(r.CLASS) === normalizeKeyPart_(className) &&
    String(r.STT) === String(stt) && String(r.PIN_HASH) === String(pinHash)
  );
  if (name) {
    const n = normalizeKeyPart_(name);
    const exact = candidates.filter(r => normalizeKeyPart_(r.NAME) === n);
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) candidates = exact;
  }
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) throw new Error('Có nhiều hồ sơ trùng Lớp/STT/key. Hãy nhập đúng họ tên để phân biệt.');
  return null;
}

function studentPublic_(r, operationId) {
  return {
    ok:true,studentId:r.STUDENT_ID,className:r.CLASS,stt:String(r.STT),name:r.NAME,
    lastOperationId:operationId || r.LAST_OPERATION_ID || '',version:CONFIG.VERSION
  };
}

function touchStudent_(studentId, clientId, operationId, now) {
  const ss = getSpreadsheet_();
  const sh = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
  const rowIndex = findRowByStudentId_(sh, studentId);
  if (!rowIndex) return;
  const r = rowToObject_(STUDENT_HEADERS, sh.getRange(rowIndex,1,1,STUDENT_HEADERS.length).getValues()[0]);
  r.LAST_LOGIN_AT = now || new Date().toISOString();
  if (clientId) r.LAST_CLIENT_ID = clientId;
  if (operationId) r.LAST_OPERATION_ID = operationId;
  writeStudentAtRow_(sh,rowIndex,r);
}

