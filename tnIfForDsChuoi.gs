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
  cppExamSweep_();
  const sh=getSpreadsheet_().getSheetByName(CPP_THEORY_SHEET);
  if(!sh||sh.getLastRow()<2)return {ok:true,rows:[],exam:cppExamSettings_()};
  const rows=sh.getRange(2,1,sh.getLastRow()-1,CPP_THEORY_HEADERS.length).getValues().map(r=>({
    id:String(r[0]),savedAt:r[1] instanceof Date?r[1].toISOString():String(r[1]),studentId:String(r[2]),className:String(r[3]),stt:String(r[4]),name:String(r[5]),mode:String(r[6]),topic:String(r[7]),total:Number(r[8]),correct:Number(r[9]),score:Number(r[10]),durationSec:Number(r[11]),bankHash:String(r[12]),wrong:JSON.parse(String(r[14]||'[]'))
  }));
  return {ok:true,rows:rows,exam:cppExamSettings_()};
}

// V2 — official exam: private bank, server-issued snapshot, server clock.
// The original practice bank and legacy results remain unchanged.
const CPP_EXAM_BANK='Theory_CPP9_ExamBank';
const CPP_EXAM_ATTEMPTS='Theory_CPP9_ExamAttempts';
const CPP_EXAM_CONFIG='CPP_EXAM_CONFIG_V2';
const CPP_EXAM_DRIVE_META='CPP_EXAM_DRIVE_V21';
const CPP_EXAM_HEADERS=['REQUEST_ID','STUDENT_ID','SESSION_ID','START_MS','DEADLINE_MS','SNAPSHOT_JSON','ANSWERS_JSON','REVISION','STATUS','CLASS','STT','NAME','BANK_VERSION'];
function cppExamLock_(fn){const lock=LockService.getScriptLock();lock.waitLock(15000);try{return fn();}finally{lock.releaseLock();}}
function cppExamSettings_(){
  const raw=PropertiesService.getScriptProperties().getProperty(CPP_EXAM_CONFIG);
  const c=raw?JSON.parse(raw):{open:false,sessionId:'',limit:1};
  const sh=getSpreadsheet_().getSheetByName(CPP_EXAM_BANK);
  return {open:!!c.open,sessionId:c.sessionId||'',limit:c.limit||1,bankCount:sh?Math.max(0,sh.getLastRow()-1):0,drive:cppExamDriveMeta_()};
}
function cppExamBankValidate_(rows){
  if(!Array.isArray(rows)||rows.length<25||rows.length>300)throw Error('Ngân hàng riêng cần từ 25 đến 300 câu.');
  const ids=new Set(),counts={};
  const out=rows.map(q=>{
    if(!q||typeof q.id!=='string'||!/^KT_[a-zA-Z0-9_-]{1,60}$/.test(q.id)||ids.has(q.id)||!CPP_THEORY_MATRIX[q.topic]||['NB','TH','VD'].indexOf(q.level)<0||typeof q.text!=='string'||!q.text.trim()||q.text.length>1800||!Array.isArray(q.options)||q.options.length!==4||q.options.some(o=>typeof o!=='string'||!o.trim()||o.length>500)||new Set(q.options).size!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3)throw Error('Câu không hợp lệ: '+(q&&q.id||'?'));
    ids.add(q.id);const k=q.topic+'|'+q.level;counts[k]=(counts[k]||0)+1;
    return {id:q.id,topic:q.topic,level:q.level,text:q.text,options:q.options.slice(),answer:q.answer};
  });
  Object.keys(CPP_THEORY_MATRIX).forEach(t=>['NB','TH','VD'].forEach((l,i)=>{if((counts[t+'|'+l]||0)<CPP_THEORY_MATRIX[t][i])throw Error('Thiếu câu '+t+' / '+l);}));
  return out;
}
// V2.1: teacher-only Drive source, validated Sheets snapshot, versioned private cache.
function cppExamDriveMeta_(){
  const raw=PropertiesService.getScriptProperties().getProperty(CPP_EXAM_DRIVE_META);
  return raw?JSON.parse(raw):{fileId:'',name:'',version:'',syncedAt:'',modifiedAt:'',warning:''};
}
function cppExamSetDriveMeta_(meta){
  PropertiesService.getScriptProperties().setProperty(CPP_EXAM_DRIVE_META,JSON.stringify(meta));
}
function cppExamDriveId_(input){
  let v=String(input||'').trim();
  const m=v.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)(?:\/|\?|$)/i)||v.match(/^https:\/\/drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)(?:&|$)/i);
  if(m)v=m[1];
  if(!/^[A-Za-z0-9_-]{10,150}$/.test(v))throw Error('Nhập File ID hoặc đường dẫn file Google Drive hợp lệ.');
  return v;
}
function cppExamVersion_(rows){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(rows),Utilities.Charset.UTF_8)
    .map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}
