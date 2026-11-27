/* =========== FOR LEARNING ADD-ON V1.0: độc lập với Online Judge IF =========== */
const FOR_ASSIGNMENT_ID='FOR_LYTHUYET_V1';
const FOR_LEARNING_SHEET='ForLearningV1';
const FOR_EVENTS_SHEET='ForEventsV1';
const FOR_TOPICS=['flow','print','exp','sum','count','max','break','continue'];
const FOR_METRICS=['firstRight','firstWrong','retries','checks','wrong','right'];
const FOR_LEARNING_HEADERS=['STUDENT_ID','CLASS','STT','NAME','ASSIGNMENT_ID','STATUS','LAST_SECTION','COMPLETED_SECTIONS','FIRST_TRY_CORRECT','TOTAL_CHECKS','RETRY_COUNT','WRONG_COUNT','TOPICS_JSON','LAST_OPERATION_ID','UPDATED_AT','COMPLETION_JSON','CURRENT_SECTION'];
const FOR_EVENTS_HEADERS=['EVENT_ID','OPERATION_ID','STUDENT_ID','CLASS','STT','NAME','TOPIC_ID','ACTION','DELTA_CHECKS','DELTA_WRONG','DELTA_FIRST_RIGHT','DELTA_RETRIES','CREATED_AT'];
function forEnsureSheets_(){const ss=getSpreadsheet_();ensureSheet_(ss,FOR_LEARNING_SHEET,FOR_LEARNING_HEADERS);ensureSheet_(ss,FOR_EVENTS_SHEET,FOR_EVENTS_HEADERS);}
function forCleanTopics_(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Dữ liệu thống kê không hợp lệ.');
  const out={}; FOR_TOPICS.forEach(id=>{
    const src=raw[id]||{};const dst={};
    FOR_METRICS.forEach(k=>{const v=Number(src[k]||0);if(!Number.isSafeInteger(v)||v<0||v>1000000)throw new Error('Bộ đếm không hợp lệ: '+id+'/'+k);dst[k]=v;});
    if(dst.firstRight+dst.firstWrong>dst.checks||dst.right+dst.wrong!==dst.checks)throw new Error('Bộ đếm không nhất quán: '+id);
    out[id]=dst;
  });return out;
}
function forTotals_(topics){let t={firstRight:0,checks:0,retries:0,wrong:0};FOR_TOPICS.forEach(id=>Object.keys(t).forEach(k=>t[k]+=topics[id][k]));return t;}
function forGetRow_(studentId){const sh=ensureSheet_(getSpreadsheet_(),FOR_LEARNING_SHEET,FOR_LEARNING_HEADERS),n=sh.getLastRow();if(n<2)return {sh,row:0,rec:null};const r=sh.getRange(2,1,n-1,1).createTextFinder(studentId).matchEntireCell(true).findNext();return{sh,row:r?r.getRow():0,rec:r?rowToObject_(FOR_LEARNING_HEADERS,sh.getRange(r.getRow(),1,1,FOR_LEARNING_HEADERS.length).getValues()[0]):null};}
function forCleanCompletion_(raw){
 let value=raw;
 if(typeof value==='string'){try{value=JSON.parse(value||'{}')}catch(e){value={}}}
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 const result={};for(let i=1;i<=12;i++)if(value[String(i)]===true)result[String(i)]=true;
 return result;
}
function forStatus_(p){
 const student=authenticateStudentById_(p.studentId,p.pinHash);const x=forGetRow_(student.STUDENT_ID);let topics=null;
 if(x.rec){try{topics=JSON.parse(x.rec.TOPICS_JSON||'{}');}catch(e){topics=null;}}
 return {ok:true,assignmentId:FOR_ASSIGNMENT_ID,student:{studentId:student.STUDENT_ID,className:student.CLASS,stt:String(student.STT),name:student.NAME},progress:x.rec?{status:x.rec.STATUS,lastSection:Number(x.rec.CURRENT_SECTION)||Number(x.rec.LAST_SECTION)||1,completedSections:Number(x.rec.COMPLETED_SECTIONS)||0,completion:forCleanCompletion_(x.rec.COMPLETION_JSON),topics:topics,lastOperationId:x.rec.LAST_OPERATION_ID||'',updatedAt:x.rec.UPDATED_AT||''}:null};
}
function forSync_(payload){
 if(String(payload.assignmentId)!==FOR_ASSIGNMENT_ID)throw new Error('assignmentId FOR không hợp lệ.');
 const student=authenticateStudentById_(payload.studentId,payload.pinHash);
 const op=limitText_(String(payload.operationId||''),120);if(!/^[A-Za-z0-9_-]{8,120}$/.test(op))throw new Error('operationId không hợp lệ.');
 const incoming=forCleanTopics_(payload.topics),lastSection=Number(payload.lastSection),completed=Number(payload.completedSections),completion=forCleanCompletion_(payload.completion),currentSection=Number(payload.currentSection||lastSection);
 if(!Number.isInteger(lastSection)||lastSection<0||lastSection>12||!Number.isInteger(completed)||completed<0||completed>12||!Number.isInteger(currentSection)||currentSection<1||currentSection>12)throw new Error('Tiến độ không hợp lệ.');
 const lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
  forEnsureSheets_();const prev=forGetRow_(student.STUDENT_ID),old=prev.rec; if(old&&String(old.LAST_OPERATION_ID)===op)return {ok:true,duplicate:true,operationId:op};
  let before={};FOR_TOPICS.forEach(id=>{before[id]={};FOR_METRICS.forEach(k=>before[id][k]=0)});
  if(old){try{before=forCleanTopics_(JSON.parse(old.TOPICS_JSON||'{}'));}catch(e){throw new Error('Dữ liệu lưu cũ bị lỗi; giáo viên cần kiểm tra.');}}
  // Không làm giảm thống kê khi gửi từ một máy có bản sao cũ.
  const merged={};let changes=[];
  FOR_TOPICS.forEach(id=>{merged[id]={};FOR_METRICS.forEach(k=>merged[id][k]=Math.max(before[id][k],incoming[id][k]));let a=merged[id],b=before[id];if(a.checks>b.checks||a.retries>b.retries||a.wrong>b.wrong||a.firstRight>b.firstRight)changes.push({id,checks:a.checks-b.checks,wrong:a.wrong-b.wrong,firstRight:a.firstRight-b.firstRight,retries:a.retries-b.retries});});
  // Số liệu báo cáo từ trình duyệt chỉ mang tính quan sát, chưa phải điểm kiểm tra đáng tin cậy.
  const total=forTotals_(merged),now=new Date().toISOString(),last=Math.max(Number(old&&old.LAST_SECTION)||0,lastSection);
  const prevCompletion=forCleanCompletion_(old&&old.COMPLETION_JSON);const joined=Object.assign({},prevCompletion,completion);
  const done=Object.keys(joined).length;
  const rec={STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,ASSIGNMENT_ID:FOR_ASSIGNMENT_ID,STATUS:done>=12?'COMPLETED':'IN_PROGRESS',LAST_SECTION:last,COMPLETED_SECTIONS:done,FIRST_TRY_CORRECT:total.firstRight,TOTAL_CHECKS:total.checks,RETRY_COUNT:total.retries,WRONG_COUNT:total.wrong,TOPICS_JSON:JSON.stringify(merged),LAST_OPERATION_ID:op,UPDATED_AT:now,COMPLETION_JSON:JSON.stringify(joined),CURRENT_SECTION:currentSection};
  const target=prev.sh;const values=objectToRow_(FOR_LEARNING_HEADERS,rec);if(prev.row)target.getRange(prev.row,1,1,values.length).setValues([values]);else target.appendRow(values);
  const log=ensureSheet_(getSpreadsheet_(),FOR_EVENTS_SHEET,FOR_EVENTS_HEADERS);
  changes.forEach(c=>log.appendRow(objectToRow_(FOR_EVENTS_HEADERS,{EVENT_ID:Utilities.getUuid(),OPERATION_ID:op,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,TOPIC_ID:c.id,ACTION:'SYNC_DELTA',DELTA_CHECKS:c.checks,DELTA_WRONG:c.wrong,DELTA_FIRST_RIGHT:c.firstRight,DELTA_RETRIES:c.retries,CREATED_AT:now})));
  return {ok:true,operationId:op,updatedAt:now};
 }finally{lock.releaseLock();}
}
function forTeacherDashboard(password){checkTeacherPassword_(password);forEnsureSheets_();const sh=ensureSheet_(getSpreadsheet_(),FOR_LEARNING_SHEET,FOR_LEARNING_HEADERS);const rows=readObjects_(sh,FOR_LEARNING_HEADERS);const students=readObjects_(ensureSheet_(getSpreadsheet_(),CONFIG.STUDENTS_SHEET,STUDENT_HEADERS),STUDENT_HEADERS);const enrolled=[['9A14','Phạm Quang Thanh'],['9A3','Tô Bửu Trường'],['9A11','Nguyễn Văn Tiền']];const selected=students.filter(s=>enrolled.some(e=>String(s.CLASS).toUpperCase()===e[0]&&String(s.NAME).trim()===e[1]));const byId={};rows.forEach(r=>byId[String(r.STUDENT_ID)]=r);const displayRows=selected.map(s=>byId[String(s.STUDENT_ID)]||{STUDENT_ID:s.STUDENT_ID,CLASS:s.CLASS,STT:s.STT,NAME:s.NAME,STATUS:'NOT_STARTED',LAST_SECTION:0,COMPLETED_SECTIONS:0,FIRST_TRY_CORRECT:0,TOTAL_CHECKS:0,RETRY_COUNT:0,WRONG_COUNT:0,TOPICS_JSON:'{}',UPDATED_AT:''});return{ok:true,assignmentId:FOR_ASSIGNMENT_ID,updatedAt:new Date().toISOString(),items:displayRows.map(r=>({studentId:r.STUDENT_ID,className:r.CLASS,stt:String(r.STT),name:r.NAME,status:r.STATUS,lastSection:Number(r.LAST_SECTION)||0,completedSections:Object.keys(forCleanCompletion_(r.COMPLETION_JSON)).length,firstRight:Number(r.FIRST_TRY_CORRECT)||0,checks:Number(r.TOTAL_CHECKS)||0,retries:Number(r.RETRY_COUNT)||0,wrong:Number(r.WRONG_COUNT)||0,topics:r.TOPICS_JSON||'{}',updatedAt:r.UPDATED_AT||''}))};}
function forSetup(){forEnsureSheets_();return {ok:true,sheets:[FOR_LEARNING_SHEET,FOR_EVENTS_SHEET]};}


