/** V3.0 Modular C++ Learning System — Judge0, test, kết quả và chấm chuỗi.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
const JUDGE_DIAGNOSTICS_P2 = {
  4:{
    1:'A_CONTAINS_B', 2:'B_CONTAINS_A',
    3:'DISJOINT_REVERSE', 4:'DISJOINT_FORWARD',
    5:'TOUCHING_FORWARD', 6:'TOUCHING_REVERSE',
    7:'OVERLAP_FORWARD', 8:'OVERLAP_REVERSE',
    9:'PRIORITY_A_CONTAINS_POINT', 10:'PRIORITY_B_CONTAINS_POINT'
  },
  5:{
    1:'OVERLAP_FORWARD', 2:'OVERLAP_REVERSE',
    3:'DISJOINT_REVERSE', 4:'DISJOINT_FORWARD',
    5:'NEGATIVE_OVERLAP', 6:'EQUAL_INTERVAL',
    7:'POINT_INSIDE', 8:'POINT_INSIDE_NEGATIVE',
    9:'NEGATIVE_OVERLAP_REVERSE', 10:'EXTREME_RANGE'
  }
};

function diagnosticHintsForStudent_(assignmentId,problemId,details){
  if(String(assignmentId)!=='IF_W4_P2') return [];
  problemId=Number(problemId);
  if(problemId!==4 && problemId!==5) return [];
  const failed=(details||[]).filter(x=>String(x.verdict||'')!=='ACCEPTED').map(x=>Number(x.test));
  if(!failed.length) return [];
  const tags=failed.map(i=>(JUDGE_DIAGNOSTICS_P2[problemId]||{})[i]||'').filter(Boolean);
  const out=[];
  if(problemId===4){
    if(tags.some(x=>/DISJOINT/.test(x))) out.push('Kiểm tra điều kiện rời nhau theo CẢ HAI hướng: A nằm trái B và B nằm trái A.');
    if(tags.some(x=>/TOUCHING/.test(x))) out.push('Kiểm tra tiếp xúc theo CẢ HAI hướng. Hai đoạn chỉ có đúng một điểm chung mới là TOUCHING.');
    if(tags.some(x=>/OVERLAP/.test(x))) out.push('Kiểm tra chồng lấn theo CẢ HAI hướng; không nên dùng một điều kiện OR quá rộng khiến nhiều trường hợp đều thành OVERLAP.');
    if(tags.some(x=>/CONTAINS|PRIORITY/.test(x))) out.push('Kiểm tra đúng thứ tự ưu tiên: EQUAL → chứa nhau → DISJOINT → TOUCHING → OVERLAP. Đoạn một điểm vẫn có thể bị đoạn kia chứa.');
  }else if(problemId===5){
    if(tags.some(x=>/DISJOINT/.test(x))) out.push('Kiểm tra trường hợp hai đoạn rời nhau theo CẢ HAI hướng.');
    if(tags.some(x=>/POINT/.test(x))) out.push('Nếu L = R thì giao là một điểm L R, KHÔNG phải EMPTY.');
    if(tags.some(x=>/OVERLAP|EQUAL/.test(x))) out.push('Cách an toàn: L = max(a,c), R = min(b,d); nếu L > R thì EMPTY, ngược lại in L R.');
    if(tags.some(x=>/EXTREME/.test(x))) out.push('Dữ liệu có thể tới ±10^18; dùng long long và tránh phép tính không cần thiết.');
  }
  return [...new Set(out)];
}

function diagnosticTagsForTeacher_(assignmentId,problemId,details){
  if(String(assignmentId)!=='IF_W4_P2') return [];
  problemId=Number(problemId);
  const map=JUDGE_DIAGNOSTICS_P2[problemId]||{};
  return (details||[]).filter(x=>String(x.verdict||'')!=='ACCEPTED')
    .map(x=>({test:Number(x.test),tag:map[Number(x.test)]||'OTHER'}));
}


// ===== Trang giáo viên: giữ API cũ để file if_tuan1_giaovien.html hiện tại tiếp tục chạy =====

function teacherRunCode(password, assignmentId, problemId, sourceCode, mode, customInput) {
  checkTeacherPassword_(password);
  if(!CONFIG.JUDGE0_ENABLED)throw Error('Online Judge chưa được bật.');
  const env=assignmentEnv_(assignmentId);
  problemId=parseInt(problemId,10);
  if(!(problemId>=1&&problemId<=assignmentProblemCount_(env)))throw new Error('Mã bài không hợp lệ.');
  const source=String(sourceCode||'');
  if(source.trim().length<20)throw new Error('Mã nguồn đang trống hoặc quá ngắn.');
  if(source.length>CONFIG.MAX_SOURCE_CHARS)throw new Error('Mã nguồn quá dài.');

  mode=String(mode||'sample').toLowerCase();
  let result;
  let label='';
  if(mode==='sample'){
    label='TEST MẪU';
    result=runJudge0CasesTeacher_(source,effectiveJudgeCases_(env,problemId,'SAMPLE'),'SAMPLE',env.id,problemId);
  }else if(mode==='hidden'){
    label='TEST ẨN';
    // Giáo viên được xem input/output của test ẩn để chẩn đoán chính xác.
    result=runJudge0CasesTeacher_(source,effectiveJudgeCases_(env,problemId,'HIDDEN'),'SAMPLE',env.id,problemId);
  }else if(mode==='custom'){
    label='DỮ LIỆU TỰ THỬ';
    const stdin=String(customInput==null?'':customInput);if(stdin.length>12000)throw new Error('Dữ liệu tự thử quá dài.');result=runJudge0CustomTeacher_(source,stdin);
  }else{
    throw new Error('Chế độ chạy thử không hợp lệ.');
  }

  result.details=compactJudgeDetails_(result.details||[]);
  result.ok=true;
  result.mode=mode;
  result.modeLabel=label;
  result.assignmentId=env.id;
  result.problemId=problemId;
  result.version=CONFIG.VERSION;
  if(mode==='hidden'){
    result.diagnosticTags=diagnosticTagsForTeacher_(env.id,problemId,result.details||[]);
  }else{
    result.diagnosticTags=[];
  }
  return result;
}


// ===== Online Judge (Judge0) =====
function runJudgeAction_(payload) {
  if(isPreviewStudent_(payload.studentId))return previewJudge_(payload);
  const env=assignmentEnv_(payload.assignmentId),student=authenticateStudentById_(payload.studentId,payload.pinHash),problemId=Number(payload.problemId);
  if(!Number.isInteger(problemId)||problemId<1||problemId>assignmentProblemCount_(env))throw new Error('Mã bài không hợp lệ.');
  const actionName=String(payload.action||'').toLowerCase(),mode=actionName==='judge_submit'?'SUBMIT':actionName==='judge_custom'?'CUSTOM':'SAMPLE';
  const operationId=limitText_(payload.operationId||'',180),source=String(payload.sourceCode||''),stdin=String(payload.customInput==null?'':payload.customInput);
  if(!operationId)throw new Error('Thiếu mã thao tác chấm.');

  const sourceHash=sha256Text_(source),requestHash=sha256Text_(JSON.stringify([problemId,mode,sourceHash,mode==='CUSTOM'?stdin:'']));
  const sameRequest=r=>{
    if(Number(r.PROBLEM_ID)!==problemId||String(r.MODE)!==mode||String(r.SOURCE_HASH)!==sourceHash||(r.REQUEST_HASH&&String(r.REQUEST_HASH)!==requestHash))throw new Error('Mã thao tác đã được dùng cho yêu cầu khác.');
    return judgePublicForStudent_(r,mode!=='SUBMIT',env.id);
  };
  const existing=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(existing)return sameRequest(existing);
  // A lease limits duplicate HTTP work; durable deduplication remains under the final Sheets lock.
  const leaseKey='cpp31_oj_'+sha256Text_(JSON.stringify([env.id,student.STUDENT_ID,operationId]));
  let invalid='';
  if(!CONFIG.JUDGE0_ENABLED)invalid='Online Judge chưa được bật.';
  else if(source.trim().length<20||source.length>CONFIG.MAX_SOURCE_CHARS)invalid='Mã nguồn quá ngắn hoặc quá dài.';
  else if(mode==='CUSTOM'&&stdin.length>12000)invalid='Dữ liệu tự thử quá dài.';
  if(invalid){judgeFailure_(leaseKey,invalid,false);throw Error(invalid);}
  const cache=CacheService.getScriptCache(),token=Utilities.getUuid(),claim=LockService.getScriptLock();claim.waitLock(15000);
  try{
    const done=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(done)return sameRequest(done);
    let active;try{active=cache.get(leaseKey);}catch(e){}
    if(active)return {ok:true,pending:true,operationId,assignmentId:env.id,version:CONFIG.VERSION};
    try{judgeRateLimit_(student.STUDENT_ID+'|'+env.id,mode);}
    catch(e){
      judgeFailure_(leaseKey,'Em thao tác quá nhanh. Hãy chờ ít nhất 12 giây rồi thử lại.',false);
      throw e;
    }
    try{cache.remove(leaseKey+'_failure');}catch(e){}
    try{cache.put(leaseKey,token,360);}catch(e){}
  }finally{claim.releaseLock();}
  let committing=false,recoveryKey='',result;
  // A failed Sheets commit can be retried without compiling the same operation again.

  try{
    const saveId='judge-save-'+sha256Text_(operationId),submitId='judge-submit-'+sha256Text_(operationId);
    const saved=studentActionCore_({baseServerSavedAt:payload.baseServerSavedAt,action:'save',assignmentId:env.id,studentId:student.STUDENT_ID,pinHash:payload.pinHash,problemId,sourceCode:source,clientId:payload.clientId||'',operationId:saveId});
    if(saved.conflict){
      judgeFailure_(leaseKey,saved.error,false);
      return saved;
    }
    const cases=effectiveJudgeCases_(env,problemId,mode);
    if(mode==='SUBMIT'){
      recoveryKey='oj_recover_'+sha256Text_(JSON.stringify([leaseKey,requestHash,env.bankSha256,cases,
        CONFIG.VERSION,judgeProviderFlags_(),CONFIG.JUDGE0_BASE_URL,CONFIG.JUDGE0_BACKUP_URL,CONFIG.JUDGE0_LANGUAGE_ID,
        CONFIG.JUDGE0_COMPILER_OPTIONS,CONFIG.JUDGE_TIME_LIMIT,CONFIG.JUDGE_MEMORY_LIMIT]));
      try{result=JSON.parse(cache.get(recoveryKey)||'null');}catch(e){}
    }
    if(!result)result=studentJudgeRun_(env,student.STUDENT_ID,source,problemId,mode,stdin,cases);
    const details=compactJudgeDetails_(result.details||[]);
    const lock=LockService.getScriptLock();lock.waitLock(15000);
    try{
      const done=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(done)return sameRequest(done);
      let attempt=0,progressStatus='DRAFT',submittedAt='';
      if(mode==='SUBMIT'){
        committing=true;
        const sub=studentActionLocked_({action:'submit',problemId,sourceCode:source,clientId:payload.clientId||'',operationId:submitId},env,student,saveId);
        attempt=Number(sub.attempt)||0;progressStatus=sub.status;submittedAt=sub.submittedAt||'';
      }
      const now=new Date().toISOString(),rec={JUDGE_ID:Utilities.getUuid(),OPERATION_ID:operationId,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,PROBLEM_ID:problemId,MODE:mode,ATTEMPT:attempt,VERDICT:result.verdict,PASSED:result.passed,TOTAL:result.total,DETAILS_JSON:JSON.stringify(details),COMPILE_OUTPUT:limitText_(result.compileOutput||'',12000),STDERR:limitText_(result.stderr||'',12000),CREATED_AT:now,SOURCE_HASH:sourceHash,BANK_SHA256:mode==='CUSTOM'?'':env.bankSha256,REQUEST_HASH:requestHash,JUDGE_SERVER:result.server||''};
      ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS).appendRow(objectToRow_(JUDGE_HEADERS,rec));SpreadsheetApp.flush();
      if(recoveryKey)try{cache.remove(recoveryKey);}catch(e){}
      return Object.assign(judgePublicForStudent_(rec,mode!=='SUBMIT',env.id),{status:progressStatus,submittedAt,updatedAt:now,assignmentId:env.id});
    }finally{lock.releaseLock();}
  }catch(e){
    if(committing&&result&&recoveryKey){
      try{
        const raw=JSON.stringify(result);
        if(raw.length<24000)cache.put(recoveryKey,raw,900);
      }catch(ignored){}
    }
    const message=committing?'Chưa xác nhận ghi điểm. Hãy kiểm tra và gửi lại cùng lượt chấm.':
      judgeErrorMessage_(e);
    judgeFailure_(leaseKey,message,committing);
    throw e;
  }finally{
    const clear=LockService.getScriptLock();let held=false;
    try{clear.waitLock(15000);held=true;if(cache.get(leaseKey)===token)cache.remove(leaseKey);}catch(e){}finally{if(held)clear.releaseLock();}
  }
}

// Compare full output first; truncate only persisted/displayed evidence.
function compactJudgeDetails_(details){
  let out=details.map(d=>{
    const o=Object.assign({},d);
    ['input','expected','actual'].forEach(k=>{if(typeof o[k]==='string'&&o[k].length>Math.max(100,Math.floor(30000/Math.max(1,details.length*3)))){o[k]=o[k].slice(0,Math.max(100,Math.floor(30000/Math.max(1,details.length*3))))+'… [rút gọn]';o.truncated=true;}});
    return o;
  });
  if(JSON.stringify(out).length>44000)out=out.map(d=>({test:d.test,verdict:d.verdict,status:limitText_(d.status,100),time:d.time,memory:d.memory,truncated:true}));
  if(JSON.stringify(out).length>44000)throw new Error('Bộ test quá nhiều để lưu chi tiết.');
  return out;
}

// Cache practice samples only. Graded submissions and custom runs always execute.
function studentJudgeRun_(env,studentId,source,problemId,mode,stdin,cases){
  if(mode==='CUSTOM')return runJudge0Custom_(source,stdin);
  const cache=CacheService.getScriptCache();
  const ttl=Number(CONFIG.JUDGE0_SAMPLE_CACHE_SECONDS);
  let key;
  if(mode==='SAMPLE'&&ttl>0){
    key='sample_v1_'+sha256Text_(JSON.stringify([CONFIG.VERSION,studentId,env.id,problemId,
      env.bankSha256,source,cases,judgeProviderFlags_(),CONFIG.JUDGE0_BASE_URL,CONFIG.JUDGE0_BACKUP_URL,
      CONFIG.JUDGE0_LANGUAGE_ID,CONFIG.JUDGE0_COMPILER_OPTIONS,CONFIG.JUDGE_TIME_LIMIT,CONFIG.JUDGE_MEMORY_LIMIT]));
    try{
      const hit=JSON.parse(cache.get(key)||'null');
      if(hit&&hit.verdict==='ACCEPTED'&&hit.total===cases.length&&hit.details.length===cases.length)return hit;
    }catch(e){}
  }
  const result=env.id==='WHILE_CODE_P1'?runWhileCodeCasesFast_(source,cases,mode,problemId):
    runJudge0Cases_(source,cases,mode,env.id,problemId);
  if(key&&result.verdict==='ACCEPTED'){
    try{
      const raw=JSON.stringify(result);
      if(raw.length<24000)cache.put(key,raw,Math.min(21600,ttl));
    }catch(e){}
  }
  return result;
}

function judgeErrorMessage_(e){
  return e.slow?'Chương trình chạy quá lâu hoặc máy chủ đang bận. Chưa chấm điểm. Hãy kiểm tra vòng lặp vô hạn rồi thử lại.':
    e.down?'Máy chủ biên dịch đang hỏng. Bài của em vẫn còn, chưa chấm điểm. Hãy thử lại sau ít phút.':
    e.busy?'Máy chủ chấm đang bận. Chưa chấm điểm. Hãy thử lại sau ít phút.':
    'Dịch vụ chấm gặp lỗi. Chưa chấm điểm. Hãy thử lại hoặc báo giáo viên.';
}

// ===== Phiên thử của giáo viên =====
// Chạy đúng đường chấm của học sinh (cùng test, giới hạn, máy chấm) nhưng không đọc, ghi Sheets.
// Lần đầu phải gửi mật khẩu giáo viên; sau đó mã phiên ngẫu nhiên có hiệu lực 6 giờ.
function isPreviewStudent_(id){return /^PREVIEW_/.test(String(id||''));}
function previewSessionKey_(token){return 'preview_ok_'+sha256Text_(token);}
function previewResultKey_(env,token,operationId){return 'preview_oj_'+sha256Text_(JSON.stringify([env.id,token,operationId]));}

function previewAuthorize_(token,password){
  const cache=CacheService.getScriptCache(),key=previewSessionKey_(token);
  if(cache.get(key))return '';
  if(!password)return 'Phiên thử cần mật khẩu giáo viên.';
  const fails=Number(cache.get('preview_fails'))||0;
  if(fails>=8)return 'Nhập sai mật khẩu quá nhiều lần. Hãy thử lại sau 10 phút.';
  try{checkTeacherPassword_(password);}
  catch(e){cache.put('preview_fails',String(fails+1),600);return errorText_(e);}
  cache.put(key,'1',21600);
  return '';
}

function previewJudge_(payload){
  const env=assignmentEnv_(payload.assignmentId),token=normalizePinHash_(payload.pinHash);
  const operationId=limitText_(payload.operationId||'',180);
  if(!operationId)throw Error('Thiếu mã thao tác chấm.');
  const key=previewResultKey_(env,token,operationId),cache=CacheService.getScriptCache();
  const denied=previewAuthorize_(token,String(payload.previewPassword||''));
  if(denied){judgeFailure_(key,denied,false,'PREVIEW_AUTH');throw Error(denied);}
  const done=cache.get(key);
  if(done)return JSON.parse(done);
  const problemId=Number(payload.problemId),action=String(payload.action||'').toLowerCase();
  const mode=action==='judge_submit'?'SUBMIT':action==='judge_custom'?'CUSTOM':'SAMPLE';
  const source=String(payload.sourceCode||''),stdin=String(payload.customInput==null?'':payload.customInput);
  let invalid='';
  if(!CONFIG.JUDGE0_ENABLED)invalid='Online Judge chưa được bật.';
  else if(!Number.isInteger(problemId)||problemId<1||problemId>assignmentProblemCount_(env))invalid='Mã bài không hợp lệ.';
  else if(source.trim().length<20||source.length>CONFIG.MAX_SOURCE_CHARS)invalid='Mã nguồn quá ngắn hoặc quá dài.';
  else if(mode==='CUSTOM'&&stdin.length>12000)invalid='Dữ liệu tự thử quá dài.';
  if(invalid){judgeFailure_(key,invalid,false);throw Error(invalid);}
  try{judgeRateLimit_('PREVIEW|'+token,mode);}
  catch(e){judgeFailure_(key,'Thao tác quá nhanh. Hãy chờ ít nhất 12 giây rồi thử lại.',false);throw e;}
  try{
    const result=studentJudgeRun_(env,'PREVIEW|'+token,source,problemId,mode,stdin,
      mode==='CUSTOM'?[]:effectiveJudgeCases_(env,problemId,mode));
    const now=new Date().toISOString();
    const out=Object.assign(judgePublicForStudent_({OPERATION_ID:operationId,PROBLEM_ID:problemId,MODE:mode,ATTEMPT:0,
      VERDICT:result.verdict,PASSED:result.passed,TOTAL:result.total,DETAILS_JSON:JSON.stringify(compactJudgeDetails_(result.details||[])),
      COMPILE_OUTPUT:limitText_(result.compileOutput||'',12000),STDERR:limitText_(result.stderr||'',12000),CREATED_AT:now,JUDGE_SERVER:result.server||''},
      mode!=='SUBMIT',env.id),{preview:true,status:mode==='SUBMIT'?'SUBMITTED':'DRAFT',submittedAt:mode==='SUBMIT'?now:'',updatedAt:now});
    cache.put(key,JSON.stringify(out),3600);
    return out;
  }catch(e){judgeFailure_(key,judgeErrorMessage_(e),false);throw e;}
}

function previewJudgeResult_(p){
  const env=assignmentEnv_(p.assignmentId),operationId=limitText_(p.operationId||'',180);
  const key=previewResultKey_(env,normalizePinHash_(p.pinHash),operationId),cache=CacheService.getScriptCache();
  const hit=cache.get(key)||cache.get(key+'_failure');
  return hit?JSON.parse(hit):{ok:true,pending:true,operationId,assignmentId:env.id,version:CONFIG.VERSION};
}

function judgeFailure_(key,message,keepOperation,errorCode){
  const failure={ok:false,pending:false,errorCode:errorCode||(keepOperation?'JUDGE_RETRY':'JUDGE_FAILED'),error:message};
  try{CacheService.getScriptCache().put(key+'_failure',JSON.stringify(failure),3600);}catch(e){}
}

function apiJudgeResult_(p){
  if(isPreviewStudent_(p.studentId))return previewJudgeResult_(p);
  const env=assignmentEnv_(p.assignmentId),student=authenticateStudentById_(p.studentId,p.pinHash);
  const operationId=limitText_(p.operationId||'',180);
  if(!operationId)throw Error('Thiếu mã thao tác chấm.');
  const rec=findJudgeByOperation_(student.STUDENT_ID,operationId,env);
  if(rec)return judgePublicForStudent_(rec,String(rec.MODE)!=='SUBMIT',env.id);
  const key='cpp31_oj_'+sha256Text_(JSON.stringify([env.id,student.STUDENT_ID,operationId]));
  try{
    const failure=CacheService.getScriptCache().get(key+'_failure');
    if(failure){
      const info=JSON.parse(failure);
      // A later retry may have failed before reaching an already appended submission.
      if(info.errorCode==='JUDGE_FAILED'&&Number.isInteger(Number(p.problemId))){
        const key=makeProgressKey_(student.STUDENT_ID,Number(p.problemId));
        const op=sha256Text_(JSON.stringify([env.id,key,'judge-submit-'+sha256Text_(operationId)]));
        const sh=getSpreadsheet_().getSheetByName(env.submissionSheet);
        if(sh&&findObjectsByColumn_(sh,SUBMISSION_HEADERS,'OPERATION_KEY',op).length)
          return {ok:false,errorCode:'JUDGE_RETRY',error:'Đã lưu lượt nộp. Hãy gửi lại cùng lượt để hoàn tất chấm.'};
      }
      return info;
    }
  }catch(e){}
  return {ok:true,pending:true,operationId,assignmentId:env.id,version:CONFIG.VERSION};
}

/**
 * Tự dò language_id C++ đang hoạt động trên đúng instance Judge0 đang cấu hình.
 * Ưu tiên GCC mới nhất, sau đó GCC cũ hơn, rồi Clang. Bỏ qua C++ Test và MPI.
 * Nếu CONFIG.JUDGE0_LANGUAGE_ID > 0 thì dùng ID đó nhưng vẫn kiểm tra nó tồn tại.
 */