function cppExamReadDrive_(id){
  const file=DriveApp.getFileById(id);
  if(file.getSharingAccess()!==DriveApp.Access.PRIVATE){const e=Error('Ngân hàng đang bật chia sẻ rộng. Chuyển quyền truy cập chung về Bị hạn chế.');e.unsafeSharing=true;throw e;}
  if(file.getSize()>1000000)throw Error('File JSON quá lớn (tối đa 1 MB).');
  const name=file.getName();
  if(!/\.json$/i.test(name))throw Error('Chọn đúng file ngân hàng .json.');
  let raw=file.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/,'');
  let parsed;
  try{parsed=JSON.parse(raw);}catch(e){throw Error('Nội dung file JSON không hợp lệ.');}
  const clean=cppExamBankValidate_(parsed);
  return {rows:clean,name:name,version:cppExamVersion_(clean),modifiedAt:file.getLastUpdated().toISOString()};
}
function cppExamReadSnapshot_(){
  const sh=getSpreadsheet_().getSheetByName(CPP_EXAM_BANK);
  if(!sh||sh.getLastRow()<2)throw Error('Chưa có bản ngân hàng hợp lệ trên Sheets.');
  return cppExamBankValidate_(sh.getRange(2,1,sh.getLastRow()-1,1).getValues().map(r=>JSON.parse(String(r[0]))));
}
function cppExamWriteSnapshot_(rows){
  const sh=ensureSheet_(getSpreadsheet_(),CPP_EXAM_BANK,['QUESTION_JSON']);
  const n=Math.max(rows.length,sh.getLastRow()-1);
  if(sh.getMaxRows()<n+1)sh.insertRowsAfter(sh.getMaxRows(),n+1-sh.getMaxRows());
  const values=Array.from({length:n},(_,i)=>[i<rows.length?JSON.stringify(rows[i]):'']);
  sh.getRange(2,1,n,1).setValues(values);
  SpreadsheetApp.flush();
  if(cppExamVersion_(cppExamReadSnapshot_())!==cppExamVersion_(rows))throw Error('Bản lưu Sheets chưa khớp. Chưa thể mở đề.');
}
function cppExamCachePut_(version,rows){
  try{CacheService.getScriptCache().put('CPP_PRIVATE_BANK_'+version,JSON.stringify(rows),600);}catch(e){}
}
function cppExamSyncDrive_(id){
  const fresh=cppExamReadDrive_(id),previous=cppExamDriveMeta_();
  let unchanged=false;
  if(previous.version===fresh.version){try{unchanged=cppExamVersion_(cppExamReadSnapshot_())===fresh.version;}catch(e){}}
  if(!unchanged)cppExamWriteSnapshot_(fresh.rows);
  const meta={fileId:id,name:fresh.name,version:fresh.version,syncedAt:new Date().toISOString(),modifiedAt:fresh.modifiedAt,warning:''};
  cppExamSetDriveMeta_(meta);cppExamCachePut_(meta.version,fresh.rows);return meta;
}
function cppExamTeacherDrive(password,action,input){
  checkTeacherPassword_(password);
  return cppExamLock_(()=>{
    if(cppExamSettings_().open)throw Error('Đóng nhận đề trước khi đổi hoặc đồng bộ ngân hàng.');
    const current=cppExamDriveMeta_();
    if(action==='configure')cppExamSyncDrive_(cppExamDriveId_(input));
    else if(action==='sync'){
      if(!current.fileId)throw Error('Chưa thiết lập nguồn Google Drive.');
      cppExamSyncDrive_(current.fileId);
    }else throw Error('Thao tác không hợp lệ.');
    return cppExamSettings_();
  });
}
function cppExamRuntimeBank_(){
  const meta=cppExamDriveMeta_(),key=meta.version?'CPP_PRIVATE_BANK_'+meta.version:'';
  let rows;
  if(key){try{const raw=CacheService.getScriptCache().get(key);if(raw){const candidate=cppExamBankValidate_(JSON.parse(raw));if(cppExamVersion_(candidate)===meta.version)rows=candidate;}}catch(e){}}
  if(!rows){rows=cppExamReadSnapshot_();const version=cppExamVersion_(rows);if(meta.version&&version!==meta.version)throw Error('Bản lưu ngân hàng chưa khớp. Báo giáo viên.');cppExamCachePut_(version,rows);}
  return {rows:rows,version:cppExamVersion_(rows)};
}
function cppExamTeacherImport(password,rows){
  checkTeacherPassword_(password);
  const clean=cppExamBankValidate_(rows);
  return cppExamLock_(()=>{
    if(cppExamSettings_().open)throw Error('Đóng nhận đề trước khi thay ngân hàng.');
    if(cppExamDriveMeta_().fileId)throw Error('Đã dùng nguồn Drive. Hãy đồng bộ từ Drive.');
    cppExamWriteSnapshot_(clean);
    const version=cppExamVersion_(clean);
    cppExamSetDriveMeta_({fileId:'',name:'JSON thủ công',version:version,syncedAt:new Date().toISOString(),modifiedAt:'',warning:''});
    cppExamCachePut_(version,clean);return cppExamSettings_();
  });
}
function cppExamTeacherControl(password,action,limit){
  checkTeacherPassword_(password);
  return cppExamLock_(()=>{
    const c=cppExamSettings_();
    if(action==='close')c.open=false;
    else if(action==='open'||action==='new'){
      if(c.open)throw Error('Đóng đợt hiện tại trước khi mở hoặc tạo đợt mới.');
      const n=Number(limit);
      if(!Number.isInteger(n)||n<1||n>3)throw Error('Chọn 1–3 lượt.');
      const meta=cppExamDriveMeta_();
      if(meta.fileId){
        try{cppExamSyncDrive_(meta.fileId);}
        catch(e){
          // Known broad sharing is never eligible for fallback.
          if(e.unsafeSharing)throw e;
          let cached;
          try{cached=cppExamReadSnapshot_();}catch(err){throw Error('Không đọc được Drive và không có bản dự phòng hợp lệ. '+e.message);}
          if(!meta.version||cppExamVersion_(cached)!==meta.version)throw Error('Không đọc được Drive và bản dự phòng chưa khớp. Không mở đề.');
          meta.warning='Không đồng bộ được Drive. Đang dùng bản hợp lệ đã lưu ngày '+(meta.syncedAt||'')+'. '+e.message;
          cppExamSetDriveMeta_(meta);cppExamCachePut_(meta.version,cached);
        }
      }else{
        const legacy=cppExamReadSnapshot_(),version=cppExamVersion_(legacy);
        if(meta.version&&meta.version!==version)throw Error('Bản lưu ngân hàng chưa khớp. Hãy nạp lại.');
        if(!meta.version)cppExamSetDriveMeta_({fileId:'',name:'JSON thủ công',version:version,syncedAt:new Date().toISOString(),modifiedAt:'',warning:''});
        cppExamCachePut_(version,legacy);
      }
      if(action==='new'||!c.sessionId){c.sessionId=Utilities.getUuid();c.limit=n;}
      c.open=true;
    }else throw Error('Thao tác không hợp lệ.');
    PropertiesService.getScriptProperties().setProperty(CPP_EXAM_CONFIG,JSON.stringify({open:c.open,sessionId:c.sessionId,limit:c.limit}));
    return cppExamSettings_();
  });
}
function cppExamShuffle_(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function cppExamSheet_(){return ensureSheet_(getSpreadsheet_(),CPP_EXAM_ATTEMPTS,CPP_EXAM_HEADERS);}
function cppExamRows_(sh){return sh.getLastRow()<2?[]:sh.getRange(2,1,sh.getLastRow()-1,CPP_EXAM_HEADERS.length).getValues().map((r,i)=>({r:r,row:i+2}));}
function cppExamPublic_(r){
  const items=JSON.parse(r[5]),selected=JSON.parse(r[6]);
  return {ok:true,requestId:String(r[0]),startAt:Number(r[3]),deadline:Number(r[4]),serverNow:Date.now(),revision:Number(r[7]),items:items.map((q,i)=>({q:{id:q.id,topic:q.topic,level:q.level,text:q.text,options:q.options},order:q.order,selected:selected[i]}))};
}
function cppExamFindAttempt_(sh,id,student){
  const found=cppExamRows_(sh).find(x=>String(x.r[0])===id);
  if(!found||String(found.r[1])!==String(student))throw Error('Không tìm thấy lượt kiểm tra.');
  return found;
}
function cppExamFinalize_(sh,x){
  const r=x.r,id=String(r[0]),ss=getSpreadsheet_(),results=ensureSheet_(ss,CPP_THEORY_SHEET,CPP_THEORY_HEADERS);
  let rec=cppTheoryFind_(results,id);
  if(!rec){
    const items=JSON.parse(r[5]),selected=JSON.parse(r[6]);let correct=0;const wrong=[],details=[];
    items.forEach((q,i)=>{const v=selected[i];details.push({id:q.id,selected:v});if(v===q.answer)correct++;else wrong.push({id:q.id,selected:v,answer:q.answer});});
    const point=Math.round(correct/items.length*100)/10,ended=Math.min(Date.now(),Number(r[4]));
    results.appendRow([id,new Date(),cppTheorySafeCell_(r[1]),cppTheorySafeCell_(r[9]),cppTheorySafeCell_(r[10]),cppTheorySafeCell_(r[11]),'official',String(r[2]),items.length,correct,point,Math.max(0,Math.round((ended-Number(r[3]))/1000)),String(r[12]||'PRIVATE_V2'),JSON.stringify(details),JSON.stringify(wrong)]);
    SpreadsheetApp.flush();rec={requestId:id,total:items.length,correct:correct,score:point};
  }
  if(r[8]!=='DONE'){sh.getRange(x.row,9).setValue('DONE');SpreadsheetApp.flush();}
  return {ok:true,found:true,finished:true,requestId:id,total:rec.total,correct:rec.correct,score:rec.score,done:JSON.parse(r[6]).filter(v=>v!==null).length};
}
function cppExamSweep_(){
  const sh=getSpreadsheet_().getSheetByName(CPP_EXAM_ATTEMPTS);if(!sh)return;
  cppExamLock_(()=>{cppExamRows_(sh).filter(x=>x.r[8]==='ACTIVE'&&Date.now()>=Number(x.r[4])).slice(0,50).forEach(x=>cppExamFinalize_(sh,x));});
}
function cppExamStart_(p){
  cppTheoryCheckId_(p);const s=authenticateStudentById_(p.studentId,p.pinHash),sid=String(s.STUDENT_ID);
  return cppExamLock_(()=>{
    const sh=cppExamSheet_(),c=cppExamSettings_(),mine=cppExamRows_(sh).filter(x=>String(x.r[1])===sid);
    const active=mine.find(x=>x.r[8]==='ACTIVE');
    if(active){if(Date.now()>=Number(active.r[4]))return Object.assign(cppExamFinalize_(sh,active),{expired:true});return cppExamPublic_(active.r);}
    if(!c.open)throw Error('Giáo viên chưa mở nhận đề.');
    if(mine.filter(x=>String(x.r[2])===c.sessionId).length>=c.limit)throw Error('Em đã sử dụng hết lượt kiểm tra của đợt này.');
    const source=cppExamRuntimeBank_(),bank=source.rows;
    let items=[];Object.keys(CPP_THEORY_MATRIX).forEach(t=>['NB','TH','VD'].forEach((l,i)=>{items=items.concat(cppExamShuffle_(bank.filter(q=>q.topic===t&&q.level===l)).slice(0,CPP_THEORY_MATRIX[t][i]));}));
    items=cppExamShuffle_(items).map(q=>Object.assign({},q,{order:cppExamShuffle_([0,1,2,3])}));
    const id='cpp_'+Utilities.getUuid().replace(/-/g,''),now=Date.now(),snapshot=JSON.stringify(items);
    if(snapshot.length>48000)throw Error('Đề quá dài, cần rút gọn ngân hàng.');
    const row=[id,sid,c.sessionId,now,now+1800000,snapshot,JSON.stringify(items.map(()=>null)),0,'ACTIVE',String(s.CLASS),String(s.STT),String(s.NAME),source.version];
    sh.appendRow(row);SpreadsheetApp.flush();return cppExamPublic_(row);
  });
}
function cppExamUpdate_(p,action){
  cppTheoryCheckId_(p);const s=authenticateStudentById_(p.studentId,p.pinHash),id=cppTheoryRequestId_(p);
  return cppExamLock_(()=>{
    const sh=cppExamSheet_(),x=cppExamFindAttempt_(sh,id,s.STUDENT_ID),r=x.r;
    if(r[8]==='DONE'||Date.now()>=Number(r[4]))return cppExamFinalize_(sh,x);
    if(action==='status')return cppExamPublic_(r);
    const selected=JSON.parse(String(p.selected||'null')),rev=Number(p.revision),n=JSON.parse(r[5]).length;
    if(!Array.isArray(selected)||selected.length!==n||selected.some(v=>v!==null&&(!Number.isInteger(v)||v<0||v>3))||!Number.isSafeInteger(rev)||rev<1)throw Error('Dữ liệu trả lời không hợp lệ.');
    const current=Number(r[7]), answers=JSON.stringify(selected);
    // A retry of the same answers is safe even when the previous reply was lost.
    if(answers!==String(r[6])){
      if(String(p.baseRevision)!==String(current)||rev<=current){
        return Object.assign(cppExamPublic_(r),{ok:false,conflict:true,error:'Đáp án trên máy chủ đã thay đổi. Hãy đối chiếu trước khi nộp.'});
      }
      r[6]=answers;
      r[7]=current+1;
      sh.getRange(x.row,7,1,2).setValues([[r[6],r[7]]]);
      SpreadsheetApp.flush();
    }
    if(action==='submit')return cppExamFinalize_(sh,x);
    return {ok:true,revision:Number(r[7]),serverNow:Date.now()};
  });
}
