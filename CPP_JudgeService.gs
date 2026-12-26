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
        CONFIG.VERSION,CONFIG.JUDGE0_BASE_URL,CONFIG.JUDGE0_BACKUP_URL,CONFIG.JUDGE0_LANGUAGE_ID,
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
      const now=new Date().toISOString(),rec={JUDGE_ID:Utilities.getUuid(),OPERATION_ID:operationId,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,PROBLEM_ID:problemId,MODE:mode,ATTEMPT:attempt,VERDICT:result.verdict,PASSED:result.passed,TOTAL:result.total,DETAILS_JSON:JSON.stringify(details),COMPILE_OUTPUT:limitText_(result.compileOutput||'',12000),STDERR:limitText_(result.stderr||'',12000),CREATED_AT:now,SOURCE_HASH:sourceHash,BANK_SHA256:mode==='CUSTOM'?'':env.bankSha256,REQUEST_HASH:requestHash};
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
      e.down?'Máy chủ biên dịch đang hỏng. Bài của em vẫn còn, chưa chấm điểm. Hãy thử lại sau ít phút.':
      e.busy?'Judge0 đang bận. Chưa chấm điểm. Hãy thử lại sau ít phút.':
      'Dịch vụ chấm gặp lỗi. Chưa chấm điểm. Hãy thử lại hoặc báo giáo viên.';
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
      env.bankSha256,source,cases,CONFIG.JUDGE0_BASE_URL,CONFIG.JUDGE0_BACKUP_URL,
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

function judgeFailure_(key,message,keepOperation){
  const failure={ok:false,pending:false,errorCode:keepOperation?'JUDGE_RETRY':'JUDGE_FAILED',error:message};
  try{CacheService.getScriptCache().put(key+'_failure',JSON.stringify(failure),3600);}catch(e){}
}

function apiJudgeResult_(p){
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
  for(let start=0;start<cases.length;start+=chunkSize){
    const chunk=cases.slice(start,start+chunkSize);
    const part=runJudge0CasesWait_(source,chunk,mode,maxPolls,pollMs,assignmentId,problemId,route);
    (part.details||[]).forEach(d=>{d.test=Number(d.test||0)+start;allDetails.push(d);});
    passed+=Number(part.passed||0);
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
  return {verdict:verdict,passed:passed,total:cases.length,details:allDetails,compileOutput:compileOutput,stderr:stderr};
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
    compiler_options:String(options||CONFIG.JUDGE0_COMPILER_OPTIONS||'')
  }));
  const path=single?'/submissions?base64_encoded=true&wait=false':'/submissions/batch?base64_encoded=true';
  const res=judgeRequest_(path,'post',single?jobs[0]:{submissions:jobs},server);
  if(res.code!==201)throw Error('Judge0 không nhận bài. HTTP '+res.code);
  const data=JSON.parse(res.text);
  const rows=single?[data]:data;
  if(!Array.isArray(rows)||rows.length!==inputs.length)throw Error('Judge0 không trả đủ token.');
  const tokens=rows.map(x=>x&&x.token);
  if(tokens.some(t=>typeof t!=='string'||!t.trim())||new Set(tokens).size!==tokens.length)
    throw Error('Judge0 trả token thiếu hoặc trùng.');
  return tokens;
}

function judgeExecute_(source,inputs,single,options,maxPolls,pollMs,route){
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
      stdout:judgeDecode_(r.stdout),stderr:judgeDecode_(r.stderr),compile_output:judgeDecode_(r.compile_output)
    }));
  }
  throw judgeBusyError_();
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
  const verdict=judgeVerdict_(r);
  return {verdict,passed:verdict==='ACCEPTED'?1:0,total:1,
    compileOutput:String(r.compile_output||''),stderr:String(r.stderr||''),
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
  return {verdict,passed,total:cases.length,details,compileOutput,stderr};
}

function judge0Fetch_(path,method,body,server) {
  const primary=!server||server===CONFIG.JUDGE0_BASE_URL;
  if(!primary&&server!==CONFIG.JUDGE0_BACKUP_URL)throw Error('Máy chủ Judge0 không hợp lệ.');
  const base=String(server||CONFIG.JUDGE0_BASE_URL||'').replace(/\/+$/,'');
  if(!/^https:\/\//.test(base)) throw new Error('JUDGE0_BASE_URL không hợp lệ.');
  const headers={'Content-Type':'application/json'};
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
    compileOutput:r.COMPILE_OUTPUT||'',stderr:r.STDERR||'',createdAt:r.CREATED_AT||'',assignmentId:assignmentId||'',version:CONFIG.VERSION};
}

function judgePublicForTeacher_(r,assignmentId){
  let details=[];try{details=JSON.parse(r.DETAILS_JSON||'[]');}catch(e){}
  return {judgeId:r.JUDGE_ID,operationId:r.OPERATION_ID,problemId:Number(r.PROBLEM_ID),mode:r.MODE,attempt:Number(r.ATTEMPT)||0,
    verdict:r.VERDICT,passed:Number(r.PASSED)||0,total:Number(r.TOTAL)||0,details:details,
    diagnosticTags:String(r.MODE)==='SUBMIT'?diagnosticTagsForTeacher_(assignmentId,Number(r.PROBLEM_ID),details):[],
    compileOutput:r.COMPILE_OUTPUT||'',stderr:r.STDERR||'',createdAt:r.CREATED_AT||''};
}

function sha256Text_(s){
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s||''),Utilities.Charset.UTF_8);
  return bytes.map(b=>('0'+((b<0?b+256:b).toString(16))).slice(-2)).join('');
}

/** Chạy thủ công trong Apps Script sau khi cấu hình Judge0. */
function testJudge0Connection(){
  if(!CONFIG.JUDGE0_ENABLED) throw new Error('JUDGE0_ENABLED đang là false.');
  const langId=resolveJudge0CppLanguageId_();
  Logger.log('Đang kiểm tra Judge0 với language_id='+langId+' tại '+CONFIG.JUDGE0_BASE_URL);
  const r=runJudge0Cases_('#include <iostream>\nusing namespace std; int main(){ long long x; cin>>x; cout<<x*2; }',[['21','42']],'SAMPLE');
  Logger.log(JSON.stringify(r));
  return r;
}

/** Hữu ích nếu máy chủ Judge0 dùng language_id khác. */
function listJudge0Languages(){
  const r=judge0Fetch_('/languages/','get');
  if(r.code!==200) throw new Error('Không đọc được danh sách ngôn ngữ: HTTP '+r.code+' '+limitText_(r.text,500));
  const data=JSON.parse(r.text||'[]');
  Logger.log(JSON.stringify(data));
  return data;
}

