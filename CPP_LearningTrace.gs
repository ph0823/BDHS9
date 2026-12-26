/** V3.0 Modular C++ Learning System — FOR, WHILE Quest V2/V3.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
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


/* ==========================================================
   WHILE QUEST V2 — ADDITIVE MODULE. No changes to IF/FOR sheets.
   IMPORTANT: teacher authentication reuses checkTeacherPassword_.
   ========================================================== */
const WHILE_TRACE_ID='WHILE_TRACE_V2';
const WHILE_P_SHEET='Progress_WHILE_TRACE';
const WHILE_A_SHEET='Attempts_WHILE_TRACE';
const WHILE_P_HEADERS=['KEY','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','COMPLETED_ROUNDS_JSON','TOTAL_XP','CHECKS','WRONG_CELLS','VARIABLE_ERRORS_JSON','LEVEL','UPDATED_AT','LAST_OPERATION_ID'];
const WHILE_A_HEADERS=['OPERATION_ID','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','ROUND_ID','LEVEL','SEED','INPUT','ATTEMPT','COMPLETED','CORRECT_CELLS','TOTAL_CELLS','OUTPUT_CORRECT','VARIABLE_ERRORS_JSON','HINT_USED','REVEAL','XP','CREATED_AT','CATEGORY'];
function setupWhileQuestV2(){
 const ss=getSpreadsheet_(),p=ensureSheet_(ss,WHILE_P_SHEET,WHILE_P_HEADERS),a=ensureSheet_(ss,WHILE_A_SHEET,WHILE_A_HEADERS);
 p.setFrozenRows(1);a.setFrozenRows(1);p.getRange('A:B').setNumberFormat('@');a.getRange('A:B').setNumberFormat('@');
 p.setColumnWidth(7,400);p.setColumnWidth(11,400);a.setColumnWidth(16,340);return{ok:true,progress:p.getName(),attempts:a.getName()};
}
function whileText_(x,max){return String(x==null?'':x).slice(0,max||150);}
function whileJSON_(x,otherwise){try{const z=JSON.parse(String(x||''));return z===null?otherwise:z;}catch(e){return otherwise;}}
function whileApiCheck_(p){if(String(p.assignmentId||'')!==WHILE_TRACE_ID)throw new Error('Sai mã chuyên đề WHILE.');return authenticateStudentById_(p.studentId,p.pinHash);}
function whileStatus_(p){
 const s=whileApiCheck_(p);const sh=ensureSheet_(getSpreadsheet_(),WHILE_P_SHEET,WHILE_P_HEADERS);
 const rows=readObjects_(sh,WHILE_P_HEADERS).filter(r=>String(r.STUDENT_ID)===String(s.STUDENT_ID));
 return{ok:true,assignmentId:WHILE_TRACE_ID,items:rows.map(r=>({problemId:Number(r.PROBLEM_ID),completedRounds:whileJSON_(r.COMPLETED_ROUNDS_JSON,[]),totalXP:Number(r.TOTAL_XP)||0,checks:Number(r.CHECKS)||0,wrongCells:Number(r.WRONG_CELLS)||0,variableErrors:whileJSON_(r.VARIABLE_ERRORS_JSON,{}),level:Number(r.LEVEL)||1,updatedAt:String(r.UPDATED_AT||'')})),serverTime:new Date().toISOString()};
}
function whileAck_(p){const s=whileApiCheck_(p),op=whileText_(p.operationId,100);if(!/^w[a-z0-9]{8,40}$/.test(op))throw new Error('Mã thao tác không hợp lệ.');const sh=ensureSheet_(getSpreadsheet_(),WHILE_A_SHEET,WHILE_A_HEADERS);const row=findRowByKey_(sh,op);if(!row)return{ok:true,saved:false};const r=rowToObject_(WHILE_A_HEADERS,sh.getRange(row,1,1,WHILE_A_HEADERS.length).getValues()[0]);return{ok:true,saved:String(r.STUDENT_ID)===String(s.STUDENT_ID),operationId:op};}
function whileSync_(p){
 if(String(p.assignmentId||'')!==WHILE_TRACE_ID)throw new Error('Sai chuyên đề WHILE.');
 const s=whileApiCheck_(p),problem=Number(p.problemId),lv=Number(p.level),total=Number(p.totalCells),correct=Number(p.correctCells),attempts=Number(p.attempts),op=whileText_(p.operationId,100),rid=whileText_(p.roundId,120);
 if(!(problem>=1&&problem<=15&&Number.isInteger(problem)))throw new Error('Bài ngoài phạm vi 1–15.');
 if(!(lv>=1&&lv<=3&&Number.isInteger(lv)))throw new Error('Cấp độ không hợp lệ.');
 if(!(total>=0&&total<=250&&correct>=0&&correct<=total))throw new Error('Số ô truy vết không hợp lệ.');
 if(!(attempts>=1&&attempts<=9999))throw new Error('Số lượt thử không hợp lệ.');
 if(!/^w[a-z0-9]{8,40}$/.test(op)||!/^r[a-z0-9]{8,40}$/.test(rid))throw new Error('Mã phiên không hợp lệ.');
 const done=p.completed===true||p.completed==='true',outputCorrect=p.outputCorrect===true||p.outputCorrect==='true';
 if(done&&(correct!==total||!outputCorrect))throw new Error('Dữ liệu kết quả thiếu nhất quán.');
 const errs=p.variableErrors||{};if(typeof errs!=='object'||Array.isArray(errs))throw new Error('Danh sách biến lỗi không hợp lệ.');
 const clean={};Object.keys(errs).slice(0,16).forEach(k=>{const name=whileText_(k,64);const n=Number(errs[k]);if(n>=0&&n<=250&&Number.isInteger(n))clean[name]=n;});
 const ss=getSpreadsheet_(),a=ensureSheet_(ss,WHILE_A_SHEET,WHILE_A_HEADERS),ps=ensureSheet_(ss,WHILE_P_SHEET,WHILE_P_HEADERS);
 const lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
  if(findRowByKey_(a,op))return{ok:true,duplicate:true,operationId:op};
  const id=s.STUDENT_ID,pid=String(problem),key=id+'|'+WHILE_TRACE_ID+'|'+pid,existing=findRowByKey_(ps,key);let rec=existing?rowToObject_(WHILE_P_HEADERS,ps.getRange(existing,1,1,WHILE_P_HEADERS.length).getValues()[0]):{};
  let rounds=whileJSON_(rec.COMPLETED_ROUNDS_JSON,[]);if(!Array.isArray(rounds))rounds=[];
  const gain=done&&!(rounds.some(x=>x.roundId===rid))?Math.max(0,Math.min(100,Number(p.xp)||0)):0;
  if(gain>0)rounds.push({roundId:rid,xp:gain,level:lv});
  const merged=whileJSON_(rec.VARIABLE_ERRORS_JSON,{});Object.keys(clean).forEach(n=>{merged[n]=(Number(merged[n])||0)+clean[n];});
  const errorCount=Object.keys(clean).reduce((sum,k)=>sum+clean[k],0);
  const stamp=new Date().toISOString();
  a.appendRow(objectToRow_(WHILE_A_HEADERS,{OPERATION_ID:op,STUDENT_ID:id,CLASS:s.CLASS,STT:s.STT,NAME:s.NAME,PROBLEM_ID:problem,ROUND_ID:rid,LEVEL:lv,SEED:whileText_(p.seed,20),INPUT:whileText_(p.input,450),ATTEMPT:attempts,COMPLETED:done?'YES':'NO',CORRECT_CELLS:correct,TOTAL_CELLS:total,OUTPUT_CORRECT:outputCorrect?'YES':'NO',VARIABLE_ERRORS_JSON:JSON.stringify(clean),HINT_USED:p.hintUsed?'YES':'NO',REVEAL:Math.min(250,Number(p.reveal)||0),XP:gain,CREATED_AT:stamp,CATEGORY:whileText_(p.category,80)}));
  rec.KEY=key;rec.STUDENT_ID=id;rec.CLASS=s.CLASS;rec.STT=s.STT;rec.NAME=s.NAME;rec.PROBLEM_ID=problem;rec.COMPLETED_ROUNDS_JSON=JSON.stringify(rounds);rec.TOTAL_XP=(Number(rec.TOTAL_XP)||0)+gain;rec.CHECKS=(Number(rec.CHECKS)||0)+1;rec.WRONG_CELLS=(Number(rec.WRONG_CELLS)||0)+errorCount;rec.VARIABLE_ERRORS_JSON=JSON.stringify(merged);rec.LEVEL=Math.max(lv,Number(rec.LEVEL)||1);rec.UPDATED_AT=stamp;rec.LAST_OPERATION_ID=op;
  const values=objectToRow_(WHILE_P_HEADERS,rec);if(existing)ps.getRange(existing,1,1,values.length).setValues([values]);else ps.appendRow(values);
  return{ok:true,operationId:op,completedRounds:rounds.length,totalXP:rec.TOTAL_XP};
 }finally{lock.releaseLock();}
}
function whileTeacherDashboard(password){
 checkTeacherPassword_(password);
 const ss=getSpreadsheet_(),ps=ensureSheet_(ss,WHILE_P_SHEET,WHILE_P_HEADERS),as=ensureSheet_(ss,WHILE_A_SHEET,WHILE_A_HEADERS),students=readObjects_(ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS),STUDENT_HEADERS),progress=readObjects_(ps,WHILE_P_HEADERS),attempts=readObjects_(as,WHILE_A_HEADERS);
 const list=[['9A14','Phạm Quang Thanh'],['9A3','Tô Bửu Trường'],['9A11','Nguyễn Văn Tiền']];
 const selected=students.filter(s=>list.some(e=>String(s.CLASS)===e[0]&&String(s.NAME)===e[1]));
 const items=selected.map(s=>{const own=progress.filter(x=>String(x.STUDENT_ID)===String(s.STUDENT_ID));const ev=attempts.filter(x=>String(x.STUDENT_ID)===String(s.STUDENT_ID));const rounds=own.reduce((k,x)=>k+(whileJSON_(x.COMPLETED_ROUNDS_JSON,[]).length||0),0);const done=own.filter(x=>whileJSON_(x.COMPLETED_ROUNDS_JSON,[]).length>=2).length;return{studentId:s.STUDENT_ID,className:s.CLASS,stt:String(s.STT),name:s.NAME,completed:done,rounds:rounds,xp:own.reduce((k,x)=>k+(Number(x.TOTAL_XP)||0),0),checks:ev.length,wrongCells:own.reduce((k,x)=>k+(Number(x.WRONG_CELLS)||0),0),updatedAt:own.reduce((a,x)=>String(x.UPDATED_AT)>a?String(x.UPDATED_AT):a,''),problems:own.map(x=>({id:Number(x.PROBLEM_ID),rounds:whileJSON_(x.COMPLETED_ROUNDS_JSON,[]).length,checks:Number(x.CHECKS)||0,wrong:Number(x.WRONG_CELLS)||0,variables:whileJSON_(x.VARIABLE_ERRORS_JSON,{})}))};});
 const byTask={},byVariable={};attempts.forEach(r=>{let pid=Number(r.PROBLEM_ID),v=whileJSON_(r.VARIABLE_ERRORS_JSON,{});if(!byTask[pid])byTask[pid]={id:pid,attempts:0,completed:0,wrong:0,variables:{}};let x=byTask[pid];x.attempts++;if(r.COMPLETED==='YES')x.completed++;Object.keys(v).forEach(k=>{const n=Number(v[k])||0;x.wrong+=n;x.variables[k]=(x.variables[k]||0)+n;byVariable[pid+'|'+k]=(byVariable[pid+'|'+k]||0)+n;});});
 return{ok:true,updatedAt:new Date().toISOString(),items,byTask:Object.keys(byTask).map(k=>byTask[k]).sort((a,b)=>a.id-b.id),byVariable:Object.keys(byVariable).map(k=>({problemId:Number(k.split('|')[0]),variable:k.split('|').slice(1).join('|'),wrong:byVariable[k]})).sort((a,b)=>b.wrong-a.wrong),totalAttempts:attempts.length};
}

