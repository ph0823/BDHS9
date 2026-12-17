/**
 * Trắc nghiệm C++ 9 — bổ sung độc lập cho CodeChamBai.gs.
 * Không thay đổi các bảng Progress/Submissions/JudgeResults hiện tại.
 */
const CPP_THEORY_ID = 'CPP_THEORY_70';
const CPP_THEORY_SHEET = 'Theory_CPP9_Results';
const CPP_THEORY_BANK_URL = 'https://raw.githubusercontent.com/ph0823/BDHS9/main/tnIfForDsChuoi.json';
const CPP_THEORY_HEADERS = ['REQUEST_ID','SAVED_AT','STUDENT_ID','CLASS','STT','NAME','MODE','TOPIC','TOTAL','CORRECT','SCORE','DURATION_SEC','BANK_HASH','ANSWERS_JSON','WRONG_JSON'];
const CPP_THEORY_MATRIX = {BASIC:[1,2,0],IF:[1,1,1],LOOP:[1,3,1],NUMBER:[1,1,1],ARRAY:[1,2,2],STRING:[1,2,1],ALGORITHM:[0,1,1]};
const CPP_THEORY_MIX = {BASIC:2,IF:2,LOOP:4,NUMBER:3,ARRAY:4,STRING:3,ALGORITHM:2};

