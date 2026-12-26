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
  if(!CONFIG.JUDGE0_ENABLED)throw new Error('Online Judge chưa được bật.');
  const env=assignmentEnv_(payload.assignmentId),student=authenticateStudentById_(payload.studentId,payload.pinHash),problemId=Number(payload.problemId);
  if(!Number.isInteger(problemId)||problemId<1||problemId>assignmentProblemCount_(env))throw new Error('Mã bài không hợp lệ.');
  const actionName=String(payload.action||'').toLowerCase(),mode=actionName==='judge_submit'?'SUBMIT':actionName==='judge_custom'?'CUSTOM':'SAMPLE';
  const operationId=limitText_(payload.operationId||'',180),source=String(payload.sourceCode||''),stdin=String(payload.customInput==null?'':payload.customInput);
  if(!operationId)throw new Error('Thiếu mã thao tác chấm.');
  if(source.trim().length<20||source.length>CONFIG.MAX_SOURCE_CHARS)throw new Error('Mã nguồn quá ngắn hoặc quá dài.');
  if(mode==='CUSTOM'&&stdin.length>12000)throw new Error('Dữ liệu tự thử quá dài.');
  const sourceHash=sha256Text_(source),requestHash=sha256Text_(JSON.stringify([problemId,mode,sourceHash,mode==='CUSTOM'?stdin:'']));
  const sameRequest=r=>{
    if(Number(r.PROBLEM_ID)!==problemId||String(r.MODE)!==mode||String(r.SOURCE_HASH)!==sourceHash||(r.REQUEST_HASH&&String(r.REQUEST_HASH)!==requestHash))throw new Error('Mã thao tác đã được dùng cho yêu cầu khác.');
    return judgePublicForStudent_(r,mode!=='SUBMIT',env.id);
  };
  const existing=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(existing)return sameRequest(existing);
  // A lease limits duplicate HTTP work; durable deduplication remains under the final Sheets lock.
  const leaseKey='cpp31_oj_'+sha256Text_(JSON.stringify([env.id,student.STUDENT_ID,operationId]));
  const cache=CacheService.getScriptCache(),token=Utilities.getUuid(),claim=LockService.getScriptLock();claim.waitLock(15000);
  try{
    const done=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(done)return sameRequest(done);
    let active;try{active=cache.get(leaseKey);}catch(e){}
    if(active)return {ok:true,pending:true,operationId,assignmentId:env.id,version:CONFIG.VERSION};
    judgeRateLimit_(student.STUDENT_ID+'|'+env.id,mode);
    try{cache.put(leaseKey,token,360);}catch(e){}
  }finally{claim.releaseLock();}
  try{
    const saveId='judge-save-'+sha256Text_(operationId),submitId='judge-submit-'+sha256Text_(operationId);
    studentActionCore_({action:'save',assignmentId:env.id,studentId:student.STUDENT_ID,pinHash:payload.pinHash,problemId,sourceCode:source,clientId:payload.clientId||'',operationId:saveId});
    const cases=effectiveJudgeCases_(env,problemId,mode);
    let result;
    if(env.id==='WHILE_CODE_P1')result=runWhileCodeCachedJudge_(source,null,mode,problemId,stdin,cases);
    else if(mode==='CUSTOM')result=runJudge0Custom_(source,stdin);
    else result=runJudge0Cases_(source,cases,mode,env.id,problemId);
    const details=compactJudgeDetails_(result.details||[]);
    const lock=LockService.getScriptLock();lock.waitLock(15000);
    try{
      const done=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(done)return sameRequest(done);
      let attempt=0,progressStatus='DRAFT',submittedAt='';
      if(mode==='SUBMIT'){
        const sub=studentActionLocked_({action:'submit',problemId,sourceCode:source,clientId:payload.clientId||'',operationId:submitId},env,student,saveId);
        attempt=Number(sub.attempt)||0;progressStatus=sub.status;submittedAt=sub.submittedAt||'';
      }
      const now=new Date().toISOString(),rec={JUDGE_ID:Utilities.getUuid(),OPERATION_ID:operationId,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,PROBLEM_ID:problemId,MODE:mode,ATTEMPT:attempt,VERDICT:result.verdict,PASSED:result.passed,TOTAL:result.total,DETAILS_JSON:JSON.stringify(details),COMPILE_OUTPUT:limitText_(result.compileOutput||'',12000),STDERR:limitText_(result.stderr||'',12000),CREATED_AT:now,SOURCE_HASH:sourceHash,BANK_SHA256:mode==='CUSTOM'?'':env.bankSha256,REQUEST_HASH:requestHash};
      ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS).appendRow(objectToRow_(JUDGE_HEADERS,rec));SpreadsheetApp.flush();
      return Object.assign(judgePublicForStudent_(rec,mode!=='SUBMIT',env.id),{status:progressStatus,submittedAt,updatedAt:now,assignmentId:env.id});
    }finally{lock.releaseLock();}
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