function resolveJudge0CppLanguageId_(server){
  if(server===ONLINECOMPILER_URL)return ONLINECOMPILER_LANGUAGE_ID;
  server=server||CONFIG.JUDGE0_BASE_URL;
  const forced=server===CONFIG.JUDGE0_BASE_URL?Number(CONFIG.JUDGE0_LANGUAGE_ID)||0:0;
  const cache=CacheService.getScriptCache();
  const cacheKey='judge0_cpp_v3_'+sha256Text_(JSON.stringify([server,forced]));
  let cached;try{cached=cache.get(cacheKey);}catch(e){}
  if(cached && /^\d+$/.test(cached)) return Number(cached);

  const r=judgeRequest_('/languages/','get',undefined,server);
  if(r.code!==200) throw new Error('Không đọc được danh sách ngôn ngữ Judge0: HTTP '+r.code+' '+limitText_(r.text,500));
  const langs=JSON.parse(r.text||'[]');
  if(!Array.isArray(langs) || !langs.length) throw new Error('Judge0 trả danh sách ngôn ngữ rỗng.');


  if(forced>0){
    const found=langs.find(x=>Number(x.id)===forced);
    if(!found) throw new Error('JUDGE0_LANGUAGE_ID='+forced+' không tồn tại trên '+CONFIG.JUDGE0_BASE_URL+'. Hãy để 0 để tự dò.');
    try{cache.put(cacheKey,String(forced),21600);}catch(e){}
    return forced;
  }

  const cpp=langs.filter(x=>{
    const n=String(x.name||'');
    return /^C\+\+\s*\(/i.test(n) && !/Test|MPI/i.test(n);
  });
  if(!cpp.length) throw new Error('Instance Judge0 này không có trình biên dịch C++ thông thường.');

  function versionScore(name){
    const m=String(name||'').match(/(?:GCC|Clang)\s+([0-9]+)(?:\.([0-9]+))?/i);
    if(!m) return 0;
    return Number(m[1])*1000 + Number(m[2]||0);
  }
  cpp.sort((a,b)=>{
    const an=String(a.name||''), bn=String(b.name||'');
    const ag=/GCC/i.test(an)?2:(/Clang/i.test(an)?1:0);
    const bg=/GCC/i.test(bn)?2:(/Clang/i.test(bn)?1:0);
    if(bg!==ag) return bg-ag;
    return versionScore(bn)-versionScore(an);
  });
  const id=Number(cpp[0].id);
  Logger.log('Judge0 C++ tự dò: '+id+' - '+cpp[0].name);
  try{cache.put(cacheKey,String(id),21600);}catch(e){}
  return id;
}

function judgeRateLimit_(studentId,mode){
  const cache=CacheService.getScriptCache();
  const seconds=mode==='SUBMIT'?12:5;
  const raw=String(studentId||'')+'|'+String(mode||'');
  const key='oj_rl_'+sha256Text_(raw).slice(0,32);
  if(cache.get(key)) throw new Error('Em thao tác quá nhanh. Hãy chờ '+seconds+' giây rồi thử lại.');
  cache.put(key,'1',seconds);
}


/**
 * Chạy thử dành riêng cho giáo viên.
 * Không dùng cấu hình chờ ngắn của học sinh vì giáo viên có thể chạy 10 test ẩn cùng lúc.
 * Chia bộ test thành nhóm nhỏ để giảm khả năng Judge0 public queue bị nghẽn.
 */
function runJudge0CasesTeacher_(source,cases,mode,assignmentId,problemId){
  if(!cases||!cases.length)throw new Error('Bộ test trống.');
  return judgeChunks_(source,cases,mode,assignmentId,problemId,5,42,750);
}

function judgeChunks_(source,cases,mode,assignmentId,problemId,chunkSize,maxPolls,pollMs){
  if(!cases||!cases.length)throw Error('Bộ test trống.');
  const route={};
  let allDetails=[],passed=0,verdict='ACCEPTED',compileOutput='',stderr='';
  const servers=[];
  for(let start=0;start<cases.length;start+=chunkSize){
    const chunk=cases.slice(start,start+chunkSize);
    const part=runJudge0CasesWait_(source,chunk,mode,maxPolls,pollMs,assignmentId,problemId,route);
    (part.details||[]).forEach(d=>{d.test=Number(d.test||0)+start;allDetails.push(d);});
    passed+=Number(part.passed||0);
    servers.push(part.server);
    if(verdict==='ACCEPTED'&&part.verdict!=='ACCEPTED')verdict=part.verdict;
    if(!compileOutput&&part.compileOutput)compileOutput=part.compileOutput;
    if(!stderr&&part.stderr)stderr=part.stderr;

    // Nếu code không biên dịch thì mọi test sau cũng không thể chạy; dừng để tránh chờ vô ích.
    if(part.details.every(d=>d.verdict==='COMPILE_ERROR')){
      for(let i=start+chunk.length;i<cases.length;i++){
        const d={test:i+1,verdict:'COMPILE_ERROR',status:'Compilation Error',time:'',memory:'',skipped:true};
        if(mode==='SAMPLE')Object.assign(d,{input:String(cases[i][0]),expected:String(cases[i][1]),actual:''});
        allDetails.push(d);
      }
      break;
    }
  }
  return {verdict:verdict,passed:passed,total:cases.length,details:allDetails,compileOutput:compileOutput,stderr:stderr,server:judgeServerNames_(servers)};
}

// Only retry reads and explicit service refusals. A lost POST response may
// already represent a running batch. Never replay a transport exception.
function judgeRequest_(path,method,body,server){
  for(let retry=0;;retry++){
    const res=judge0Fetch_(path,method,body,server);
    // Lỗi cổng (502, 504, 52x): không gửi lại POST tới cùng máy chủ vì bài có thể đã được nhận.
    if(res.code===502||res.code===504||(res.code>=520&&res.code<=527)){
      if(method==='post'||retry>=2)throw judgeDownError_(res.code);
      Utilities.sleep(500*Math.pow(2,retry)+Math.floor(Math.random()*200));
      continue;
    }
    if(res.code!==429&&res.code!==503)return res;
    if(method==='post'&&/"token"\s*:/.test(res.text))throw Error('Judge0 trả trạng thái nhận bài không rõ ràng.');
    if(retry>=2)throw judgeBusyError_();
    Utilities.sleep(500*Math.pow(2,retry)+Math.floor(Math.random()*200));
  }
}

function judgeBusyError_(){
  const e=Error('Judge0 đang bận. Hãy thử lại sau ít phút.');
  e.busy=true;
  return e;
}

function judgeDownError_(code){
  const e=Error('Máy chủ biên dịch đang hỏng (HTTP '+code+'). Hãy thử lại sau ít phút.');
  e.down=true;
  return e;
}

// base64 giữ nguyên tiếng Việt và cả byte lạ mà chương trình in ra.
function judgeEncode_(s){
  s=String(s==null?'':s);
  return s?Utilities.base64Encode(s,Utilities.Charset.UTF_8):'';
}
function judgeDecode_(s){
  s=String(s==null?'':s).replace(/\s+/g,'');
  return s?Utilities.newBlob(Utilities.base64Decode(s)).getDataAsString('UTF-8'):'';
}

function judgeCreate_(inputs,source,options,single,server){
  const language=resolveJudge0CppLanguageId_(server);
  const jobs=inputs.map(input=>({
    source_code:judgeEncode_(source),language_id:language,stdin:judgeEncode_(input),
    cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,
    memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,
    // OnlineCompiler.io từ chối tùy chọn riêng; mặc định của họ là GNU C++17, -O2 -Wall.
    compiler_options:server===ONLINECOMPILER_URL?'':String(options||CONFIG.JUDGE0_COMPILER_OPTIONS||'')
  }));
  const path=single?'/submissions?base64_encoded=true&wait=false':'/submissions/batch?base64_encoded=true';
  const res=judgeRequest_(path,'post',single?jobs[0]:{submissions:jobs},server);
  if(res.code!==201){
    const e=Error((server===ONLINECOMPILER_URL?'OnlineCompiler.io':'Judge0')+' không nhận bài. HTTP '+res.code);
    e.http=res.code;
    throw e;
  }
  const data=JSON.parse(res.text);
  const rows=single?[data]:data;
  if(!Array.isArray(rows)||rows.length!==inputs.length)throw Error('Judge0 không trả đủ token.');
  const tokens=rows.map(x=>x&&x.token);
  if(tokens.some(t=>typeof t!=='string'||!t.trim())||new Set(tokens).size!==tokens.length)
    throw Error('Judge0 trả token thiếu hoặc trùng.');
  return tokens;
}

// Thứ tự: OnlineCompiler.io, OneCompiler (chỉ máy nào có khóa), cuối cùng là Judge0.
// Lượt cần tùy chọn biên dịch riêng luôn dùng Judge0 vì hai máy kia không nhận tùy chọn.
function judgeExecute_(source,inputs,single,options,maxPolls,pollMs,route){
  const pinned=(route&&route.server)||'';
  const providers=options?[]:[
    {url:ONLINECOMPILER_URL,ready:onlineCompilerReady_,run:()=>onlineCompilerExecute_(source,inputs,single,maxPolls,pollMs)},
    {url:ONECOMPILER_URL,ready:oneCompilerReady_,run:()=>oneCompilerExecute_(source,inputs)}
  ].filter(p=>(!pinned||pinned===p.url)&&p.ready());
  let slow=false,busy=false;
  for(const p of providers){
    try{
      const rows=p.run();
      if(route)route.server=p.url;
      return rows;
    }catch(e){
      Logger.log(p.url+' không chấm được, chuyển máy khác: '+errorText_(e));
      slow=slow||!!e.slow;busy=busy||!!e.busy;
      if(route)route.server='';
    }
  }
  try{return judge0Execute_(source,inputs,single,options,maxPolls,pollMs,route);}
  catch(e){
    // Mọi nơi đều không cho kết quả: ưu tiên lý do hữu ích nhất cho học sinh.
    if(slow)e.slow=true;
    if(busy){e.busy=true;e.down=false;}
    throw e;
  }
}

function judge0Execute_(source,inputs,single,options,maxPolls,pollMs,route){
  let server=(route&&route.server)||CONFIG.JUDGE0_BASE_URL,tokens;
  try{tokens=judgeCreate_(inputs,source,options,single,server);}
  catch(e){
    // Never transfer existing tokens or credentials between servers.
    if((route&&route.server)||!(e.busy||e.down)||!CONFIG.JUDGE0_BACKUP_URL||CONFIG.JUDGE0_BACKUP_URL===server)throw e;
    server=CONFIG.JUDGE0_BACKUP_URL;
    tokens=judgeCreate_(inputs,source,options,single,server);
  }
  if(route)route.server=server;
  const query='base64_encoded=true&fields=token,stdout,stderr,compile_output,status,time,memory';
  const path=single?'/submissions/'+encodeURIComponent(tokens[0])+'?'+query:
    '/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&'+query;
  const wanted=new Set(tokens);
  const deadline=Date.now()+Math.max(25000,maxPolls*pollMs+10000);
  for(let k=0;k<maxPolls&&Date.now()<deadline;k++){
    Utilities.sleep(pollMs);
    const res=judgeRequest_(path,'get',undefined,server);
    if(res.code!==200)throw Error('Không đọc được kết quả Judge0. HTTP '+res.code);
    const data=JSON.parse(res.text);
    const rows=single?[data]:data.submissions;
    if(!Array.isArray(rows))throw Error('Phản hồi Judge0 không hợp lệ.');
    const byToken=new Map();
    for(const row of rows){
      if(!row)continue;
      if(!wanted.has(row.token)||byToken.has(row.token))throw Error('Judge0 trả token lạ hoặc trùng.');
      const id=Number(row.status&&row.status.id);
      if(!Number.isInteger(id)||id<1||id===13||id>14)throw Error('Lỗi hệ thống Judge0. Chưa thể chấm bài.');
      if(id>2)byToken.set(row.token,row);
      else byToken.set(row.token,null);
    }
    const ordered=tokens.map(t=>byToken.get(t));
    if(ordered.every(Boolean))return ordered.map(r=>Object.assign({},r,{
      server:judgeServerName_(server),
      stdout:judgeDecode_(r.stdout),stderr:judgeDecode_(r.stderr),compile_output:judgeDecode_(r.compile_output),
      // OnlineCompiler.io cắt đầu ra ở 64 KB mà không báo trong phản hồi kiểu Judge0.
      truncated:server===ONLINECOMPILER_URL&&String(r.stdout||'').replace(/\s+/g,'').length*0.75>=ONLINECOMPILER_OUTPUT_LIMIT-8
    }));
  }
  throw judgeBusyError_();
}

// Tên máy đã biên dịch, lưu cùng kết quả. Một lượt có thể dùng hai máy nếu máy đầu hỏng giữa chừng.
function judgeServerName_(server){
  if(server===ONLINECOMPILER_URL)return 'OnlineCompiler.io';
  if(server===ONECOMPILER_URL)return 'OneCompiler';
  const host=String(server||'').replace(/^https?:\/\//,'').split(/[\/?#]/)[0].split('@').pop();
  return 'Judge0 ('+limitText_(host,80)+')';
}
function judgeServerNames_(list){
  return [...new Set(list.join(' + ').split(' + ').filter(Boolean))].join(' + ');
}

function judgeVerdict_(r){
  const id=Number(r.status.id);
  if(id===3)return 'ACCEPTED';
  if(id===4)return 'WRONG_ANSWER';
  if(id===5)return 'TIME_LIMIT';
  if(id===6)return 'COMPILE_ERROR';
  return 'RUNTIME_ERROR';
}

function runJudge0CustomTeacher_(source,stdin){
  return runJudge0Custom_(source,stdin,null,42,750);
}

function runJudge0Custom_(source,stdin,reviewCompilerOptions,maxPolls,pollMs){
  const input=String(stdin==null?'':stdin);
  const r=judgeExecute_(source,[input],true,reviewCompilerOptions,maxPolls||CONFIG.JUDGE_MAX_POLLS,pollMs||CONFIG.JUDGE_POLL_MS)[0];
  if(r.truncated)r.stdout+='\n[Kết quả quá dài, phần sau đã được lược bớt]';
  const verdict=judgeVerdict_(r);
  return {verdict,passed:verdict==='ACCEPTED'?1:0,total:1,
    compileOutput:String(r.compile_output||''),stderr:String(r.stderr||''),server:r.server||'',
    details:[{test:1,verdict,status:r.status.description||'',time:r.time||'',memory:r.memory||'',input,actual:String(r.stdout||'')}]};
}

function runJudge0Cases_(source,cases,mode,assignmentId,problemId){
  return judgeChunks_(source,cases,mode,assignmentId,problemId,8,CONFIG.JUDGE_MAX_POLLS,CONFIG.JUDGE_POLL_MS);
}

function runWhileCodeCasesFast_(source,cases,mode,problemId){
  return judgeChunks_(source,cases,mode,'WHILE_CODE_P1',problemId,8,45,650);
}

function runJudge0CasesWait_(source,cases,mode,maxPolls,pollMs,assignmentId,problemId,route){
  if(!cases||!cases.length)throw Error('Bộ test trống.');
  const results=judgeExecute_(source,cases.map(c=>c[0]),false,null,Number(maxPolls)||42,Number(pollMs)||750,route);
  judgeCompleteOutputs_(source,cases,results,Number(maxPolls)||42,Number(pollMs)||750,assignmentId);
  let passed=0,verdict='ACCEPTED',compileOutput='',stderr='';
  const details=results.map((r,i)=>{
    let one=judgeVerdict_(r);
    if(one==='ACCEPTED'&&!judgeOutputMatches_(r.stdout,cases[i][1],assignmentId,problemId))one='WRONG_ANSWER';
    if(one==='ACCEPTED')passed++;
    if(verdict==='ACCEPTED'&&one!=='ACCEPTED')verdict=one;
    if(!compileOutput&&r.compile_output)compileOutput=String(r.compile_output);
    if(!stderr&&r.stderr)stderr=String(r.stderr);
    const d={test:i+1,verdict:one,status:r.status.description||'',time:r.time||'',memory:r.memory||''};
    if(mode==='SAMPLE'){
      d.input=String(cases[i][0]);d.expected=String(cases[i][1]);d.actual=String(r.stdout||'');
    }
    return d;
  });
  return {verdict,passed,total:cases.length,details,compileOutput,stderr,server:judgeServerNames_(results.map(r=>r.server))};
}

// Đầu ra bị cắt không đủ để kết luận đúng hay sai: lấy lại đầu ra đầy đủ trước khi so sánh.
function judgeCompleteOutputs_(source,cases,results,maxPolls,pollMs,assignmentId){
  const exact=ASSIGNMENTS[assignmentId]&&ASSIGNMENTS[assignmentId].compareMode==='STRING_EXACT';
  const lf=s=>String(s==null?'':s).replace(/\r\n?/g,'\n');
  const left=[];
  results.forEach((r,i)=>{
    if(!r.truncated||judgeVerdict_(r)!=='ACCEPTED')return;
    // So khớp chính xác: phần đầu đã khác đáp án thì chắc chắn sai, không cần chạy lại.
    if(exact&&!lf(cases[i][1]).startsWith(lf(r.stdout.slice(0,-8))))return;
    left.push(i);
  });
  while(left.length){
    try{results[left[0]]=onlineCompilerFull_(source,cases[left[0]][0]);left.shift();}
    catch(e){Logger.log('Không lấy được đầu ra đầy đủ, chuyển sang Judge0: '+errorText_(e));break;}
  }
  if(left.length)judge0Execute_(source,left.map(i=>cases[i][0]),false,null,maxPolls,pollMs,null)
    .forEach((r,k)=>{results[left[k]]=r;});
}

function judge0Fetch_(path,method,body,server) {
  const primary=!server||server===CONFIG.JUDGE0_BASE_URL;
  const online=server===ONLINECOMPILER_URL;
  if(!primary&&!online&&server!==CONFIG.JUDGE0_BACKUP_URL)throw Error('Máy chủ Judge0 không hợp lệ.');
  const base=String(server||CONFIG.JUDGE0_BASE_URL||'').replace(/\/+$/,'');
  if(!/^https:\/\//.test(base)) throw new Error('JUDGE0_BASE_URL không hợp lệ.');
  const headers={'Content-Type':'application/json'};
  if(online)headers['X-Auth-Token']=onlineCompilerKey_();
  if(primary&&CONFIG.JUDGE0_AUTH_HEADER && CONFIG.JUDGE0_AUTH_TOKEN) headers[String(CONFIG.JUDGE0_AUTH_HEADER)]=String(CONFIG.JUDGE0_AUTH_TOKEN);
  if(primary&&CONFIG.JUDGE0_RAPIDAPI_KEY) headers['X-RapidAPI-Key']=String(CONFIG.JUDGE0_RAPIDAPI_KEY);
  if(primary&&CONFIG.JUDGE0_RAPIDAPI_HOST) headers['X-RapidAPI-Host']=String(CONFIG.JUDGE0_RAPIDAPI_HOST);
  const opt={method:method||'get',headers:headers,muteHttpExceptions:true,followRedirects:false};
  if(body!==undefined) opt.payload=JSON.stringify(body);
  const resp=UrlFetchApp.fetch(base+path,opt);
  return {code:resp.getResponseCode(),text:resp.getContentText()};
}

function judgeOutputMatches_(actual,expected,assignmentId,problemId){
  if(!ASSIGNMENTS[assignmentId]||ASSIGNMENTS[assignmentId].compareMode!=='STRING_EXACT')return normalizeJudgeOutput_(actual)===normalizeJudgeOutput_(expected);
  var a=String(actual==null?'':actual).replace(/\r\n?/g,'\n');
  var e=String(expected==null?'':expected).replace(/\r\n?/g,'\n');
  if((Number(problemId)===30||Number(problemId)===33)&&e==='')return a==='';
  if(e==='')return a==='\n';
  if(Number(problemId)===19&&e.slice(-1)==='\n')return a===e+'\n';
  return a===e||a===e+'\n';
}
function normalizeJudgeOutput_(s){
  return String(s==null?'':s).replace(/\r\n?/g,'\n').split('\n').map(x=>x.replace(/[ \t]+$/g,'')).join('\n').trim();
}

function findJudgeByOperation_(studentId,operationId,env){env=env||assignmentEnv_();const sh=ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS);const rows=findObjectsByColumn_(sh,JUDGE_HEADERS,'OPERATION_ID',operationId);return rows.find(x=>String(x.STUDENT_ID)===String(studentId))||null;}



function shortDisplayName_(fullName){
  fullName = String(fullName || '').trim();
  if (!fullName) return '';
  const parts = fullName.split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : fullName;
}

function apiLeaderboard_(p){const env=assignmentEnv_(p.assignmentId);const ss=getSpreadsheet_();const studentSheet=ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);const progressSheet=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);const judgeSheet=ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS);const students=readObjects_(studentSheet,STUDENT_HEADERS).filter(s=>String(s.STATUS||'ACTIVE')!=='DELETED');const progress=readObjects_(progressSheet,PROGRESS_HEADERS);const judges=readObjects_(judgeSheet,JUDGE_HEADERS).filter(j=>String(j.MODE||'')==='SUBMIT');const progressMap={};progress.forEach(r=>{const sid=String(r.STUDENT_ID||''),pid=Number(r.PROBLEM_ID||0);if(sid&&pid>=1&&pid<=assignmentProblemCount_(env))progressMap[sid+'::'+pid]=r;});const judgeMap={};judges.forEach(j=>{const sid=String(j.STUDENT_ID||''),pid=Number(j.PROBLEM_ID||0),key=sid+'::'+pid,prev=judgeMap[key];if(sid&&pid>=1&&pid<=assignmentProblemCount_(env)&&(!prev||String(j.CREATED_AT||'')>String(prev.CREATED_AT||'')))judgeMap[key]=j;});const items=students.map(s=>{const statuses=[];let acceptedCount=0,touchedCount=0,lastAt=String(s.LAST_LOGIN_AT||s.CREATED_AT||'');for(let pid=1;pid<=assignmentProblemCount_(env);pid++){const key=String(s.STUDENT_ID)+'::'+pid,pr=progressMap[key],jg=judgeMap[key];let status='none';if(jg&&String(jg.VERDICT||'')==='ACCEPTED')status='accepted';else if(pr){const st=String(pr.STATUS||'').toUpperCase();if(st==='SUBMITTED')status='submitted';else if(st==='DRAFT'||st==='LOCAL_DRAFT')status='draft';else if(st==='OPENED')status='opened';}if(status!=='none')touchedCount++;if(status==='accepted')acceptedCount++;statuses.push(status);const c1=pr?String(pr.UPDATED_AT||pr.LAST_ACTIVE_AT||pr.SUBMITTED_AT||pr.SAVED_AT||''):'',c2=jg?String(jg.CREATED_AT||''):'';if(c1>lastAt)lastAt=c1;if(c2>lastAt)lastAt=c2;}return {studentId:'rank_'+sha256Text_(env.id+'|'+s.STUDENT_ID).slice(0,20),className:s.CLASS||'',stt:'',name:shortDisplayName_(s.NAME||''),displayName:shortDisplayName_(s.NAME||''),acceptedCount,touchedCount,progressText:acceptedCount+'/'+assignmentProblemCount_(env),lastActiveAt:lastAt,statuses};}).sort((a,b)=>b.acceptedCount-a.acceptedCount||b.touchedCount-a.touchedCount||String(b.lastActiveAt||'').localeCompare(String(a.lastActiveAt||''))||String(a.name||'').localeCompare(String(b.name||''),'vi')).map((x,idx)=>{x.rank=idx+1;return x;});return {ok:true,assignmentId:env.id,totalProblems:assignmentProblemCount_(env),updatedAt:new Date().toISOString(),items};}