function cppTheorySetup() {
  const sh=ensureSheet_(getSpreadsheet_(),CPP_THEORY_SHEET,CPP_THEORY_HEADERS);
  sh.setFrozenRows(1);
  sh.getRange('A:A').setNumberFormat('@');
  sh.getRange('C:H').setNumberFormat('@');
  return {ok:true,sheet:CPP_THEORY_SHEET};
}
function cppTheoryCheckId_(p) {
  if(String(p.assignmentId||'')!==CPP_THEORY_ID)throw new Error('Sai mã chuyên đề trắc nghiệm.');
}
function cppTheoryRequestId_(p) {
  const id=String(p.requestId||'');
  if(!/^cpp_[a-z0-9_]{10,100}$/.test(id))throw new Error('Mã lần làm không hợp lệ.');
  return id;
}
function cppTheoryLogin_(p) {
  cppTheoryCheckId_(p);
  const name=String(p.name||'').trim(),pinHash=normalizePinHash_(p.pinHash);
  const s=findStudentByCredentials_(String(p.className||'').trim(),String(p.stt||'').trim(),pinHash,name);
  if(!s||normalizeKeyPart_(s.NAME)!==normalizeKeyPart_(name))throw new Error('Không tìm thấy hồ sơ hoặc key chưa đúng.');
  if(String(s.STATUS||'ACTIVE')==='LOCKED')throw new Error('Hồ sơ học sinh đang bị khóa.');
  return {ok:true,assignmentId:CPP_THEORY_ID,profile:{studentId:String(s.STUDENT_ID),className:String(s.CLASS),stt:String(s.STT),name:String(s.NAME)}};
}
function cppTheoryBankHash_(rows) {
  const str=JSON.stringify(rows.map(q=>[q.id,q.topic,q.level,q.options,q.answer]));
  let h=2166136261;
  for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0).toString(16);
}
function cppTheoryBank_() {
  const cache=CacheService.getScriptCache(),key='CPP_THEORY_BANK_2026';
  let raw=cache.get(key);
  if(!raw){
    const res=UrlFetchApp.fetch(CPP_THEORY_BANK_URL,{muteHttpExceptions:true});
    if(res.getResponseCode()!==200)throw new Error('Không tải được ngân hàng câu hỏi để đối chiếu.');
    const full=JSON.parse(res.getContentText('UTF-8'));
    if(!Array.isArray(full))throw new Error('Ngân hàng câu hỏi không hợp lệ.');
    raw=JSON.stringify(full.map(q=>({id:q.id,topic:q.topic,level:q.level,options:q.options,answer:q.answer})));
    try{cache.put(key,raw,120);}catch(e){}
  }
  const rows=JSON.parse(raw),map=Object.create(null);
  rows.forEach(q=>{
    if(typeof q.id!=='string'||map[q.id]||!CPP_THEORY_MATRIX[q.topic]||['NB','TH','VD'].indexOf(q.level)<0||!Array.isArray(q.options)||q.options.length!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3)throw new Error('Ngân hàng câu hỏi không hợp lệ.');
    map[q.id]=q;
  });
  return {rows:rows,map:map,hash:cppTheoryBankHash_(rows)};
}
function cppTheoryGrade_(p,bank) {
  if(String(p.bankHash)!==bank.hash)throw new Error('Ngân hàng đã thay đổi. Giáo viên cần đối chiếu bản lưu trên máy.');
  const mode=String(p.mode||''),topic=String(p.topic||''),items=p.items;
  if(['topic','mixed','challenge','exam'].indexOf(mode)<0||!Array.isArray(items)||!items.length||items.length>bank.rows.length)throw new Error('Dữ liệu đề không hợp lệ.');
  const seen=Object.create(null),counts=Object.create(null),wrong=[],details=[];
  let correct=0;
  items.forEach(it=>{
    const id=String(it.id||''),q=bank.map[id],selected=it.selected;
    if(!q||seen[id]||(selected!==null&&(!Number.isInteger(selected)||selected<0||selected>3)))throw new Error('Dữ liệu câu trả lời không hợp lệ.');
    seen[id]=true;
    if(!counts[q.topic])counts[q.topic]={NB:0,TH:0,VD:0,total:0};
    counts[q.topic][q.level]++;counts[q.topic].total++;
    if(selected===q.answer)correct++;
    else wrong.push({id:id,selected:selected,answer:q.answer});
    details.push({id:id,selected:selected});
  });
  if(mode==='exam'){
    if(items.length!==25)throw new Error('Đề thi thử phải gồm 25 câu.');
    Object.keys(CPP_THEORY_MATRIX).forEach(t=>{
      const c=counts[t]||{},m=CPP_THEORY_MATRIX[t];
      ['NB','TH','VD'].forEach((l,i)=>{if((c[l]||0)!==m[i])throw new Error('Đề thi thử không đúng ma trận.');});
    });
  }else if(mode==='mixed'){
    if(items.length!==20)throw new Error('Đề tổng hợp phải gồm 20 câu.');
    Object.keys(CPP_THEORY_MIX).forEach(t=>{if((counts[t]||{}).total!==CPP_THEORY_MIX[t])throw new Error('Đề tổng hợp không đúng phân bổ.');});
  }else if(mode==='challenge'){
    const expected=bank.rows.filter(q=>q.level==='VD');
    if(items.length!==expected.length||expected.some(q=>!seen[q.id]))throw new Error('Đề vận dụng không hợp lệ.');
  }else{
    const expected=bank.rows.filter(q=>q.topic===topic);
    if(!expected.length||items.length!==expected.length||expected.some(q=>!seen[q.id]))throw new Error('Đề chuyên đề không hợp lệ.');
  }
  return {mode:mode,topic:mode==='topic'?topic:'',total:items.length,correct:correct,score:Math.round(correct/items.length*100)/10,details:details,wrong:wrong};
}
function cppTheoryFind_(sh,id) {
  if(!sh||sh.getLastRow()<2)return null;
  const cell=sh.getRange(2,1,sh.getLastRow()-1,1).createTextFinder(id).matchEntireCell(true).findNext();
  if(!cell)return null;
  const r=sh.getRange(cell.getRow(),1,1,CPP_THEORY_HEADERS.length).getValues()[0];
  return {requestId:String(r[0]),studentId:String(r[2]),total:Number(r[8]),correct:Number(r[9]),score:Number(r[10])};
}
function cppTheoryAck_(p) {
  cppTheoryCheckId_(p);
  const s=authenticateStudentById_(p.studentId,p.pinHash),id=cppTheoryRequestId_(p);
  const rec=cppTheoryFind_(getSpreadsheet_().getSheetByName(CPP_THEORY_SHEET),id);
  if(!rec)return {ok:true,found:false};
  if(rec.studentId!==String(s.STUDENT_ID))throw new Error('Mã lần làm không thuộc hồ sơ này.');
  return {ok:true,found:true,requestId:rec.requestId,total:rec.total,correct:rec.correct,score:rec.score};
}
function cppTheorySafeCell_(s) {
  s=String(s==null?'':s);
  return /^[=+\-@]/.test(s)?"'"+s:s;
}
function cppTheorySubmit_(p) {
  cppTheoryCheckId_(p);
  const s=authenticateStudentById_(p.studentId,p.pinHash),id=cppTheoryRequestId_(p),ss=getSpreadsheet_();
  const old=cppTheoryFind_(ss.getSheetByName(CPP_THEORY_SHEET),id);
  if(old){if(old.studentId!==String(s.STUDENT_ID))throw new Error('Mã lần làm đã tồn tại.');return {ok:true,requestId:id,duplicate:true};}
  const bank=cppTheoryBank_(),r=cppTheoryGrade_(p,bank);
  const duration=Number(p.durationSec);
  if(!Number.isFinite(duration)||duration<0)throw new Error('Thời gian không hợp lệ.');
  const lock=LockService.getScriptLock();lock.waitLock(15000);
  try{
    const sh=ensureSheet_(ss,CPP_THEORY_SHEET,CPP_THEORY_HEADERS);
    const existing=cppTheoryFind_(sh,id);
    if(existing){if(existing.studentId!==String(s.STUDENT_ID))throw new Error('Mã lần làm đã tồn tại.');return {ok:true,requestId:id,duplicate:true};}
    const row=[id,new Date(),cppTheorySafeCell_(s.STUDENT_ID),cppTheorySafeCell_(s.CLASS),cppTheorySafeCell_(s.STT),cppTheorySafeCell_(s.NAME),r.mode,r.topic,r.total,r.correct,r.score,Math.min(604800,Math.round(duration)),bank.hash,JSON.stringify(r.details),JSON.stringify(r.wrong)];
    sh.getRange(sh.getLastRow()+1,1,1,CPP_THEORY_HEADERS.length).setValues([row]);
    SpreadsheetApp.flush();
    return {ok:true,requestId:id,total:r.total,correct:r.correct,score:r.score};
  }finally{lock.releaseLock();}
}
function cppTheoryTeacherDashboard(password) {
  checkTeacherPassword_(password);
  const sh=getSpreadsheet_().getSheetByName(CPP_THEORY_SHEET);
  if(!sh||sh.getLastRow()<2)return {ok:true,rows:[]};
  const rows=sh.getRange(2,1,sh.getLastRow()-1,CPP_THEORY_HEADERS.length).getValues().map(r=>({
    id:String(r[0]),savedAt:r[1] instanceof Date?r[1].toISOString():String(r[1]),studentId:String(r[2]),className:String(r[3]),stt:String(r[4]),name:String(r[5]),mode:String(r[6]),topic:String(r[7]),total:Number(r[8]),correct:Number(r[9]),score:Number(r[10]),durationSec:Number(r[11]),bankHash:String(r[12]),wrong:JSON.parse(String(r[14]||'[]'))
  }));
  return {ok:true,rows:rows};
}
