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

