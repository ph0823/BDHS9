/** V3.0 Modular C++ Learning System — Lưu bài, tiến độ, phản hồi đã đọc.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
function studentActionCore_(payload) {
  const env=assignmentEnv_(payload.assignmentId),student=authenticateStudentById_(payload.studentId,payload.pinHash);
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{return studentActionLocked_(payload,env,student);}finally{lock.releaseLock();}
}

// Caller holds the script lock. Durable submission ID survives retries & cache eviction.
function studentActionLocked_(payload,env,student,judgeSaveId) {
  const problemId=Number(payload.problemId);
  if(!Number.isInteger(problemId)||problemId<1||problemId>assignmentProblemCount_(env))throw new Error('Mã bài không hợp lệ.');
  const action=String(payload.action||'activity').toLowerCase();
  if(['activity','help','save','submit'].indexOf(action)<0)throw new Error('Hành động không hợp lệ.');
  const source=String(payload.sourceCode||''),sourceHash=sha256Text_(source);
  if(['save','submit'].indexOf(action)>=0&&source.length>CONFIG.MAX_SOURCE_CHARS)throw new Error('Mã nguồn quá dài.');
  if(action==='submit'&&source.trim().length<20)throw new Error('Mã nguồn quá ngắn hoặc đang trống.');
  const clientId=limitText_(payload.clientId||'',160),operationId=limitText_(payload.operationId||'',180);
  const key=makeProgressKey_(student.STUDENT_ID,problemId),groupId=groupForProblem_(problemId,env),now=new Date().toISOString();
  const ss=getSpreadsheet_(),p=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS),rowIndex=findRowByKey_(p,key);
  let rec=rowIndex?rowToObject_(PROGRESS_HEADERS,p.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]):blankProgressRecord_(key,student,problemId,groupId,now,clientId);
  let recent=[];try{recent=JSON.parse(rec.RECENT_OPS_JSON||'[]');if(!Array.isArray(recent))recent=[];}catch(e){}
  const signature=sha256Text_(JSON.stringify([action,action==='save'||action==='submit'?sourceHash:action==='help'?String(payload.needHelp):'']));
  const response=()=>({ok:true,action,key,problemId,status:rec.STATUS,attempt:Number(rec.ATTEMPT)||0,needHelp:rec.NEED_HELP==='YES',savedAt:rec.SAVED_AT||'',submittedAt:rec.SUBMITTED_AT||'',lastOperationId:operationId,updatedAt:rec.UPDATED_AT||'',assignmentId:env.id,version:CONFIG.VERSION});
  const previous=operationId&&recent.find(x=>x.id===operationId);
  if(previous&&previous.signature!==signature)throw new Error('Mã thao tác đã được dùng cho nội dung khác.');
  let submissions,opKey,stored;
  if(action==='submit'){
    submissions=ensureSheet_(ss,env.submissionSheet,SUBMISSION_HEADERS);
    opKey=operationId?sha256Text_(JSON.stringify([env.id,key,operationId])):'';
    if(opKey)stored=findObjectsByColumn_(submissions,SUBMISSION_HEADERS,'OPERATION_KEY',opKey)[0];
    if(stored){
      if(String(stored.SOURCE_HASH)!==sourceHash)throw new Error('Mã thao tác đã được dùng cho mã nguồn khác.');
      // Recover a successful append interrupted before progress write without replacing newer drafts.
      if(Number(rec.ATTEMPT||0)<Number(stored.ATTEMPT)){
        rec.ATTEMPT=Number(stored.ATTEMPT);rec.SUBMITTED_AT=stored.SUBMITTED_AT;
        if(!rec.UPDATED_AT||String(rec.UPDATED_AT)<=String(stored.SUBMITTED_AT)){
          rec.SOURCE_CODE=stored.SOURCE_CODE;rec.SAVED_AT=stored.SUBMITTED_AT;rec.STATUS='SUBMITTED';rec.UPDATED_AT=stored.SUBMITTED_AT;rec.LAST_OPERATION_ID=operationId;
        }
        writeProgressRecord_(p,rowIndex,rec);
      }
      return Object.assign(response(),{attempt:Number(stored.ATTEMPT),submittedAt:stored.SUBMITTED_AT,duplicate:true});
    }
  }
  if(previous)return Object.assign(response(),{duplicate:true});
  const changed=String(rec.SOURCE_CODE||'')!==source;
  // Compare inside the write lock, after checking receipts. A completed judge
  // records its original submission but must never replace a later draft.
  if(!judgeSaveId&&(action==='save'||action==='submit')&&changed&&
      String(payload.baseServerSavedAt||'')!==String(rec.SAVED_AT||'')){
    return {ok:false,conflict:true,errorCode:'DRAFT_CONFLICT',error:'Bản nháp trên máy chủ đã thay đổi. Hãy đối chiếu trước khi lưu.'};
  }
  if(!rec.FIRST_OPENED_AT)rec.FIRST_OPENED_AT=now;
  const preserveDraft=action==='submit'&&judgeSaveId&&String(rec.SOURCE_CODE||'')!==source;
  rec.STUDENT_ID=student.STUDENT_ID;rec.CLASS=student.CLASS;rec.STT=student.STT;rec.NAME=student.NAME;rec.PROBLEM_ID=problemId;rec.GROUP_ID=groupId;rec.LAST_ACTIVE_AT=now;rec.CLIENT_ID=clientId||rec.CLIENT_ID||'';rec.LAST_OPERATION_ID=operationId;rec.UPDATED_AT=now;
  if(action==='help')rec.NEED_HELP=(String(payload.needHelp)==='true')?'YES':'NO';
  if(action==='activity'||action==='help'){if(!rec.STATUS)rec.STATUS='OPENED';}
  if((action==='save'||action==='submit')&&!preserveDraft){
    // SAVED_AT is the source version. Keep it stable for identical code.
    if(changed||!rec.SAVED_AT){
      const last=Date.parse(rec.SAVED_AT||'');
      rec.SAVED_AT=new Date(Math.max(Date.parse(now),Number.isFinite(last)?last+1:0)).toISOString();
    }
    rec.SOURCE_CODE=source;
    rec.STATUS=action==='submit'?'SUBMITTED':'DRAFT';
  }
  if(action==='submit'){
    // If an earlier append succeeded but progress did not, use max historical attempt.
    const history=findObjectsByColumn_(submissions,SUBMISSION_HEADERS,'KEY',key);
    rec.ATTEMPT=history.reduce((max,x)=>Math.max(max,Number(x.ATTEMPT)||0),Number(rec.ATTEMPT)||0)+1;rec.SUBMITTED_AT=now;
    submissions.appendRow(objectToRow_(SUBMISSION_HEADERS,{RECORD_ID:Utilities.getUuid(),KEY:key,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,PROBLEM_ID:problemId,GROUP_ID:groupId,ATTEMPT:rec.ATTEMPT,SOURCE_CODE:source,SUBMITTED_AT:now,CLIENT_ID:clientId,OPERATION_KEY:opKey,SOURCE_HASH:sourceHash}));
    SpreadsheetApp.flush();
  }
  if(operationId){recent.push({id:operationId,signature:signature});rec.RECENT_OPS_JSON=JSON.stringify(recent.slice(-32));}
  writeProgressRecord_(p,rowIndex,rec);SpreadsheetApp.flush();touchStudent_(student.STUDENT_ID,clientId,operationId,now);
  return response();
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

function makeProgressKey_(studentId,problemId){return String(studentId)+'|'+String(problemId);}
function blankProgressRecord_(key,student,problemId,groupId,now,clientId){return {
  KEY:key,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,
  PROBLEM_ID:problemId,GROUP_ID:groupId,STATUS:'OPENED',ATTEMPT:0,SOURCE_CODE:'',
  FIRST_OPENED_AT:now,LAST_ACTIVE_AT:now,SAVED_AT:'',SUBMITTED_AT:'',NEED_HELP:'NO',
  TEACHER_NOTE:'',REVIEW_FLAG:'NO',CLIENT_ID:clientId||'',LAST_OPERATION_ID:'',UPDATED_AT:now,
  TEACHER_FEEDBACK:'',FEEDBACK_AT:''
};}
/* V9: biên nhận phản hồi dùng chung thiết bị (IF_W4_P1 / IF_W4_P2 / FOR_P1).
 * Không thay đổi các sheet IF/FOR đã có; khóa gồm học sinh + bộ bài + số bài.
 * Giáo viên sửa nội dung / thời gian gửi: fingerprint khác nên trạng thái trở thành MỚI.
 */