/**
 * WhileCode Fast Judge: cache kết quả CHỈ khi mã nguồn + bộ test + mode giống hệt.
 * CacheService là bộ nhớ đệm có thể hết hạn/bị thu hồi, không dùng làm nguồn dữ liệu điểm.
 * Mỗi lần nộp vẫn tạo bản ghi Judge riêng với operationId mới trong runJudgeAction_.
 * Không thay đổi cơ chế chấm/tiến độ của IF, FOR hoặc While Quest.
 */
function runWhileCodeCachedJudge_(source,def,mode,problemId,customInput,effectiveCases){
  const stdin=String(customInput==null?'':customInput);
  if(mode==='CUSTOM' && stdin.length>12000)throw new Error('Dữ liệu tự thử quá dài.');
  const cases=mode==='CUSTOM'?null:(effectiveCases||(def?(mode==='SAMPLE'?def.sample:def.sample.concat(def.hidden)):effectiveJudgeCases_(assignmentEnv_('WHILE_CODE_P1'),problemId,mode)));
  const cache=CacheService.getScriptCache();
  const signature=[CONFIG.VERSION,'WHILE_CODE_P1',problemId,mode,CONFIG.JUDGE0_BASE_URL,
    CONFIG.JUDGE0_LANGUAGE_ID,CONFIG.JUDGE0_COMPILER_OPTIONS,CONFIG.JUDGE_TIME_LIMIT,
    source,mode==='CUSTOM'?stdin:JSON.stringify(cases)];
  const key='whilecode_result_'+sha256Text_(JSON.stringify(signature)).slice(0,40);
  try{
    const saved=cache.get(key);
    if(saved){
      const parsed=JSON.parse(saved);
      if(parsed && parsed.verdict && Array.isArray(parsed.details))return parsed;
    }
  }catch(e){/* Cache không khả dụng: vẫn chấm bình thường. */}
  const result=mode==='CUSTOM'?runJudge0Custom_(source,stdin):runWhileCodeCasesFast_(source,cases,mode);
  try{
    const compact=JSON.stringify(result);
    if(compact.length<80000)cache.put(key,compact,600); // 10 phút; chỉ là tối ưu hiệu năng.
  }catch(e){}
  return result;
}