function latestJudgeFor_(studentId,problemId,env){env=env||assignmentEnv_();const rows=readObjects_(ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS),JUDGE_HEADERS).filter(x=>String(x.STUDENT_ID)===String(studentId)&&Number(x.PROBLEM_ID)===Number(problemId)&&String(x.MODE)==='SUBMIT').sort((a,b)=>String(b.CREATED_AT).localeCompare(String(a.CREATED_AT)));return rows[0]||null;}

function latestJudgeMapForStudent_(studentId,env){env=env||assignmentEnv_();const rows=readObjects_(ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS),JUDGE_HEADERS).filter(x=>String(x.STUDENT_ID)===String(studentId)&&String(x.MODE)==='SUBMIT').sort((a,b)=>String(b.CREATED_AT).localeCompare(String(a.CREATED_AT)));const m={};rows.forEach(x=>{const p=Number(x.PROBLEM_ID);if(!m[p])m[p]=x;});return m;}

function latestJudgeMapAll_(rows){
  rows=(rows||[]).filter(x=>String(x.MODE)==='SUBMIT').sort((a,b)=>String(b.CREATED_AT).localeCompare(String(a.CREATED_AT)));
  const m={}; rows.forEach(x=>{const k=String(x.STUDENT_ID)+'|'+String(x.PROBLEM_ID);if(!m[k])m[k]=x;}); return m;
}

