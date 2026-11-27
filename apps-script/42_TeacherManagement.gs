function getDashboard(password, assignmentId) {
  checkTeacherPassword_(password);const env=assignmentEnv_(assignmentId);const ss=getSpreadsheet_();const st=ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);const sh=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);const studentRows=readObjects_(st,STUDENT_HEADERS);const rows=readObjects_(sh,PROGRESS_HEADERS);const judgeRows=readObjects_(ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS),JUDGE_HEADERS);const latestJudge=latestJudgeMapAll_(judgeRows);
  const students=studentRows.map(r=>({studentId:r.STUDENT_ID,className:r.CLASS,stt:String(r.STT),name:r.NAME,createdAt:r.CREATED_AT||'',lastLoginAt:r.LAST_LOGIN_AT||'',status:r.STATUS||'ACTIVE'}));
  const items=rows.map(r=>{const j=latestJudge[String(r.STUDENT_ID)+'|'+String(r.PROBLEM_ID)]||{};return {key:r.KEY,studentId:r.STUDENT_ID,className:r.CLASS,stt:String(r.STT),name:r.NAME,problemId:Number(r.PROBLEM_ID),groupId:r.GROUP_ID,status:r.STATUS||'OPENED',attempt:Number(r.ATTEMPT)||0,firstOpenedAt:r.FIRST_OPENED_AT||'',lastActiveAt:r.LAST_ACTIVE_AT||'',savedAt:r.SAVED_AT||'',submittedAt:r.SUBMITTED_AT||'',needHelp:r.NEED_HELP==='YES',teacherNote:r.TEACHER_NOTE||'',reviewFlag:r.REVIEW_FLAG==='YES',teacherFeedback:r.TEACHER_FEEDBACK||'',feedbackAt:r.FEEDBACK_AT||'',updatedAt:r.UPDATED_AT||'',judgeVerdict:j.VERDICT||'',judgePassed:Number(j.PASSED)||0,judgeTotal:Number(j.TOTAL)||0,judgeAt:j.CREATED_AT||''};});
  return {ok:true,generatedAt:new Date().toISOString(),problemCount:assignmentProblemCount_(env),assignmentId:env.id,assignmentLabel:env.label,version:CONFIG.VERSION,students,items};
}

function getDetail(password, key, assignmentId) {
  checkTeacherPassword_(password);const env=assignmentEnv_(assignmentId);key=String(key||'');if(!key)throw new Error('Thiếu KEY.');const ss=getSpreadsheet_();const p=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);const s=ensureSheet_(ss,env.submissionSheet,SUBMISSION_HEADERS);const rowIndex=findRowByKey_(p,key);if(!rowIndex)throw new Error('Không tìm thấy bài làm.');const rec=rowToObject_(PROGRESS_HEADERS,p.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]);
  const history=readObjects_(s,SUBMISSION_HEADERS).filter(x=>x.KEY===key).sort((a,b)=>(Number(b.ATTEMPT)||0)-(Number(a.ATTEMPT)||0)).map(x=>({recordId:x.RECORD_ID,attempt:Number(x.ATTEMPT)||0,sourceCode:x.SOURCE_CODE||'',submittedAt:x.SUBMITTED_AT||''}));
  const judgeHistory=readObjects_(ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS),JUDGE_HEADERS).filter(x=>String(x.STUDENT_ID)===String(rec.STUDENT_ID)&&Number(x.PROBLEM_ID)===Number(rec.PROBLEM_ID)).sort((a,b)=>String(b.CREATED_AT).localeCompare(String(a.CREATED_AT))).map(x=>judgePublicForTeacher_(x,env.id));
  return {ok:true,assignmentId:env.id,latest:{key:rec.KEY,studentId:rec.STUDENT_ID,className:rec.CLASS,stt:String(rec.STT),name:rec.NAME,problemId:Number(rec.PROBLEM_ID),groupId:rec.GROUP_ID,status:rec.STATUS,attempt:Number(rec.ATTEMPT)||0,sourceCode:rec.SOURCE_CODE||'',firstOpenedAt:rec.FIRST_OPENED_AT||'',lastActiveAt:rec.LAST_ACTIVE_AT||'',savedAt:rec.SAVED_AT||'',submittedAt:rec.SUBMITTED_AT||'',needHelp:rec.NEED_HELP==='YES',teacherNote:rec.TEACHER_NOTE||'',reviewFlag:rec.REVIEW_FLAG==='YES',teacherFeedback:rec.TEACHER_FEEDBACK||'',feedbackAt:rec.FEEDBACK_AT||'',judgeVerdict:judgeHistory.length?judgeHistory[0].verdict:'',judgePassed:judgeHistory.length?judgeHistory[0].passed:0,judgeTotal:judgeHistory.length?judgeHistory[0].total:0,judgeAt:judgeHistory.length?judgeHistory[0].createdAt:''},history,judgeHistory};
}

function saveTeacherReview(password,key,note,reviewFlag,clearHelp,assignmentId){
  checkTeacherPassword_(password);const env=assignmentEnv_(assignmentId);key=String(key||'');const lock=LockService.getScriptLock();lock.waitLock(15000);try{const p=ensureSheet_(getSpreadsheet_(),env.progressSheet,PROGRESS_HEADERS);const rowIndex=findRowByKey_(p,key);if(!rowIndex)throw new Error('Không tìm thấy bài làm.');const rec=rowToObject_(PROGRESS_HEADERS,p.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]);rec.TEACHER_NOTE=limitText_(note||'',5000);rec.REVIEW_FLAG=reviewFlag?'YES':'NO';if(clearHelp)rec.NEED_HELP='NO';rec.UPDATED_AT=new Date().toISOString();writeProgressRecord_(p,rowIndex,rec);return {ok:true};}finally{lock.releaseLock();}
}


/**
 * Phản hồi dành cho học sinh - tách biệt hoàn toàn với ghi chú nội bộ giáo viên.
 * Truyền chuỗi rỗng để xóa phản hồi.
 */
function saveStudentFeedback(password,key,feedback,assignmentId){
  checkTeacherPassword_(password);const env=assignmentEnv_(assignmentId);key=String(key||'');const lock=LockService.getScriptLock();lock.waitLock(15000);try{const p=ensureSheet_(getSpreadsheet_(),env.progressSheet,PROGRESS_HEADERS);const rowIndex=findRowByKey_(p,key);if(!rowIndex)throw new Error('Không tìm thấy bài làm.');const rec=rowToObject_(PROGRESS_HEADERS,p.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]);const msg=limitText_(String(feedback||'').trim(),3000);rec.TEACHER_FEEDBACK=msg;rec.FEEDBACK_AT=msg?new Date().toISOString():'';rec.UPDATED_AT=new Date().toISOString();writeProgressRecord_(p,rowIndex,rec);return {ok:true,teacherFeedback:rec.TEACHER_FEEDBACK||'',feedbackAt:rec.FEEDBACK_AT||''};}finally{lock.releaseLock();}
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


