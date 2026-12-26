/** V3.0 Modular C++ Learning System — Hồ sơ học sinh, đăng nhập, xác thực.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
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
      assertStudentActive_(samePerson);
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
  assertStudentActive_(r);
  return r;
}

function findStudentByCredentials_(className, stt, pinHash, name) {
  const ss = getSpreadsheet_();
  const sh = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
  let candidates = readObjects_(sh, STUDENT_HEADERS).filter(r =>
    normalizeKeyPart_(r.CLASS) === normalizeKeyPart_(className) &&
    String(r.STT) === String(stt) && String(r.PIN_HASH) === String(pinHash) && ['LOCKED','DELETED'].indexOf(String(r.STATUS||'ACTIVE').toUpperCase())<0
  );
  if (name) {
    const n = normalizeKeyPart_(name);
    const exact = candidates.filter(r => normalizeKeyPart_(r.NAME) === n);
    if (exact.length === 1) return exact[0];
    if (exact.length > 1) candidates = exact;
    else return null;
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
  sh.getRange(rowIndex,7,1,3).setValues([[r.LAST_LOGIN_AT,r.LAST_CLIENT_ID||'',r.LAST_OPERATION_ID||'']]);
}

/** Hồ sơ học sinh cho trang giáo viên. Không trả PIN_HASH. */
function getStudentProfile(password, studentId, assignmentId) {
  checkTeacherPassword_(password);const env=assignmentEnv_(assignmentId);studentId=limitText_(studentId||'',210);if(!studentId)throw new Error('Thiếu mã học sinh.');const ss=getSpreadsheet_();const st=ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);const rowIndex=findRowByStudentId_(st,studentId);if(!rowIndex)throw new Error('Không tìm thấy hồ sơ học sinh.');const r=rowToObject_(STUDENT_HEADERS,st.getRange(rowIndex,1,1,STUDENT_HEADERS.length).getValues()[0]);const p=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);const jMap=latestJudgeMapForStudent_(studentId,env);const progress=readObjects_(p,PROGRESS_HEADERS).filter(x=>String(x.STUDENT_ID)===String(studentId)).map(x=>{const j=jMap[Number(x.PROBLEM_ID)]||null;return {key:x.KEY,problemId:Number(x.PROBLEM_ID),groupId:x.GROUP_ID,status:x.STATUS||'OPENED',attempt:Number(x.ATTEMPT)||0,needHelp:x.NEED_HELP==='YES',reviewFlag:x.REVIEW_FLAG==='YES',teacherFeedback:x.TEACHER_FEEDBACK||'',feedbackAt:x.FEEDBACK_AT||'',updatedAt:x.UPDATED_AT||'',judgeVerdict:j?j.VERDICT:'',judgePassed:j?(Number(j.PASSED)||0):0,judgeTotal:j?(Number(j.TOTAL)||0):0,judgeAt:j?(j.CREATED_AT||''):''};});return {ok:true,assignmentId:env.id,profile:{studentId:r.STUDENT_ID,className:r.CLASS,stt:String(r.STT),name:r.NAME,createdAt:r.CREATED_AT||'',lastLoginAt:r.LAST_LOGIN_AT||'',status:r.STATUS||'ACTIVE'},progress};
}

/** Sửa hồ sơ HS và đồng bộ thông tin hiển thị ở các sheet bài làm/lịch sử. */
function updateStudentProfile(password, studentId, className, stt, name) {
  checkTeacherPassword_(password);
  studentId = limitText_(studentId || '', 210);
  const identity = normalizeIdentity_({className:className,stt:stt,name:name}, true);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const ss = getSpreadsheet_();
    const st = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
    const rowIndex = findRowByStudentId_(st, studentId);
    if (!rowIndex) throw new Error('Không tìm thấy hồ sơ học sinh.');
    const allStudents = readObjects_(st, STUDENT_HEADERS);
    const conflict = allStudents.find(x => String(x.STUDENT_ID)!==String(studentId) &&
      normalizeKeyPart_(x.CLASS)===normalizeKeyPart_(identity.className) &&
      String(x.STT)===String(identity.stt) && normalizeKeyPart_(x.NAME)===normalizeKeyPart_(identity.name));
    if (conflict) throw new Error('Đã có hồ sơ khác trùng Lớp, STT và Họ tên.');

    const rec = rowToObject_(STUDENT_HEADERS, st.getRange(rowIndex,1,1,STUDENT_HEADERS.length).getValues()[0]);
    rec.CLASS = identity.className; rec.STT = identity.stt; rec.NAME = identity.name;
    writeStudentAtRow_(st,rowIndex,rec);

    const p = ensureSheet_(ss,CONFIG.PROGRESS_SHEET,PROGRESS_HEADERS);
    const pRows = readObjects_(p,PROGRESS_HEADERS);
    pRows.forEach((x,i)=>{
      if(String(x.STUDENT_ID)===String(studentId)){
        x.CLASS=identity.className; x.STT=identity.stt; x.NAME=identity.name; x.UPDATED_AT=new Date().toISOString();
        p.getRange(i+2,1,1,PROGRESS_HEADERS.length).setValues([objectToRow_(PROGRESS_HEADERS,x)]);
      }
    });

    const s = ensureSheet_(ss,CONFIG.SUBMISSION_SHEET,SUBMISSION_HEADERS);
    const sRows = readObjects_(s,SUBMISSION_HEADERS);
    sRows.forEach((x,i)=>{
      if(String(x.STUDENT_ID)===String(studentId)){
        x.CLASS=identity.className; x.STT=identity.stt; x.NAME=identity.name;
        s.getRange(i+2,1,1,SUBMISSION_HEADERS.length).setValues([objectToRow_(SUBMISSION_HEADERS,x)]);
      }
    });
    return {ok:true,studentId:studentId,className:identity.className,stt:identity.stt,name:identity.name};
  } finally { lock.releaseLock(); }
}