function judgePublicForStudent_(r,includeDetails,assignmentId){
  let fullDetails=[]; try{fullDetails=JSON.parse(r.DETAILS_JSON||'[]');}catch(e){}
  let details=fullDetails;
  if(!includeDetails) details=fullDetails.map(x=>({test:x.test,verdict:x.verdict,status:x.status,time:x.time,memory:x.memory}));
  return {ok:true,pending:false,operationId:r.OPERATION_ID,problemId:Number(r.PROBLEM_ID),mode:r.MODE,
    verdict:r.VERDICT,passed:Number(r.PASSED)||0,total:Number(r.TOTAL)||0,attempt:Number(r.ATTEMPT)||0,
    details:details,diagnosticHints:(!includeDetails&&String(r.MODE)==='SUBMIT')?diagnosticHintsForStudent_(assignmentId,Number(r.PROBLEM_ID),fullDetails):[],
    compileOutput:r.COMPILE_OUTPUT||'',stderr:r.STDERR||'',server:r.JUDGE_SERVER||'',createdAt:r.CREATED_AT||'',assignmentId:assignmentId||'',version:CONFIG.VERSION};
}

function judgePublicForTeacher_(r,assignmentId){
  let details=[];try{details=JSON.parse(r.DETAILS_JSON||'[]');}catch(e){}
  return {judgeId:r.JUDGE_ID,operationId:r.OPERATION_ID,problemId:Number(r.PROBLEM_ID),mode:r.MODE,attempt:Number(r.ATTEMPT)||0,
    verdict:r.VERDICT,passed:Number(r.PASSED)||0,total:Number(r.TOTAL)||0,details:details,
    diagnosticTags:String(r.MODE)==='SUBMIT'?diagnosticTagsForTeacher_(assignmentId,Number(r.PROBLEM_ID),details):[],
    compileOutput:r.COMPILE_OUTPUT||'',stderr:r.STDERR||'',server:r.JUDGE_SERVER||'',createdAt:r.CREATED_AT||''};
}

