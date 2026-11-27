// ===== Online Judge (Judge0) =====
function runJudgeAction_(payload) {
  if(!CONFIG.JUDGE0_ENABLED)throw new Error('Online Judge chưa được bật trong Code.gs.');const env=assignmentEnv_(payload.assignmentId);const student=authenticateStudentById_(payload.studentId,payload.pinHash);const problemId=parseInt(payload.problemId,10);if(!(problemId>=1&&problemId<=assignmentProblemCount_(env)))throw new Error('Mã bài không hợp lệ.');const actionName=String(payload.action||'').toLowerCase();const mode=actionName==='judge_submit'?'SUBMIT':(actionName==='judge_custom'?'CUSTOM':'SAMPLE');const operationId=limitText_(payload.operationId||'',180);if(!operationId)throw new Error('Thiếu mã thao tác chấm.');const source=String(payload.sourceCode||'');if(source.trim().length<20)throw new Error('Mã nguồn quá ngắn hoặc đang trống.');if(source.length>CONFIG.MAX_SOURCE_CHARS)throw new Error('Mã nguồn quá dài.');judgeRateLimit_(student.STUDENT_ID+'|'+env.id,mode);
  const existing=findJudgeByOperation_(student.STUDENT_ID,operationId,env);if(existing)return judgePublicForStudent_(existing,mode!=='SUBMIT',env.id);
  studentActionCore_({action:'save',assignmentId:env.id,studentId:student.STUDENT_ID,pinHash:payload.pinHash,problemId,sourceCode:source,clientId:payload.clientId||'',operationId:operationId+'-save'});
  const def=env.cases[problemId];if(!def)throw new Error('Chưa cấu hình bộ test cho bài này.');
  let result;
  if(env.id==='WHILE_CODE_P1'){
    // Chỉ WhileCode: dùng lại kết quả cho cùng mã nguồn, đề và dữ liệu; không phải biên dịch lại 3/10 lần.
    result=runWhileCodeCachedJudge_(source,def,mode,problemId,payload.customInput);
  }else if(mode==='CUSTOM'){
    const customInput=String(payload.customInput==null?'':payload.customInput);
    if(customInput.length>12000)throw new Error('Dữ liệu tự thử quá dài.');
    result=runJudge0Custom_(source,customInput);
  }else{
    result=runJudge0Cases_(source,mode==='SUBMIT'&&env.id==='FOR_P1'?def.sample.concat(def.hidden):(mode==='SUBMIT'?def.hidden:def.sample),mode);
  }
  let attempt=0,progressStatus='DRAFT',submittedAt='';if(mode==='SUBMIT'){const sub=studentActionCore_({action:'submit',assignmentId:env.id,studentId:student.STUDENT_ID,pinHash:payload.pinHash,problemId,sourceCode:source,clientId:payload.clientId||'',operationId:operationId+'-submit'});attempt=Number(sub.attempt)||0;progressStatus=sub.status||'SUBMITTED';submittedAt=sub.submittedAt||'';}
  const now=new Date().toISOString();const rec={JUDGE_ID:Utilities.getUuid(),OPERATION_ID:operationId,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,PROBLEM_ID:problemId,MODE:mode,ATTEMPT:attempt,VERDICT:result.verdict,PASSED:result.passed,TOTAL:result.total,DETAILS_JSON:JSON.stringify(result.details||[]),COMPILE_OUTPUT:limitText_(result.compileOutput||'',12000),STDERR:limitText_(result.stderr||'',12000),CREATED_AT:now,SOURCE_HASH:sha256Text_(source)};ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS).appendRow(objectToRow_(JUDGE_HEADERS,rec));const out=judgePublicForStudent_(rec,mode!=='SUBMIT',env.id);out.status=progressStatus;out.attempt=attempt;out.submittedAt=submittedAt;out.updatedAt=now;out.assignmentId=env.id;return out;
}

/**
 * WhileCode Fast Judge: cache kết quả CHỈ khi mã nguồn + bộ test + mode giống hệt.
 * CacheService là bộ nhớ đệm có thể hết hạn/bị thu hồi, không dùng làm nguồn dữ liệu điểm.
 * Mỗi lần nộp vẫn tạo bản ghi Judge riêng với operationId mới trong runJudgeAction_.
 * Không thay đổi cơ chế chấm/tiến độ của IF, FOR hoặc While Quest.
 */