/** Một batch Judge0 duy nhất; điều chỉnh tốc độ lấy kết quả cho WhileCode. */
function runWhileCodeCasesFast_(source,cases,mode){
  if(!cases||!cases.length)throw new Error('Bộ test WhileCode đang trống.');
  const languageId=resolveJudge0CppLanguageId_();
  const submissions=cases.map(c=>({source_code:source,language_id:languageId,stdin:String(c[0]),
    cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,
    memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,
    compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')}));
  const created=judge0Fetch_('/submissions/batch?base64_encoded=false','post',{submissions:submissions});
  if(created.code!==201)throw judge0CreateError_(created.code);
  const tokens=judge0Tokens_(JSON.parse(created.text||'[]'),cases.length);
  if(tokens.length!==cases.length)throw new Error('Judge0 chưa trả đủ token.');
  const endpoint='/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&base64_encoded=false&fields=token,stdout,stderr,compile_output,status,time,memory';
  let completed=null;
  for(let k=0;k<45;k++){
    Utilities.sleep(k<7?450:(k<20?650:850));
    const response=judge0Fetch_(endpoint,'get');
    if(judge0TransientHttp_(response.code)){Utilities.sleep(1000);continue;}
    if(response.code!==200)throw new Error('Không đọc được kết quả Judge0: HTTP '+response.code);
    const arr=(JSON.parse(response.text||'{}').submissions||[]);
    if(arr.length!==tokens.length)continue;
    const ordered=judge0OrderedResults_(tokens,arr);
    if(ordered){completed=ordered;break;}
  }
  if(!completed)throw new Error('Judge0 đang xử lý lâu. Mã nguồn vẫn được lưu; hãy thử lại sau.');
  let passed=0,verdict='ACCEPTED',compileOutput='',stderr='';
  const details=completed.map((r,i)=>{
    const status=Number(r.status&&r.status.id)||0;
    let one=judge0Verdict_(status);
    if(status===3&&normalizeJudgeOutput_(r.stdout)!==normalizeJudgeOutput_(cases[i][1]))one='WRONG_ANSWER';
    if(one==='ACCEPTED')passed++;
    if(verdict==='ACCEPTED'&&one!=='ACCEPTED')verdict=one;
    if(!compileOutput&&r.compile_output)compileOutput=String(r.compile_output);
    if(!stderr&&r.stderr)stderr=String(r.stderr);
    const d={test:i+1,verdict:one,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||''};
    if(mode==='SAMPLE'){d.input=String(cases[i][0]);d.expected=String(cases[i][1]);d.actual=String(r.stdout||'');}
    return d;
  });
  return {verdict,passed,total:cases.length,details,compileOutput,stderr};
}

function apiJudgeResult_(p){const env=assignmentEnv_(p.assignmentId);const student=authenticateStudentById_(p.studentId,p.pinHash);const operationId=limitText_(p.operationId||'',180);if(!operationId)throw new Error('Thiếu mã thao tác chấm.');const rec=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(!rec)return {ok:true,pending:true,operationId,assignmentId:env.id,version:CONFIG.VERSION};return judgePublicForStudent_(rec,String(rec.MODE)!=='SUBMIT',env.id);}


/**
 * Tự dò language_id C++ đang hoạt động trên đúng instance Judge0 đang cấu hình.
 * Ưu tiên GCC mới nhất, sau đó GCC cũ hơn, rồi Clang. Bỏ qua C++ Test và MPI.
 * Nếu CONFIG.JUDGE0_LANGUAGE_ID > 0 thì dùng ID đó nhưng vẫn kiểm tra nó tồn tại.
 */
function resolveJudge0CppLanguageId_(){
  const cache=CacheService.getScriptCache();
  const cacheKey='judge0_cpp_language_id_v2';
  const cached=cache.get(cacheKey);
  if(cached && /^\d+$/.test(cached)) return Number(cached);

  const r=judge0Fetch_('/languages/','get');
  if(r.code!==200) throw new Error('Không đọc được danh sách ngôn ngữ Judge0: HTTP '+r.code+' '+limitText_(r.text,500));
  const langs=JSON.parse(r.text||'[]');
  if(!Array.isArray(langs) || !langs.length) throw new Error('Judge0 trả danh sách ngôn ngữ rỗng.');

  const forced=Number(CONFIG.JUDGE0_LANGUAGE_ID)||0;
  if(forced>0){
    const found=langs.find(x=>Number(x.id)===forced);
    if(!found) throw new Error('JUDGE0_LANGUAGE_ID='+forced+' không tồn tại trên '+CONFIG.JUDGE0_BASE_URL+'. Hãy để 0 để tự dò.');
    cache.put(cacheKey,String(forced),21600);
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
  cache.put(cacheKey,String(id),21600);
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
  const chunkSize=5;
  let allDetails=[],passed=0,verdict='ACCEPTED',compileOutput='',stderr='';
  for(let start=0;start<cases.length;start+=chunkSize){
    const chunk=cases.slice(start,start+chunkSize);
    const part=runJudge0CasesWait_(source,chunk,mode,42,750,assignmentId,problemId);
    (part.details||[]).forEach(d=>{d.test=Number(d.test||0)+start;allDetails.push(d);});
    passed+=Number(part.passed||0);
    if(verdict==='ACCEPTED'&&part.verdict!=='ACCEPTED')verdict=part.verdict;
    if(!compileOutput&&part.compileOutput)compileOutput=part.compileOutput;
    if(!stderr&&part.stderr)stderr=part.stderr;

    // Nếu code không biên dịch thì mọi test sau cũng không thể chạy; dừng để tránh chờ vô ích.
    if(part.verdict==='COMPILE_ERROR'){
      for(let i=start+chunk.length;i<cases.length;i++){
        const d={test:i+1,verdict:'COMPILE_ERROR',status:'Compilation Error',time:'',memory:'',input:String(cases[i][0]),expected:String(cases[i][1]),actual:''};
        allDetails.push(d);
      }
      break;
    }
  }
  return {verdict:verdict,passed:passed,total:cases.length,details:allDetails,compileOutput:compileOutput,stderr:stderr};
}

function runJudge0CustomTeacher_(source,stdin){
  const submission={source_code:source,language_id:resolveJudge0CppLanguageId_(),stdin:String(stdin||''),cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')};
  const create=judge0Fetch_('/submissions?base64_encoded=false&wait=false','post',submission);
  if(create.code!==201)throw judge0CreateError_(create.code);
  const token=(JSON.parse(create.text||'{}')||{}).token;if(!token)throw new Error('Judge0 không trả token chấm bài.');
  let r=null;
  for(let k=0;k<42;k++){
    Utilities.sleep(750);
    const q=judge0Fetch_('/submissions/'+encodeURIComponent(token)+'?base64_encoded=false&fields=stdout,stderr,compile_output,status,time,memory','get');
    if(judge0TransientHttp_(q.code)){Utilities.sleep(1000);continue;}
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    r=JSON.parse(q.text||'{}');if(r&&r.status&&Number(r.status.id)>2)break;r=null;
  }
  if(!r)throw new Error('Judge0 đang bận hoặc hàng đợi quá dài. Hãy thử chạy lại sau ít phút.');
  const statusId=Number(r.status&&r.status.id)||0;let verdict=judge0Verdict_(statusId);
  return {verdict:verdict,passed:verdict==='ACCEPTED'?1:0,total:1,compileOutput:String(r.compile_output||''),stderr:String(r.stderr||''),details:[{test:1,verdict:verdict,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||'',input:String(stdin||''),actual:String(r.stdout||'')}]};
}

function runJudge0CasesWait_(source,cases,mode,maxPolls,pollMs,assignmentId,problemId){
  if(!cases || !cases.length) throw new Error('Bộ test trống.');
  const submissions=cases.map(c=>({
    source_code:source, language_id:resolveJudge0CppLanguageId_(), stdin:String(c[0]),
    cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,
    memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,
    compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')
  }));
  const create=judge0Fetch_('/submissions/batch?base64_encoded=false','post',{submissions:submissions});
  if(create.code!==201)throw judge0CreateError_(create.code);
  const arr=JSON.parse(create.text||'[]');
  const tokens=judge0Tokens_(arr,cases.length);
  if(tokens.length!==cases.length) throw new Error('Judge0 không trả đủ token chấm bài.');

  let results=null;
  maxPolls=Number(maxPolls)||42;pollMs=Number(pollMs)||750;
  for(let k=0;k<maxPolls;k++){
    Utilities.sleep(pollMs);
    const path='/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&base64_encoded=false&fields=token,stdout,stderr,compile_output,status,time,memory';
    const q=judge0Fetch_(path,'get');
    if(judge0TransientHttp_(q.code)){Utilities.sleep(1000);continue;}
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    const obj=JSON.parse(q.text||'{}');
    const rows=obj.submissions||[];
    const ordered=judge0OrderedResults_(tokens,rows);if(ordered){results=ordered;break;}
  }
  if(!results) throw new Error('Judge0 đang bận hoặc hàng đợi quá dài. Hãy thử chạy lại sau ít phút.');

  let passed=0, verdict='ACCEPTED', compileOutput='', stderr='';
  const details=[];
  for(let i=0;i<results.length;i++){
    const r=results[i]||{}, statusId=Number(r.status&&r.status.id)||0;
    let one=judge0Verdict_(statusId);
    if(one==='ACCEPTED'&&!judgeOutputMatches_(r.stdout,cases[i][1],assignmentId,problemId))one='WRONG_ANSWER';
    if(one==='ACCEPTED')passed++;
    if(!compileOutput && r.compile_output) compileOutput=String(r.compile_output);
    if(!stderr && r.stderr) stderr=String(r.stderr);
    if(verdict==='ACCEPTED' && one!=='ACCEPTED') verdict=one;
    const d={test:i+1,verdict:one,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||''};
    if(mode==='SAMPLE') { d.input=String(cases[i][0]); d.expected=String(cases[i][1]); d.actual=String(r.stdout||''); }
    details.push(d);
  }
  return {verdict:verdict,passed:passed,total:cases.length,details:details,compileOutput:compileOutput,stderr:stderr};
}

function runJudge0Custom_(source,stdin,reviewCompilerOptions){
  const submission={source_code:source,language_id:resolveJudge0CppLanguageId_(),stdin:String(stdin||''),cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,compiler_options:String(reviewCompilerOptions||CONFIG.JUDGE0_COMPILER_OPTIONS||'')};
  const create=judge0Fetch_('/submissions?base64_encoded=false&wait=false','post',submission);
  if(create.code!==201)throw judge0CreateError_(create.code);
  const token=(JSON.parse(create.text||'{}')||{}).token;if(!token)throw new Error('Judge0 không trả token chấm bài.');
  let r=null;
  for(let k=0;k<Number(CONFIG.JUDGE_MAX_POLLS||22);k++){
    Utilities.sleep(Number(CONFIG.JUDGE_POLL_MS||650));
    const q=judge0Fetch_('/submissions/'+encodeURIComponent(token)+'?base64_encoded=false&fields=stdout,stderr,compile_output,status,time,memory','get');
    if(judge0TransientHttp_(q.code))continue;
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    r=JSON.parse(q.text||'{}');if(r&&r.status&&Number(r.status.id)>2)break;r=null;
  }
  if(!r)throw new Error('Judge0 xử lý quá lâu. Hãy thử lại sau.');
  const statusId=Number(r.status&&r.status.id)||0;let verdict=judge0Verdict_(statusId);
  return {verdict:verdict,passed:verdict==='ACCEPTED'?1:0,total:1,compileOutput:String(r.compile_output||''),stderr:String(r.stderr||''),details:[{test:1,verdict:verdict,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||'',input:String(stdin||''),actual:String(r.stdout||'')}]};
}

function runJudge0Cases_(source,cases,mode,assignmentId,problemId) {
  if(!cases || !cases.length) throw new Error('Bộ test trống.');
  const submissions=cases.map(c=>({
    source_code:source, language_id:resolveJudge0CppLanguageId_(), stdin:String(c[0]),
    cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,
    memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,
    compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')
  }));
  const create=judge0Fetch_('/submissions/batch?base64_encoded=false','post',{submissions:submissions});
  if(create.code!==201)throw judge0CreateError_(create.code);
  const arr=JSON.parse(create.text||'[]');
  const tokens=judge0Tokens_(arr,cases.length);
  if(tokens.length!==cases.length) throw new Error('Judge0 không trả đủ token chấm bài.');

  let results=null;
  for(let k=0;k<Number(CONFIG.JUDGE_MAX_POLLS||22);k++){
    Utilities.sleep(Number(CONFIG.JUDGE_POLL_MS||650));
    const path='/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&base64_encoded=false&fields=token,stdout,stderr,compile_output,status,time,memory';
    const q=judge0Fetch_(path,'get');
    if(judge0TransientHttp_(q.code))continue;
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    const obj=JSON.parse(q.text||'{}');
    results=judge0OrderedResults_(tokens,obj.submissions||[]);
    if(results)break;
  }
  if(!results) throw new Error('Judge0 xử lý quá lâu. Hãy thử lại sau.');

  let passed=0, verdict='ACCEPTED', compileOutput='', stderr='';
  const details=[];
  for(let i=0;i<results.length;i++){
    const r=results[i]||{}, statusId=Number(r.status&&r.status.id)||0;
    let one=judge0Verdict_(statusId);
    if(one==='ACCEPTED'&&!judgeOutputMatches_(r.stdout,cases[i][1],assignmentId,problemId))one='WRONG_ANSWER';
    if(one==='ACCEPTED')passed++;
    if(!compileOutput && r.compile_output) compileOutput=String(r.compile_output);
    if(!stderr && r.stderr) stderr=String(r.stderr);
    if(verdict==='ACCEPTED' && one!=='ACCEPTED') verdict=one;
    const d={test:i+1,verdict:one,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||''};
    if(mode==='SAMPLE') { d.input=String(cases[i][0]); d.expected=String(cases[i][1]); d.actual=String(r.stdout||''); }
    details.push(d);
  }
  return {verdict:verdict,passed:passed,total:cases.length,details:details,compileOutput:compileOutput,stderr:stderr};
}


function judge0TransientHttp_(code){return [429,500,502,503,504].indexOf(Number(code))>=0;}
function judge0CreateError_(code){return new Error(judge0TransientHttp_(code)?'Judge0 đang không khả dụng (HTTP '+code+'). Mã nguồn đã lưu nếu là bài học sinh; chưa ghi kết quả chấm. Hãy thử lại sau.':'Judge0 không nhận bài: HTTP '+code);}
function judge0Tokens_(arr,count){
  if(!Array.isArray(arr)||arr.length!==count)throw new Error('Judge0 không trả đủ token chấm bài.');
  const tokens=arr.map(x=>String(x&&x.token||''));
  if(tokens.some(t=>!t)||new Set(tokens).size!==count)throw new Error('Judge0 trả token thiếu hoặc trùng.');
  return tokens;
}
function judge0OrderedResults_(tokens,rows){
  if(!Array.isArray(rows)||rows.length!==tokens.length)return null;
  const map=Object.create(null);
  for(const r of rows){
    if(!r||!r.token||Object.prototype.hasOwnProperty.call(map,String(r.token)))return null;
    map[String(r.token)]=r;
  }
  const ordered=tokens.map(t=>map[String(t)]);
  return ordered.every(r=>r&&r.status&&Number(r.status.id)>2)?ordered:null;
}
function judge0Verdict_(id){
  id=Number(id);
  if(id===3)return 'ACCEPTED';
  if(id===4)return 'WRONG_ANSWER';
  if(id===5)return 'TIME_LIMIT';
  if(id===6)return 'COMPILE_ERROR';
  if(id>=7&&id<=12)return 'RUNTIME_ERROR';
  throw new Error('Judge0 lỗi hệ thống hoặc trạng thái không xác định ('+id+'). Chưa ghi kết quả chấm; hãy thử lại sau.');
}

function judge0Fetch_(path,method,body) {
  const base=String(CONFIG.JUDGE0_BASE_URL||'').replace(/\/+$/,'');
  if(!/^https:\/\//.test(base)) throw new Error('JUDGE0_BASE_URL không hợp lệ.');
  const headers={'Content-Type':'application/json'};
  if(CONFIG.JUDGE0_AUTH_HEADER && CONFIG.JUDGE0_AUTH_TOKEN) headers[String(CONFIG.JUDGE0_AUTH_HEADER)]=String(CONFIG.JUDGE0_AUTH_TOKEN);
  if(CONFIG.JUDGE0_RAPIDAPI_KEY) headers['X-RapidAPI-Key']=String(CONFIG.JUDGE0_RAPIDAPI_KEY);
  if(CONFIG.JUDGE0_RAPIDAPI_HOST) headers['X-RapidAPI-Host']=String(CONFIG.JUDGE0_RAPIDAPI_HOST);
  const opt={method:method||'get',headers:headers,muteHttpExceptions:true,followRedirects:true};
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