function sha256Text_(s){
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s||''),Utilities.Charset.UTF_8);
  return bytes.map(b=>('0'+((b<0?b+256:b).toString(16))).slice(-2)).join('');
}

/** Chạy thủ công: thử riêng từng dịch vụ, không chuyển máy, để biết chính xác dịch vụ nào dùng được.
 * verdict là ACCEPTED khi có ít nhất một dịch vụ dùng được; server là máy học sinh sẽ dùng trước. */
function testJudge0Connection(){
  if(!CONFIG.JUDGE0_ENABLED) throw new Error('JUDGE0_ENABLED đang là false.');
  const source='#include <iostream>\nusing namespace std; int main(){ long long x; cin>>x; cout<<x*2; }';
  const judge0=url=>({name:judgeServerName_(url),run:()=>judge0Execute_(source,['21'],false,null,20,750,{server:url})});
  const probes=[
    {name:'OnlineCompiler.io',off:onlineCompilerKey_()?'':'Chưa đặt ONLINECOMPILER_API_KEY.',
      run:()=>{
        const rows=onlineCompilerExecute_(source,['21'],false,20,750);
        try{CacheService.getScriptCache().remove(onlineCompilerPauseKey_());}catch(e){}
        return rows;
      }},
    {name:'OneCompiler',off:!oneCompilerKey_()?'Chưa đặt ONECOMPILER_API_KEY.':
      oneCompilerVerified_()?'':'Chưa đạt testOneCompilerConnection() nên chưa được dùng để chấm.',
      run:()=>oneCompilerExecute_(source,['21'])},
    judge0(CONFIG.JUDGE0_BASE_URL)
  ];
  if(CONFIG.JUDGE0_BACKUP_URL&&CONFIG.JUDGE0_BACKUP_URL!==CONFIG.JUDGE0_BASE_URL)probes.push(judge0(CONFIG.JUDGE0_BACKUP_URL));
  const services=probes.map(p=>{
    if(p.off)return {name:p.name,ok:false,message:p.off};
    const start=Date.now();
    try{
      const row=p.run()[0],verdict=judgeVerdict_(row)==='ACCEPTED'&&row.stdout.trim()!=='42'?'WRONG_ANSWER':judgeVerdict_(row);
      return {name:p.name,ok:verdict==='ACCEPTED',verdict,ms:Date.now()-start,message:verdict==='ACCEPTED'?'Dùng được.':'Kết quả kiểm tra không đúng.'};
    }catch(e){return {name:p.name,ok:false,ms:Date.now()-start,message:limitText_(errorText_(e),200)};}
  });
  const okServices=services.filter(s=>s.ok).map(s=>s.name);
  const result={ok:okServices.length>0,verdict:okServices.length?'ACCEPTED':'UNAVAILABLE',server:okServices[0]||'',okServices,services};
  Logger.log((okServices.length?'Dịch vụ dùng được: '+okServices.join(', '):'Không có dịch vụ nào dùng được.')+'\n'+JSON.stringify(result,null,1));
  return result;
}