/* ==========================================================
   WHILE QUEST V3 — ADDITIVE MODULE. No changes to IF/FOR sheets.
   IMPORTANT: teacher authentication reuses checkTeacherPassword_.
   ========================================================== */
const WHILE_V3_TRACE_ID='WHILE_TRACE_V3';
const WHILE_V3_P_SHEET='Progress_WHILE_TRACE_V3';
const WHILE_V3_A_SHEET='Attempts_WHILE_TRACE_V3';
const WHILE_V3_P_HEADERS=['KEY','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','COMPLETED_ROUNDS_JSON','TOTAL_XP','CHECKS','WRONG_CELLS','VARIABLE_ERRORS_JSON','LEVEL','UPDATED_AT','LAST_OPERATION_ID'];
const WHILE_V3_A_HEADERS=['OPERATION_ID','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','ROUND_ID','LEVEL','SEED','INPUT','ATTEMPT','COMPLETED','CORRECT_CELLS','TOTAL_CELLS','OUTPUT_CORRECT','VARIABLE_ERRORS_JSON','HINT_USED','REVEAL','XP','CREATED_AT','CATEGORY'];
function setupWhileQuestV3(){
 const ss=getSpreadsheet_(),p=ensureSheet_(ss,WHILE_V3_P_SHEET,WHILE_V3_P_HEADERS),a=ensureSheet_(ss,WHILE_V3_A_SHEET,WHILE_V3_A_HEADERS);
 p.setFrozenRows(1);a.setFrozenRows(1);p.getRange('A:B').setNumberFormat('@');a.getRange('A:B').setNumberFormat('@');
 p.setColumnWidth(7,400);p.setColumnWidth(11,400);a.setColumnWidth(16,340);return{ok:true,progress:p.getName(),attempts:a.getName()};
}
function whileV3ApiCheck_(p){if(String(p.assignmentId||'')!==WHILE_V3_TRACE_ID)throw new Error('Sai mã chuyên đề WHILE.');return authenticateStudentById_(p.studentId,p.pinHash);}
function whileV3Status_(p){
 const s=whileV3ApiCheck_(p);const sh=ensureSheet_(getSpreadsheet_(),WHILE_V3_P_SHEET,WHILE_V3_P_HEADERS);
 const rows=readObjects_(sh,WHILE_V3_P_HEADERS).filter(r=>String(r.STUDENT_ID)===String(s.STUDENT_ID));
 return{ok:true,assignmentId:WHILE_V3_TRACE_ID,items:rows.map(r=>({problemId:Number(r.PROBLEM_ID),completedRounds:whileJSON_(r.COMPLETED_ROUNDS_JSON,[]),totalXP:Number(r.TOTAL_XP)||0,checks:Number(r.CHECKS)||0,wrongCells:Number(r.WRONG_CELLS)||0,variableErrors:whileJSON_(r.VARIABLE_ERRORS_JSON,{}),level:Number(r.LEVEL)||1,updatedAt:String(r.UPDATED_AT||'')})),serverTime:new Date().toISOString()};
}
function whileV3Ack_(p){const s=whileV3ApiCheck_(p),op=whileText_(p.operationId,100);if(!/^w[a-z0-9]{8,40}$/.test(op))throw new Error('Mã thao tác không hợp lệ.');const sh=ensureSheet_(getSpreadsheet_(),WHILE_V3_A_SHEET,WHILE_V3_A_HEADERS);const row=findRowByKey_(sh,op);if(!row)return{ok:true,saved:false};const r=rowToObject_(WHILE_V3_A_HEADERS,sh.getRange(row,1,1,WHILE_V3_A_HEADERS.length).getValues()[0]);return{ok:true,saved:String(r.STUDENT_ID)===String(s.STUDENT_ID),operationId:op};}
function whileV3Sync_(p){
 if(String(p.assignmentId||'')!==WHILE_V3_TRACE_ID||String(p.bankVersion||'')!=='WHILE_TRACE_V3')throw new Error('Ngân hàng WHILE V3 không khớp.');
 const s=whileV3ApiCheck_(p),problem=Number(p.problemId),lv=Number(p.level),total=Number(p.totalCells),correct=Number(p.correctCells),attempts=Number(p.attempts),op=whileText_(p.operationId,100),rid=whileText_(p.roundId,120);
 if(!(problem>=1&&problem<=15&&Number.isInteger(problem)))throw new Error('Bài ngoài phạm vi 1–15.');
 if(!(lv>=1&&lv<=3&&Number.isInteger(lv)))throw new Error('Cấp độ không hợp lệ.');
 if(!(total>=0&&total<=250&&correct>=0&&correct<=total))throw new Error('Số ô truy vết không hợp lệ.');
 if(!(attempts>=1&&attempts<=9999))throw new Error('Số lượt thử không hợp lệ.');
 if(!/^w[a-z0-9]{8,40}$/.test(op)||!/^r[a-z0-9]{8,40}$/.test(rid))throw new Error('Mã phiên không hợp lệ.');
 const done=p.completed===true||p.completed==='true',outputCorrect=p.outputCorrect===true||p.outputCorrect==='true';
 if(done&&(correct!==total||!outputCorrect))throw new Error('Dữ liệu kết quả thiếu nhất quán.');
 const errs=p.variableErrors||{};if(typeof errs!=='object'||Array.isArray(errs))throw new Error('Danh sách biến lỗi không hợp lệ.');
 const clean={};Object.keys(errs).slice(0,16).forEach(k=>{const name=whileText_(k,64);const n=Number(errs[k]);if(n>=0&&n<=250&&Number.isInteger(n))clean[name]=n;});
 const ss=getSpreadsheet_(),a=ensureSheet_(ss,WHILE_V3_A_SHEET,WHILE_V3_A_HEADERS),ps=ensureSheet_(ss,WHILE_V3_P_SHEET,WHILE_V3_P_HEADERS);
 const lock=LockService.getScriptLock();lock.waitLock(15000);
 try{
  if(findRowByKey_(a,op))return{ok:true,duplicate:true,operationId:op};
  const id=s.STUDENT_ID,pid=String(problem),key=id+'|'+WHILE_V3_TRACE_ID+'|'+pid,existing=findRowByKey_(ps,key);let rec=existing?rowToObject_(WHILE_V3_P_HEADERS,ps.getRange(existing,1,1,WHILE_V3_P_HEADERS.length).getValues()[0]):{};
  let rounds=whileJSON_(rec.COMPLETED_ROUNDS_JSON,[]);if(!Array.isArray(rounds))rounds=[];
  const inputSignature=whileText_(p.input,450);
  const gain=done&&!(rounds.some(x=>x.roundId===rid||String(x.input||'')===inputSignature))?Math.max(0,Math.min(100,Number(p.xp)||0)):0;
  if(gain>0)rounds.push({roundId:rid,xp:gain,level:lv,input:inputSignature});
  const merged=whileJSON_(rec.VARIABLE_ERRORS_JSON,{});Object.keys(clean).forEach(n=>{merged[n]=(Number(merged[n])||0)+clean[n];});
  const errorCount=Object.keys(clean).reduce((sum,k)=>sum+clean[k],0);
  const stamp=new Date().toISOString();
  a.appendRow(objectToRow_(WHILE_V3_A_HEADERS,{OPERATION_ID:op,STUDENT_ID:id,CLASS:s.CLASS,STT:s.STT,NAME:s.NAME,PROBLEM_ID:problem,ROUND_ID:rid,LEVEL:lv,SEED:whileText_(p.seed,20),INPUT:whileText_(p.input,450),ATTEMPT:attempts,COMPLETED:done?'YES':'NO',CORRECT_CELLS:correct,TOTAL_CELLS:total,OUTPUT_CORRECT:outputCorrect?'YES':'NO',VARIABLE_ERRORS_JSON:JSON.stringify(clean),HINT_USED:p.hintUsed?'YES':'NO',REVEAL:Math.min(250,Number(p.reveal)||0),XP:gain,CREATED_AT:stamp,CATEGORY:whileText_(p.category,80)}));
  rec.KEY=key;rec.STUDENT_ID=id;rec.CLASS=s.CLASS;rec.STT=s.STT;rec.NAME=s.NAME;rec.PROBLEM_ID=problem;rec.COMPLETED_ROUNDS_JSON=JSON.stringify(rounds);rec.TOTAL_XP=(Number(rec.TOTAL_XP)||0)+gain;rec.CHECKS=(Number(rec.CHECKS)||0)+1;rec.WRONG_CELLS=(Number(rec.WRONG_CELLS)||0)+errorCount;rec.VARIABLE_ERRORS_JSON=JSON.stringify(merged);rec.LEVEL=Math.max(lv,Number(rec.LEVEL)||1);rec.UPDATED_AT=stamp;rec.LAST_OPERATION_ID=op;
  const values=objectToRow_(WHILE_V3_P_HEADERS,rec);if(existing)ps.getRange(existing,1,1,values.length).setValues([values]);else ps.appendRow(values);
  return{ok:true,operationId:op,completedRounds:rounds.length,totalXP:rec.TOTAL_XP};
 }finally{lock.releaseLock();}
}
function whileV3TeacherDashboard(password){
 checkTeacherPassword_(password);
 const ss=getSpreadsheet_(),ps=ensureSheet_(ss,WHILE_V3_P_SHEET,WHILE_V3_P_HEADERS),as=ensureSheet_(ss,WHILE_V3_A_SHEET,WHILE_V3_A_HEADERS),students=readObjects_(ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS),STUDENT_HEADERS),progress=readObjects_(ps,WHILE_V3_P_HEADERS),attempts=readObjects_(as,WHILE_V3_A_HEADERS);
 const list=[['9A14','Phạm Quang Thanh'],['9A3','Tô Bửu Trường'],['9A11','Nguyễn Văn Tiền']];
 const selected=students.filter(s=>list.some(e=>String(s.CLASS)===e[0]&&String(s.NAME)===e[1]));
 const items=selected.map(s=>{const own=progress.filter(x=>String(x.STUDENT_ID)===String(s.STUDENT_ID));const ev=attempts.filter(x=>String(x.STUDENT_ID)===String(s.STUDENT_ID));const rounds=own.reduce((k,x)=>k+(whileJSON_(x.COMPLETED_ROUNDS_JSON,[]).length||0),0);const done=own.filter(x=>whileJSON_(x.COMPLETED_ROUNDS_JSON,[]).length>=2).length;return{studentId:s.STUDENT_ID,className:s.CLASS,stt:String(s.STT),name:s.NAME,completed:done,rounds:rounds,xp:own.reduce((k,x)=>k+(Number(x.TOTAL_XP)||0),0),checks:ev.length,wrongCells:own.reduce((k,x)=>k+(Number(x.WRONG_CELLS)||0),0),updatedAt:own.reduce((a,x)=>String(x.UPDATED_AT)>a?String(x.UPDATED_AT):a,''),problems:own.map(x=>({id:Number(x.PROBLEM_ID),rounds:whileJSON_(x.COMPLETED_ROUNDS_JSON,[]).length,checks:Number(x.CHECKS)||0,wrong:Number(x.WRONG_CELLS)||0,variables:whileJSON_(x.VARIABLE_ERRORS_JSON,{})}))};});
 const byTask={},byVariable={};attempts.forEach(r=>{let pid=Number(r.PROBLEM_ID),v=whileJSON_(r.VARIABLE_ERRORS_JSON,{});if(!byTask[pid])byTask[pid]={id:pid,attempts:0,completed:0,wrong:0,variables:{}};let x=byTask[pid];x.attempts++;if(r.COMPLETED==='YES')x.completed++;Object.keys(v).forEach(k=>{const n=Number(v[k])||0;x.wrong+=n;x.variables[k]=(x.variables[k]||0)+n;byVariable[pid+'|'+k]=(byVariable[pid+'|'+k]||0)+n;});});
 return{ok:true,updatedAt:new Date().toISOString(),items,byTask:Object.keys(byTask).map(k=>byTask[k]).sort((a,b)=>a.id-b.id),byVariable:Object.keys(byVariable).map(k=>({problemId:Number(k.split('|')[0]),variable:k.split('|').slice(1).join('|'),wrong:byVariable[k]})).sort((a,b)=>b.wrong-a.wrong),totalAttempts:attempts.length};
}


/** WHILE QUEST: đăng nhập cho cả V2/V3, chỉ đọc hồ sơ StudentsV2. */
function whileLogin_(p){
 const requested=String(p.assignmentId||'');
 if(requested!==WHILE_TRACE_ID&&requested!==WHILE_V3_TRACE_ID)throw new Error('Mã chuyên đề WHILE không hợp lệ.');
 const name=String(p.name||'').trim(),hash=normalizePinHash_(p.pinHash);
 const student=findStudentByCredentials_(p.className,p.stt,hash,name);
 if(!student||normalizeKeyPart_(student.NAME)!==normalizeKeyPart_(name))throw new Error('Không tìm thấy hồ sơ học sinh hoặc mã key chưa đúng.');
 if(String(student.STATUS||'ACTIVE')==='LOCKED')throw new Error('Hồ sơ học sinh đang bị khóa.');
 return {ok:true,assignmentId:requested,profile:{studentId:String(student.STUDENT_ID),className:String(student.CLASS),stt:String(student.STT),name:String(student.NAME)},version:CONFIG.VERSION};
}