const FEEDBACK_READ_SHEET_V9='FeedbackReadsV1';
const FEEDBACK_READ_HEADERS_V9=['KEY','STUDENT_ID','ASSIGNMENT_ID','PROBLEM_ID','FINGERPRINT','READ_AT'];
function feedbackReadKeyV9_(sid,aid,pid){return String(sid)+'|'+String(aid)+'|'+String(pid);}
function feedbackReadSheetV9_(){return ensureSheet_(getSpreadsheet_(),FEEDBACK_READ_SHEET_V9,FEEDBACK_READ_HEADERS_V9);}
function feedbackReads_(params){
  const env=assignmentEnv_(params.assignmentId);
  const student=authenticateStudentById_(params.studentId,params.pinHash);
  const rows=readObjects_(feedbackReadSheetV9_(),FEEDBACK_READ_HEADERS_V9);
  const reads={};
  rows.forEach(r=>{if(String(r.STUDENT_ID)===String(student.STUDENT_ID)&&String(r.ASSIGNMENT_ID)===String(env.id))reads[String(r.PROBLEM_ID)]=String(r.FINGERPRINT||'');});
  return {ok:true,assignmentId:env.id,reads:reads};
}
function feedbackReadAck_(payload){
  const env=assignmentEnv_(payload.assignmentId);
  const student=authenticateStudentById_(payload.studentId,payload.pinHash);
  const pid=Number(payload.problemId);
  if(!Number.isInteger(pid)||pid<1||pid>assignmentProblemCount_(env))throw new Error('Bài không hợp lệ.');
  // Kiểm tra phiên bản phản hồi thực sự tồn tại, không cho ghi tùy ý.
  const progress=ensureSheet_(getSpreadsheet_(),env.progressSheet,PROGRESS_HEADERS);
  const pk=makeProgressKey_(student.STUDENT_ID,pid);
  const pr=findRowByKey_(progress,pk);
  if(!pr)throw new Error('Bài chưa có phản hồi.');
  const rec=rowToObject_(PROGRESS_HEADERS,progress.getRange(pr,1,1,PROGRESS_HEADERS.length).getValues()[0]);
  const feedback=String(rec.TEACHER_FEEDBACK||'');
  if(!feedback.trim())throw new Error('Phản hồi đã bị xóa.');
  const fingerprint=String(rec.FEEDBACK_AT||'')+'|'+feedback;
  if(String(payload.fingerprint||'')!==fingerprint)throw new Error('Phản hồi đã được cập nhật; vui lòng tải lại.');
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    const sh=feedbackReadSheetV9_(),key=feedbackReadKeyV9_(student.STUDENT_ID,env.id,pid),idx=findRowByKey_(sh,key);
    const row=[key,student.STUDENT_ID,env.id,pid,fingerprint,new Date().toISOString()];
    if(idx)sh.getRange(idx,1,1,row.length).setValues([row]);else sh.appendRow(row);
  }finally{lock.releaseLock();}
  return {ok:true,assignmentId:env.id,problemId:pid,fingerprint:fingerprint};
}
function setupFeedbackReadsV9(){const sh=feedbackReadSheetV9_();sh.setFrozenRows(1);return {ok:true,sheet:sh.getName()};}