/** Hữu ích nếu máy chủ Judge0 dùng language_id khác. */
function listJudge0Languages(){
  const r=judge0Fetch_('/languages/','get');
  if(r.code!==200) throw new Error('Không đọc được danh sách ngôn ngữ: HTTP '+r.code+' '+limitText_(r.text,500));
  const data=JSON.parse(r.text||'[]');
  Logger.log(JSON.stringify(data));
  return data;
}

// ===== OnlineCompiler.io =====
// Khóa đặt trong Script Properties: ONLINECOMPILER_API_KEY. Không ghi khóa vào mã nguồn.
// Xóa thuộc tính này để tắt.
const ONLINECOMPILER_URL='https://api.onlinecompiler.io/api/judge0';
const ONLINECOMPILER_RUN_URL='https://api.onlinecompiler.io/api/run-code-sync/';
const ONLINECOMPILER_LANGUAGE_ID=105; // C++ (GCC 15)
const ONLINECOMPILER_OUTPUT_LIMIT=65536;
// Tệp biên dịch kèm bài làm: ghi stdout vào tệp để nhận đủ đầu ra dài (tối đa 2 MB).
const ONLINECOMPILER_CAPTURE=[
  '#include <cstdio>','#include <cstdlib>','#include <string>',
  '__attribute__((constructor(101))) static void ojCapture(){',
  '  const char*d=std::getenv("OUTPUT_DIR");',
  '  if(!d||!std::freopen((std::string(d)+"/oj-stdout.txt").c_str(),"w",stdout))std::_Exit(99);',
  '}'].join('\n');

