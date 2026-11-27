
function shortDisplayName_(fullName){
  fullName = String(fullName || '').trim();
  if (!fullName) return '';
  const parts = fullName.split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : fullName;
}

function apiLeaderboard_(p){const env=assignmentEnv_(p.assignmentId);const ss=getSpreadsheet_();const studentSheet=ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);const progressSheet=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);const judgeSheet=ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS);const students=readObjects_(studentSheet,STUDENT_HEADERS).filter(s=>String(s.STATUS||'ACTIVE')!=='DELETED');const progress=readObjects_(progressSheet,PROGRESS_HEADERS);const judges=readObjects_(judgeSheet,JUDGE_HEADERS).filter(j=>String(j.MODE||'')==='SUBMIT');const progressMap={};progress.forEach(r=>{const sid=String(r.STUDENT_ID||''),pid=Number(r.PROBLEM_ID||0);if(sid&&pid>=1&&pid<=assignmentProblemCount_(env))progressMap[sid+'::'+pid]=r;});const judgeMap={};judges.forEach(j=>{const sid=String(j.STUDENT_ID||''),pid=Number(j.PROBLEM_ID||0),key=sid+'::'+pid,prev=judgeMap[key];if(sid&&pid>=1&&pid<=assignmentProblemCount_(env)&&(!prev||String(j.CREATED_AT||'')>String(prev.CREATED_AT||'')))judgeMap[key]=j;});const items=students.map(s=>{const statuses=[];let acceptedCount=0,touchedCount=0,lastAt=String(s.LAST_LOGIN_AT||s.CREATED_AT||'');for(let pid=1;pid<=assignmentProblemCount_(env);pid++){const key=String(s.STUDENT_ID)+'::'+pid,pr=progressMap[key],jg=judgeMap[key];let status='none';if(jg&&String(jg.VERDICT||'')==='ACCEPTED')status='accepted';else if(pr){const st=String(pr.STATUS||'').toUpperCase();if(st==='SUBMITTED')status='submitted';else if(st==='DRAFT'||st==='LOCAL_DRAFT')status='draft';else if(st==='OPENED')status='opened';}if(status!=='none')touchedCount++;if(status==='accepted')acceptedCount++;statuses.push(status);const c1=pr?String(pr.UPDATED_AT||pr.LAST_ACTIVE_AT||pr.SUBMITTED_AT||pr.SAVED_AT||''):'',c2=jg?String(jg.CREATED_AT||''):'';if(c1>lastAt)lastAt=c1;if(c2>lastAt)lastAt=c2;}return {studentId:s.STUDENT_ID||'',className:s.CLASS||'',stt:s.STT||'',name:s.NAME||'',displayName:shortDisplayName_(s.NAME||''),acceptedCount,touchedCount,progressText:acceptedCount+'/'+assignmentProblemCount_(env),lastActiveAt:lastAt,statuses};}).sort((a,b)=>b.acceptedCount-a.acceptedCount||b.touchedCount-a.touchedCount||String(b.lastActiveAt||'').localeCompare(String(a.lastActiveAt||''))||String(a.name||'').localeCompare(String(b.name||''),'vi')).map((x,idx)=>{x.rank=idx+1;return x;});return {ok:true,assignmentId:env.id,totalProblems:assignmentProblemCount_(env),updatedAt:new Date().toISOString(),items};}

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
    compileOutput:r.COMPILE_OUTPUT||'',stderr:r.STDERR||'',createdAt:r.CREATED_AT||'',version:CONFIG.VERSION};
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