function runWhileCodeCachedJudge_(source,def,mode,problemId,customInput){
  const stdin=String(customInput==null?'':customInput);
  if(mode==='CUSTOM' && stdin.length>12000)throw new Error('Dữ liệu tự thử quá dài.');
  const cases=mode==='SAMPLE'?def.sample:(mode==='SUBMIT'?def.sample.concat(def.hidden):null);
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
  if(created.code!==201)throw new Error('Judge0 không nhận bài WhileCode: HTTP '+created.code+' '+limitText_(created.text,300));
  const tokens=JSON.parse(created.text||'[]').map(x=>x&&x.token).filter(Boolean);
  if(tokens.length!==cases.length)throw new Error('Judge0 chưa trả đủ token.');
  const endpoint='/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&base64_encoded=false&fields=token,stdout,stderr,compile_output,status,time,memory';
  let completed=null;
  for(let k=0;k<45;k++){
    Utilities.sleep(k<7?450:(k<20?650:850));
    const response=judge0Fetch_(endpoint,'get');
    if(response.code===429||response.code===503){Utilities.sleep(1000);continue;}
    if(response.code!==200)throw new Error('Không đọc được kết quả Judge0: HTTP '+response.code);
    const arr=(JSON.parse(response.text||'{}').submissions||[]);
    if(arr.length!==tokens.length)continue;
    const map={};arr.forEach((x,i)=>{if(x&&x.token)map[String(x.token)]=x; else if(x)map[String(tokens[i])]=x;});
    const ordered=tokens.map(t=>map[String(t)]||null);
    if(ordered.every(x=>x&&x.status&&Number(x.status.id)>2)){completed=ordered;break;}
  }
  if(!completed)throw new Error('Judge0 đang xử lý lâu. Mã nguồn vẫn được lưu; hãy thử lại sau.');
  let passed=0,verdict='ACCEPTED',compileOutput='',stderr='';
  const details=completed.map((r,i)=>{
    const status=Number(r.status&&r.status.id)||0;
    let one=status===3?'ACCEPTED':(status===6?'COMPILE_ERROR':(status===5?'TIME_LIMIT':'RUNTIME_ERROR'));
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
function runJudge0CasesTeacher_(source,cases,mode){
  if(!cases||!cases.length)throw new Error('Bộ test trống.');
  const chunkSize=5;
  let allDetails=[],passed=0,verdict='ACCEPTED',compileOutput='',stderr='';
  for(let start=0;start<cases.length;start+=chunkSize){
    const chunk=cases.slice(start,start+chunkSize);
    const part=runJudge0CasesWait_(source,chunk,mode,42,750);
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
  if(create.code!==201) throw new Error('Judge0 không nhận bài: HTTP '+create.code+' '+limitText_(create.text,500));
  const token=(JSON.parse(create.text||'{}')||{}).token;if(!token)throw new Error('Judge0 không trả token chấm bài.');
  let r=null;
  for(let k=0;k<42;k++){
    Utilities.sleep(750);
    const q=judge0Fetch_('/submissions/'+encodeURIComponent(token)+'?base64_encoded=false&fields=stdout,stderr,compile_output,status,time,memory','get');
    if(q.code===429||q.code===503){Utilities.sleep(1000);continue;}
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    r=JSON.parse(q.text||'{}');if(r&&r.status&&Number(r.status.id)>2)break;r=null;
  }
  if(!r)throw new Error('Judge0 đang bận hoặc hàng đợi quá dài. Hãy thử chạy lại sau ít phút.');
  const statusId=Number(r.status&&r.status.id)||0;let verdict='ACCEPTED';
  if(statusId===6)verdict='COMPILE_ERROR';else if(statusId===5)verdict='TIME_LIMIT';else if(statusId!==3)verdict='RUNTIME_ERROR';
  return {verdict:verdict,passed:verdict==='ACCEPTED'?1:0,total:1,compileOutput:String(r.compile_output||''),stderr:String(r.stderr||''),details:[{test:1,verdict:verdict,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||'',input:String(stdin||''),actual:String(r.stdout||'')}]};
}

function runJudge0CasesWait_(source,cases,mode,maxPolls,pollMs){
  if(!cases || !cases.length) throw new Error('Bộ test trống.');
  const submissions=cases.map(c=>({
    source_code:source, language_id:resolveJudge0CppLanguageId_(), stdin:String(c[0]),
    cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,
    memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,
    compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')
  }));
  const create=judge0Fetch_('/submissions/batch?base64_encoded=false','post',{submissions:submissions});
  if(create.code!==201) throw new Error('Judge0 không nhận bài: HTTP '+create.code+' '+limitText_(create.text,500));
  const arr=JSON.parse(create.text||'[]');
  const tokens=arr.map(x=>x&&x.token).filter(Boolean);
  if(tokens.length!==cases.length) throw new Error('Judge0 không trả đủ token chấm bài.');

  let results=null;
  maxPolls=Number(maxPolls)||42;pollMs=Number(pollMs)||750;
  for(let k=0;k<maxPolls;k++){
    Utilities.sleep(pollMs);
    const path='/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&base64_encoded=false&fields=token,stdout,stderr,compile_output,status,time,memory';
    const q=judge0Fetch_(path,'get');
    if(q.code===429||q.code===503){Utilities.sleep(1000);continue;}
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    const obj=JSON.parse(q.text||'{}');
    const rows=obj.submissions||[];
    if(rows.length===tokens.length && rows.every(x=>x&&x.status&&Number(x.status.id)>2)){results=rows;break;}
  }
  if(!results) throw new Error('Judge0 đang bận hoặc hàng đợi quá dài. Hãy thử chạy lại sau ít phút.');

  let passed=0, verdict='ACCEPTED', compileOutput='', stderr='';
  const details=[];
  for(let i=0;i<results.length;i++){
    const r=results[i]||{}, statusId=Number(r.status&&r.status.id)||0;
    let one='ACCEPTED';
    if(statusId===6) one='COMPILE_ERROR';
    else if(statusId===5) one='TIME_LIMIT';
    else if(statusId!==3) one='RUNTIME_ERROR';
    else if(normalizeJudgeOutput_(r.stdout)!==normalizeJudgeOutput_(cases[i][1])) one='WRONG_ANSWER';
    else passed++;
    if(!compileOutput && r.compile_output) compileOutput=String(r.compile_output);
    if(!stderr && r.stderr) stderr=String(r.stderr);
    if(verdict==='ACCEPTED' && one!=='ACCEPTED') verdict=one;
    const d={test:i+1,verdict:one,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||''};
    if(mode==='SAMPLE') { d.input=String(cases[i][0]); d.expected=String(cases[i][1]); d.actual=String(r.stdout||''); }
    details.push(d);
  }
  return {verdict:verdict,passed:passed,total:cases.length,details:details,compileOutput:compileOutput,stderr:stderr};
}

function runJudge0Custom_(source,stdin){
  const submission={source_code:source,language_id:resolveJudge0CppLanguageId_(),stdin:String(stdin||''),cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')};
  const create=judge0Fetch_('/submissions?base64_encoded=false&wait=false','post',submission);
  if(create.code!==201) throw new Error('Judge0 không nhận bài: HTTP '+create.code+' '+limitText_(create.text,500));
  const token=(JSON.parse(create.text||'{}')||{}).token;if(!token)throw new Error('Judge0 không trả token chấm bài.');
  let r=null;
  for(let k=0;k<Number(CONFIG.JUDGE_MAX_POLLS||22);k++){
    Utilities.sleep(Number(CONFIG.JUDGE_POLL_MS||650));
    const q=judge0Fetch_('/submissions/'+encodeURIComponent(token)+'?base64_encoded=false&fields=stdout,stderr,compile_output,status,time,memory','get');
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    r=JSON.parse(q.text||'{}');if(r&&r.status&&Number(r.status.id)>2)break;r=null;
  }
  if(!r)throw new Error('Judge0 xử lý quá lâu. Hãy thử lại sau.');
  const statusId=Number(r.status&&r.status.id)||0;let verdict='ACCEPTED';
  if(statusId===6)verdict='COMPILE_ERROR';else if(statusId===5)verdict='TIME_LIMIT';else if(statusId!==3)verdict='RUNTIME_ERROR';
  return {verdict:verdict,passed:verdict==='ACCEPTED'?1:0,total:1,compileOutput:String(r.compile_output||''),stderr:String(r.stderr||''),details:[{test:1,verdict:verdict,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||'',input:String(stdin||''),actual:String(r.stdout||'')}]};
}

function runJudge0Cases_(source,cases,mode) {
  if(!cases || !cases.length) throw new Error('Bộ test trống.');
  const submissions=cases.map(c=>({
    source_code:source, language_id:resolveJudge0CppLanguageId_(), stdin:String(c[0]),
    cpu_time_limit:Number(CONFIG.JUDGE_TIME_LIMIT)||2,
    memory_limit:Number(CONFIG.JUDGE_MEMORY_LIMIT)||128000,
    compiler_options:String(CONFIG.JUDGE0_COMPILER_OPTIONS||'')
  }));
  const create=judge0Fetch_('/submissions/batch?base64_encoded=false','post',{submissions:submissions});
  if(create.code!==201) throw new Error('Judge0 không nhận bài: HTTP '+create.code+' '+limitText_(create.text,500));
  const arr=JSON.parse(create.text||'[]');
  const tokens=arr.map(x=>x&&x.token).filter(Boolean);
  if(tokens.length!==cases.length) throw new Error('Judge0 không trả đủ token chấm bài.');

  let results=null;
  for(let k=0;k<Number(CONFIG.JUDGE_MAX_POLLS||22);k++){
    Utilities.sleep(Number(CONFIG.JUDGE_POLL_MS||650));
    const path='/submissions/batch?tokens='+encodeURIComponent(tokens.join(','))+'&base64_encoded=false&fields=token,stdout,stderr,compile_output,status,time,memory';
    const q=judge0Fetch_(path,'get');
    if(q.code!==200) throw new Error('Không đọc được kết quả Judge0: HTTP '+q.code);
    const obj=JSON.parse(q.text||'{}');
    results=obj.submissions||[];
    if(results.length===tokens.length && results.every(x=>x&&x.status&&Number(x.status.id)>2)) break;
    results=null;
  }
  if(!results) throw new Error('Judge0 xử lý quá lâu. Hãy thử lại sau.');

  let passed=0, verdict='ACCEPTED', compileOutput='', stderr='';
  const details=[];
  for(let i=0;i<results.length;i++){
    const r=results[i]||{}, statusId=Number(r.status&&r.status.id)||0;
    let one='ACCEPTED';
    if(statusId===6) one='COMPILE_ERROR';
    else if(statusId===5) one='TIME_LIMIT';
    else if(statusId!==3) one='RUNTIME_ERROR';
    else if(normalizeJudgeOutput_(r.stdout)!==normalizeJudgeOutput_(cases[i][1])) one='WRONG_ANSWER';
    else passed++;
    if(!compileOutput && r.compile_output) compileOutput=String(r.compile_output);
    if(!stderr && r.stderr) stderr=String(r.stderr);
    if(verdict==='ACCEPTED' && one!=='ACCEPTED') verdict=one;
    const d={test:i+1,verdict:one,status:(r.status&&r.status.description)||'',time:r.time||'',memory:r.memory||''};
    if(mode==='SAMPLE') { d.input=String(cases[i][0]); d.expected=String(cases[i][1]); d.actual=String(r.stdout||''); }
    details.push(d);
  }
  return {verdict:verdict,passed:passed,total:cases.length,details:details,compileOutput:compileOutput,stderr:stderr};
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

function normalizeJudgeOutput_(s){
  return String(s==null?'':s).replace(/\r\n?/g,'\n').split('\n').map(x=>x.replace(/[ \t]+$/g,'')).join('\n').trim();
}

function findJudgeByOperation_(studentId,operationId,env){env=env||assignmentEnv_();const sh=ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS);const rows=readObjects_(sh,JUDGE_HEADERS);return rows.find(x=>String(x.STUDENT_ID)===String(studentId)&&String(x.OPERATION_ID)===String(operationId))||null;}