function judgeProviderKey_(name){
  try{return String(PropertiesService.getScriptProperties().getProperty(name)||'').trim();}
  catch(e){return '';}
}
function judgeProviderFlags_(){return [!!onlineCompilerKey_(),oneCompilerVerified_()].join();}
function onlineCompilerKey_(){return judgeProviderKey_('ONLINECOMPILER_API_KEY');}
function onlineCompilerPauseKey_(){return 'onlinecompiler_pause_'+sha256Text_(onlineCompilerKey_()).slice(0,24);}
function onlineCompilerReady_(){
  if(!onlineCompilerKey_())return false;
  try{return !CacheService.getScriptCache().get(onlineCompilerPauseKey_());}catch(e){return true;}
}

function onlineCompilerExecute_(source,inputs,single,maxPolls,pollMs){
  let rows;
  try{rows=judge0Execute_(source,inputs,single,null,maxPolls,pollMs,{server:ONLINECOMPILER_URL});}
  catch(e){
    // Sai khóa: tạm bỏ qua 5 phút để học sinh không phải chờ thêm.
    if([401,402,403,404].indexOf(e.http)>=0){
      try{CacheService.getScriptCache().put(onlineCompilerPauseKey_(),'1',300);}catch(ignored){}
    }
    throw e;
  }
  return rows.map(r=>{
    const name=s=>s.replace(/\bcode\.cc\b/g,'main.cpp');
    r.stderr=name(r.stderr);r.compile_output=name(r.compile_output);
    if(r.status.id===3&&!r.compile_output&&/\.cpp(?::\d+){1,2}: warning:/.test(r.stderr)){
      r.compile_output=r.stderr;r.stderr='';
    }
    return r;
  });
}

// Chạy lại một test và nhận toàn bộ đầu ra qua tệp. Phản hồi không rõ ràng đều ném lỗi.
function onlineCompilerFull_(source,input){
  const resp=UrlFetchApp.fetch(ONLINECOMPILER_RUN_URL,{
    method:'post',contentType:'application/json',muteHttpExceptions:true,followRedirects:false,
    headers:{Authorization:onlineCompilerKey_()},
    payload:JSON.stringify({compiler:'g++-15',code:source,input:String(input==null?'':input),
      time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,files:[{name:'oj_capture.cc',content:ONLINECOMPILER_CAPTURE}]})
  });
  if(resp.getResponseCode()!==200)throw Error('OnlineCompiler.io: HTTP '+resp.getResponseCode());
  const d=JSON.parse(resp.getContentText()),exit=d.exit_code;
  const row=(id,description,stdout)=>({status:{id,description},stdout,stderr:String(d.error||''),compile_output:'',
    server:judgeServerName_(ONLINECOMPILER_URL),
    time:d.time||'',memory:d.memory||''});
  if(exit===124)return row(5,'Time Limit Exceeded','');
  const file=(d.files||[]).find(f=>f&&f.name==='oj-stdout.txt');
  if(!Number.isInteger(exit)||exit<0||exit===99||(exit===0&&(!file||d.files_truncated)))
    throw Error('OnlineCompiler.io không trả đủ đầu ra.');
  if(exit!==0)return row(11,'Runtime Error','');
  const stdout=judgeDecode_(file.content_base64);
  if(Utilities.base64Decode(file.content_base64).length!==Number(file.size))throw Error('OnlineCompiler.io trả tệp không đủ.');
  return Object.assign(row(3,'Accepted',stdout),{stderr:''});
}

/** Chạy thủ công sau khi đặt ONLINECOMPILER_API_KEY. Dùng khoảng 12 lượt, không chuyển sang Judge0.
 * Phải ra ok:true mới dùng cho học sinh; nếu không, xóa khóa. */
function testOnlineCompilerConnection(){
  if(!onlineCompilerKey_())throw Error('Chưa đặt ONLINECOMPILER_API_KEY trong Script Properties.');
  try{CacheService.getScriptCache().remove(onlineCompilerPauseKey_());}catch(e){}
  return judgeProviderTest_((source,inputs)=>onlineCompilerExecute_(source,inputs,false,42,750)
    .map((r,i)=>r.truncated?onlineCompilerFull_(source,inputs[i]):r));
}

// ===== OneCompiler =====
// Khóa đặt trong Script Properties: ONECOMPILER_API_KEY. Không ghi khóa vào mã nguồn.
// Có khóa vẫn chưa được dùng cho tới khi testOneCompilerConnection() ra ok:true.
const ONECOMPILER_URL='https://api.onecompiler.com/v1/run';
const ONECOMPILER_MAX_STDIN=1000000;
const ONECOMPILER_TIMEOUT_MS=5000;
// Ghép vào CUỐI bài làm (số dòng của học sinh không đổi) để biết chắc chương trình đã chạy xong.
// In dấu đầu và dấu cuối kèm mã thoát, thời gian CPU. Không có dấu cuối nghĩa là chưa đủ căn cứ để chấm.
// Dùng tên riêng qua __asm__ nên không đụng biến, macro hoặc thư viện của học sinh.
const ONECOMPILER_GUARD=[
  '','#undef int','#undef long','#undef char','#undef void','#undef if','#undef for','#undef while','#undef const','#undef static','#undef unsigned','#undef do','#undef extern','#undef __asm__','#undef __attribute__','#undef constructor',
  '#if __cplusplus!=201703L||!defined(__x86_64__)','#error OJX_ENV','#endif',
  'extern "C"{long ojx_sys(long,...)__asm__("syscall");int ojx_onexit(void(*)(int,void*),void*)__asm__("on_exit");',
  'int ojx_fflush(void*)__asm__("fflush");void ojx_flush(void*)__asm__("_ZNSo5flushEv");extern char ojx_cout[]__asm__("_ZSt4cout");',
  'void*ojx_signal(int,void(*)(int))__asm__("__sysv_signal");}',
  'static void ojx_end(int ojx_s){long ojx_t[2]={0,0};ojx_sys(228L,2L,ojx_t);long ojx_v[2]={ojx_s&255,ojx_t[0]*1000+ojx_t[1]/1000000};',
  'char ojx_b[96]="[/@@";int ojx_n=4+NN-2;for(int ojx_k=0;ojx_k<2;ojx_k++){char ojx_d[24];int ojx_m=0;long ojx_x=ojx_v[ojx_k];while(ojx_m==0||ojx_x>0){ojx_d[ojx_m++]=(char)(48+ojx_x%10);ojx_x/=10;}ojx_b[ojx_n++]=58;while(ojx_m>0)ojx_b[ojx_n++]=ojx_d[--ojx_m];}',
  'ojx_b[ojx_n++]=93;ojx_sys(1L,1L,ojx_b,(long)ojx_n);}',
  'static void ojx_exit(int ojx_s,void*){if(*(void**)ojx_cout)ojx_flush(ojx_cout);ojx_fflush(0);ojx_end(ojx_s);}',
  'static void ojx_crash(int ojx_s){ojx_end(128+ojx_s);ojx_sys(231L,(long)(128+ojx_s));}',
  '__attribute__((constructor(101)))static void ojx_begin(){ojx_sys(1L,1L,"[@@]",(long)(NN+2));ojx_onexit(ojx_exit,0);',
  'ojx_signal(4,ojx_crash);ojx_signal(6,ojx_crash);ojx_signal(7,ojx_crash);ojx_signal(8,ojx_crash);ojx_signal(11,ojx_crash);}',''].join('\n');

function oneCompilerKey_(){return judgeProviderKey_('ONECOMPILER_API_KEY');}
function oneCompilerPauseKey_(){return 'onecompiler_pause_'+sha256Text_(oneCompilerKey_()).slice(0,24);}
// Chỉ dùng để chấm sau khi testOneCompilerConnection() đạt với đúng khóa và đúng phiên bản kiểm tra này.
function oneCompilerVerifiedValue_(){return sha256Text_('v2|'+oneCompilerKey_()+'|'+ONECOMPILER_GUARD);}
function oneCompilerVerified_(){return !!oneCompilerKey_()&&judgeProviderKey_('ONECOMPILER_VERIFIED')===oneCompilerVerifiedValue_();}
function oneCompilerReady_(){
  if(!oneCompilerVerified_())return false;
  try{return !CacheService.getScriptCache().get(oneCompilerPauseKey_());}catch(e){return true;}
}

