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