/** Đặt lại key 4 số. Không thay STUDENT_ID và không làm mất bài. */
function resetStudentPin(password, studentId, newPin) {
  checkTeacherPassword_(password);
  studentId = limitText_(studentId || '', 210);
  newPin = String(newPin || '').trim();
  if (!/^\d{4}$/.test(newPin)) throw new Error('Key mới phải gồm đúng 4 chữ số.');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const ss = getSpreadsheet_();
    const st = ensureSheet_(ss, CONFIG.STUDENTS_SHEET, STUDENT_HEADERS);
    const rowIndex = findRowByStudentId_(st, studentId);
    if (!rowIndex) throw new Error('Không tìm thấy hồ sơ học sinh.');
    const rec = rowToObject_(STUDENT_HEADERS, st.getRange(rowIndex,1,1,STUDENT_HEADERS.length).getValues()[0]);
    rec.PIN_HASH = hashStudentPin_(newPin);
    rec.LAST_OPERATION_ID = 'teacher-reset-pin-' + new Date().getTime();
    writeStudentAtRow_(st,rowIndex,rec);
    return {ok:true,studentId:studentId,newPin:newPin};
  } finally { lock.releaseLock(); }
}

/** GV tra cứu key 4 số đã đăng ký mà không thay đổi mã, học sinh hay bài làm.
 * Chỉ dùng được khi key hiện hành được băm bằng hashStudentPin_.
 * Trả key duy nhất sau khi xác thực mật khẩu giáo viên.
 */
function teacherRevealStudentPin(password, studentId) {
  checkTeacherPassword_(password);
  studentId=limitText_(studentId||'',210);
  if(!studentId)throw new Error('Thiếu mã học sinh.');
  const sh=ensureSheet_(getSpreadsheet_(),CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);
  const rowIndex=findRowByStudentId_(sh,studentId);
  if(!rowIndex)throw new Error('Không tìm thấy học sinh.');
  const record=rowToObject_(STUDENT_HEADERS,sh.getRange(rowIndex,1,1,STUDENT_HEADERS.length).getValues()[0]);
  const target=String(record.PIN_HASH||'').toLowerCase();
  if(!/^[a-f0-9]{64}$/.test(target))throw new Error('Hồ sơ không có PIN_HASH hợp lệ.');
  for(let i=0;i<=9999;i++){
    const pin=('0000'+i).slice(-4);
    if(hashStudentPin_(pin)===target){
      return {ok:true,found:true,pin:pin,studentId:studentId};
    }
  }
  return {ok:true,found:false,studentId:studentId};
}

function hashStudentPin_(pin) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'IF_TUAN1_KEY|' + String(pin), Utilities.Charset.UTF_8);
  return bytes.map(b => ('0' + ((b < 0 ? b + 256 : b).toString(16))).slice(-2)).join('');
}


function normalizeIdentity_(p,requireName){
  const className=limitText_(String(p.className||'').trim().toUpperCase(),30);
  const stt=limitText_(String(p.stt||'').trim(),20);
  const name=limitText_(String(p.name||'').trim().replace(/\s+/g,' '),120);
  if(!className)throw new Error('Thiếu lớp.');
  if(!/^\d{1,3}$/.test(stt)||Number(stt)<=0)throw new Error('STT không hợp lệ.');
  if(requireName && name.length<2)throw new Error('Họ tên không hợp lệ.');
  return {className,stt:String(Number(stt)),name};
}
function normalizePinHash_(x){x=String(x||'').trim().toLowerCase();if(!/^[0-9a-f]{64}$/.test(x))throw new Error('Mã key không hợp lệ.');return x;}
function normalizeKeyPart_(s){return String(s||'').trim().toUpperCase().replace(/\s+/g,' ');}
function checkTeacherPassword_(password){
  const expected=PropertiesService.getScriptProperties().getProperty('TEACHER_PASSWORD');
  if(!expected||expected==='CHANGE_ME_2026')throw new Error('Chưa cấu hình TEACHER_PASSWORD trong Script Properties.');
  if(String(password||'')!==expected)throw new Error('Mật khẩu giáo viên không đúng.');
}

function assertStudentActive_(r){if(['LOCKED','DELETED'].indexOf(String(r.STATUS||'ACTIVE').toUpperCase())>=0)throw new Error('Hồ sơ đang bị khóa hoặc đã bị xóa.');}