// Trả các dòng cùng dạng với Judge0. Mọi phản hồi không rõ ràng đều ném lỗi, không tính là bài sai.
function oneCompilerExecute_(source,inputs){
  const list=inputs.map(x=>String(x==null?'':x));
  if(list.reduce((n,x)=>n+x.length,0)>ONECOMPILER_MAX_STDIN)throw Error('Dữ liệu vào vượt giới hạn OneCompiler.');
  const nonce='OJX'+Utilities.getUuid().replace(/[^0-9A-Za-z]/g,'').slice(0,32);
  const guard=ONECOMPILER_GUARD.replace(/@@/g,nonce).replace(/NN/g,String(nonce.length));
  const resp=UrlFetchApp.fetch(ONECOMPILER_URL,{
    method:'post',contentType:'application/json',muteHttpExceptions:true,followRedirects:false,
    headers:{'X-API-Key':oneCompilerKey_()},
    payload:JSON.stringify({language:'cpp',stdin:list.length===1?list[0]:list,files:[{name:'main.cpp',content:source+guard}]})
  });
  const code=resp.getResponseCode();
  let data=null;
  try{data=JSON.parse(resp.getContentText());}catch(e){}
  const rows=Array.isArray(data)?data:[data];
  const failed=rows.find(r=>!r||typeof r!=='object'||r.status!=='success'||r.error);
  if(code<200||code>299||!rows.length||failed!==undefined){
    const reason=String((failed&&failed.error)||'HTTP '+code);
    // Hết hạn mức hoặc sai khóa: tạm bỏ qua 5 phút để học sinh không phải chờ thêm.
    if(/E00[234]/.test(reason)||code===401||code===402||code===403||code===429){
      try{CacheService.getScriptCache().put(oneCompilerPauseKey_(),'1',300);}catch(e){}
    }
    const err=Error('OneCompiler: '+limitText_(reason,200));
    err.slow=/E001/.test(reason);
    throw err;
  }
  const out=rows.map(r=>oneCompilerRow_(r,nonce,source.split('\n').length));
  // Lỗi biên dịch áp dụng cho mọi test, kể cả khi máy chủ chỉ trả một đối tượng.
  if(out.length===1&&list.length>1&&out[0].status.id===6)return list.map(()=>Object.assign({},out[0]));
  if(out.length!==list.length)throw Error('OneCompiler không trả đủ kết quả.');
  // Mỗi kết quả phải kèm đúng dữ liệu vào của nó; thiếu hoặc lệch thì không chấm.
  const same=s=>String(s).replace(/\r\n?/g,'\n').replace(/\n+$/,'');
  if(list.length>1&&out.some(r=>r.status.id!==6)&&rows.some((r,i)=>typeof r.stdin!=='string'||same(r.stdin)!==same(list[i])))
    throw Error('OneCompiler trả kết quả không khớp dữ liệu vào.');
  return out;
}

function oneCompilerText_(v){return v==null?'':typeof v==='string'?v:JSON.stringify(v);}
// Chỉ kết luận khi có bằng chứng rõ ràng; còn lại ném lỗi để máy khác chấm.
function oneCompilerRow_(r,nonce,sourceLines){
  const raw=oneCompilerText_(r.stdout),exception=oneCompilerText_(r.exception),stderr=oneCompilerText_(r.stderr);
  const log=exception&&stderr.indexOf(exception)<0?exception+(stderr?'\n'+stderr:''):(stderr||exception);
  const ms=Number(r.executionTime)||0,limit=(Number(CONFIG.JUDGE_TIME_LIMIT)||2)*1000;
  const row=(id,description,x)=>Object.assign({status:{id,description},stdout:'',stderr:'',compile_output:'',server:judgeServerName_(ONECOMPILER_URL),
    time:r.executionTime==null?'':String(ms/1000),memory:r.memoryUsed==null?'':r.memoryUsed},x);
  const unclear=(why,slow)=>{const e=Error('OneCompiler: '+why);e.slow=!!slow;return e;};
  const timeout=/time[ -]?(?:d )?out|time limit/i.test(exception);
  const begin=raw.indexOf('['+nonce+']');
  if(begin<0){
    if(/OJX_ENV|undefined reference to [`'‘"]?(?:syscall|on_exit|fflush|__sysv_signal|std::ostream::flush|std::cout)/.test(log))
      throw unclear('môi trường biên dịch không phải GCC C++17 như các máy khác.');
    if(/\.(?:cpp|h|hpp):\d+(?::\d+)?: (?:fatal )?error:|undefined reference to|multiple definition of|collect2: error:/.test(log)){
      // Lỗi chỉ nằm trong đoạn ghép thêm: có thể không phải lỗi của học sinh.
      const lines=[...log.matchAll(/main\.cpp:(\d+)(?::\d+)?: (?:fatal )?error:/g)].map(m=>Number(m[1]));
      if(lines.length&&lines.every(n=>n>sourceLines))throw unclear('lỗi biên dịch nằm ngoài bài làm.');
      return row(6,'Compilation Error',{compile_output:log.split('\n').filter(x=>!/ojx_|OJX/.test(x)).join('\n')});
    }
    throw unclear('không rõ chương trình đã chạy hay chưa.',timeout);
  }
  const body=raw.slice(begin+nonce.length+2),end=body.match(new RegExp('\\[/'+nonce+':(\\d+):(\\d+)\\]\\s*$'));
  if(!end){
    if(timeout&&ms>=ONECOMPILER_TIMEOUT_MS)return row(5,'Time Limit Exceeded',{stdout:body,stderr:log});
    throw unclear('chương trình dừng giữa chừng hoặc kết quả bị cắt.',timeout);
  }
  const stdout=body.slice(0,end.index),exit=Number(end[1]),cpu=Number(end[2]);
  if(cpu>ONECOMPILER_TIMEOUT_MS)return row(5,'Time Limit Exceeded',{stdout,stderr:log});
  // Quá 2 giây CPU nhưng chưa quá 5 giây: có thể do họ không bật -O2, để máy khác quyết định.
  if(cpu>limit)throw unclear('chạy quá '+limit+' ms CPU.',true);
  if(exit!==0)return row(11,'Runtime Error',{stdout,stderr:log||'Mã thoát '+exit});
  if(exception)throw unclear('báo lỗi dù chương trình đã kết thúc bình thường.');
  return /\.(?:cpp|h|hpp)(?::\d+){1,2}: warning:/.test(stderr)?row(3,'Accepted',{stdout,compile_output:stderr}):row(3,'Accepted',{stdout,stderr});
}

/** Chạy thủ công sau khi đặt ONECOMPILER_API_KEY. Dùng 10 yêu cầu, không chuyển sang Judge0.
 * Chỉ khi ra ok:true, OneCompiler mới được bật để chấm. Chạy lại sau khi đổi khóa hoặc cập nhật mã. */
function testOneCompilerConnection(){
  if(!oneCompilerKey_())throw Error('Chưa đặt ONECOMPILER_API_KEY trong Script Properties.');
  try{CacheService.getScriptCache().remove(oneCompilerPauseKey_());}catch(e){}
  const props=PropertiesService.getScriptProperties();
  props.deleteProperty('ONECOMPILER_VERIFIED');
  const result=judgeProviderTest_(oneCompilerExecute_);
  if(result.ok)props.setProperty('ONECOMPILER_VERIFIED',oneCompilerVerifiedValue_());
  return result;
}

function judgeProviderTest_(run){
  const H='#include <bits/stdc++.h>\nusing namespace std;\n';
  const tests=[
    ['Nhiều test, C++17',H+'int main(){auto [a,b]=pair<int,int>(2,0);cin>>b;cout<<a*b;}',['21','4'],'ACCEPTED',['42','8']],
    ['Dòng rỗng',H+'int main(){string s;getline(cin,s);cout<<s<<"\\n";}',['\n'],'ACCEPTED',['\n']],
    ['Dấu cách đầu và cuối',H+'int main(){ios::sync_with_stdio(false);cout<<"  a b \\n ";}',[''],'ACCEPTED',['  a b \n ']],
    ['Đầu ra 250000 ký tự',H+'int main(){cout<<string(250000,\'x\');}',[''],'ACCEPTED',['x'.repeat(250000)]],
    ['Lỗi biên dịch',H+'int main(){cout<<1}',['1','2'],'COMPILE_ERROR'],
    ['Lỗi chạy',H+'int main(){vector<int> a;cout<<a.at(3);}',[''],'RUNTIME_ERROR'],
    ['Mã thoát khác 0',H+'int main(){cout<<7;return 1;}',[''],'RUNTIME_ERROR'],
    ['Truy cập bộ nhớ sai',H+'int main(){cout<<7<<endl;volatile int*p=nullptr;*p=1;}',[''],'RUNTIME_ERROR'],
    ['Cảnh báo',H+'int f(int a){if(a>9)return 1;}\nint main(){cout<<7;}',[''],'ACCEPTED',['7']],
    ['Vòng lặp vô hạn',H+'int main(){volatile int x=1;while(x);}',[''],'TIME_LIMIT']
  ];
  const report=tests.map(t=>{
    let got='',ok=false;
    try{
      const rows=run(t[1],t[2]);
      got=[...new Set(rows.map(judgeVerdict_))].join(',');
      ok=got===t[3]&&(!t[4]||rows.every((r,i)=>r.stdout===t[4][i]));
      if(!ok)got+=' '+limitText_(JSON.stringify(rows.map(r=>Object.assign({},r,{stdout:limitText_(r.stdout,80)}))),600);
    }catch(e){
      got=errorText_(e);
      // E001 khi lặp vô hạn là chấp nhận được: lượt thật sẽ chuyển sang Judge0.
      ok=t[3]==='TIME_LIMIT'&&e.slow===true;
    }
    return {test:t[0],ok,got};
  });
  const result={ok:report.every(x=>x.ok),report};
  Logger.log(JSON.stringify(result,null,1));
  return result;
}
