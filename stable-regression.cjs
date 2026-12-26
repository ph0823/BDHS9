const fs=require('fs'),vm=require('vm'),crypto=require('crypto'),assert=require('assert');
const ctx=vm.createContext({console,Utilities:{sleep(){},computeDigest(_,s){return [...crypto.createHash('sha256').update(s).digest()]},DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},getUuid:()=>crypto.randomUUID()},Logger:{log(){}},SpreadsheetApp:{flush(){}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='TEACHER_PASSWORD'?'test-only':(ctx.qaProperties||{})[k]||null})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},CacheService:{getScriptCache:()=>({get(){return null},put(){},remove(){}})}});
for(const p of fs.readdirSync(__dirname).filter(p=>p.endsWith('.gs')))vm.runInContext(fs.readFileSync(__dirname+'/'+p,'utf8'),ctx,{filename:p});
function run(s){return vm.runInContext(s,ctx)}
let total=0;function test(name,fn){fn();total++;console.log('PASS',name)}
test('version',()=>assert.equal(run('CONFIG.VERSION'),'CPP-MODULAR-V3.1.1+THEORY-V2.1'));
test('unordered results',()=>assert.equal(run("JSON.stringify(judge0OrderedResults_(['A','B'],[{token:'B',status:{id:3}},{token:'A',status:{id:3}}]).map(x=>x.token))"),'["A","B"]'));
test('missing/duplicate tokens',()=>{assert.equal(run("judge0OrderedResults_(['A','B'],[{token:'A',status:{id:3}},{token:'A',status:{id:3}}])"),null);assert.throws(()=>run("judge0Tokens_([{token:'A'},{token:'A'}],2)"));});
test('status map / infrastructure error',()=>{assert.equal(run("judge0Verdict_(4)"),'WRONG_ANSWER');assert.equal(run("judge0Verdict_(6)"),'COMPILE_ERROR');assert.throws(()=>run("judge0Verdict_(13)"),/lỗi hệ thống/);assert.throws(()=>run("judge0Verdict_(99)"));});
test('service error does not pretend to grade',()=>assert.match(run("judge0CreateError_(502).message"),/chưa ghi kết quả chấm/));
function profile(props){ctx.qaProperties=props;run('judge0ProfileMemo_=undefined');}
ctx.httpCalls=[];ctx.UrlFetchApp={fetch:(url,opt)=>{ctx.httpCalls.push({url,opt});return {getResponseCode:()=>200,getContentText:()=> '[]'}}};
test('public default sends no credentials',()=>{profile({JUDGE0_RAPIDAPI_KEY:'synthetic'});run("judge0Fetch_('/languages','get')");let r=ctx.httpCalls.pop();assert.equal(r.url,'https://ce.judge0.com/languages');assert.equal(r.opt.headers['X-RapidAPI-Key'],undefined);assert.equal(r.opt.followRedirects,false)});
test('RapidAPI requires explicitly configured key',()=>{profile({JUDGE0_PROFILE:'rapidapi'});assert.throws(()=>run("judge0Fetch_('/languages','get')"),/JUDGE0_RAPIDAPI_KEY/);assert.equal(ctx.httpCalls.length,0)});
test('RapidAPI key only to official host',()=>{profile({JUDGE0_PROFILE:'rapidapi',JUDGE0_RAPIDAPI_KEY:'synthetic'});run("judge0Fetch_('/languages','get')");let r=ctx.httpCalls.pop();assert.equal(r.url,'https://judge0-ce.p.rapidapi.com/languages');assert.equal(r.opt.headers['X-RapidAPI-Key'],'synthetic');assert.equal(r.opt.headers['X-RapidAPI-Host'],'judge0-ce.p.rapidapi.com');assert.equal(r.opt.followRedirects,false)});
test('custom HTTPS explicitly selected and isolated',()=>{profile({JUDGE0_PROFILE:'custom',JUDGE0_CUSTOM_URL:'https://judge.example.test/api/',JUDGE0_CUSTOM_TOKEN:'synthetic',JUDGE0_RAPIDAPI_KEY:'unused'});run("judge0Fetch_('/languages','get')");let r=ctx.httpCalls.pop();assert.equal(r.url,'https://judge.example.test/api/languages');assert.equal(r.opt.headers['X-Auth-Token'],'synthetic');assert.equal(r.opt.headers['X-RapidAPI-Key'],undefined)});
test('reject insecure or credential-bearing custom URL',()=>{for(const url of ['http://judge.example.test','https://name:secret@judge.example.test','https://judge.example.test?token=x']){profile({JUDGE0_PROFILE:'custom',JUDGE0_CUSTOM_URL:url});assert.throws(()=>run("judge0Fetch_('/languages','get')"),/HTTPS/)}assert.equal(ctx.httpCalls.length,0)});
test('reject unknown profile rather than redirect submissions',()=>{profile({JUDGE0_PROFILE:'typo'});assert.throws(()=>run("judge0Fetch_('/languages','get')"),/JUDGE0_PROFILE/);assert.equal(ctx.httpCalls.length,0)});
test('language cache is isolated between endpoints',()=>{let keys=[];ctx.CacheService.getScriptCache=()=>({get(k){keys.push(k);return '54'},put(){}});profile({});run('resolveJudge0CppLanguageId_()');profile({JUDGE0_PROFILE:'rapidapi',JUDGE0_RAPIDAPI_KEY:'synthetic'});run('resolveJudge0CppLanguageId_()');assert.notEqual(keys[0],keys[1]);ctx.CacheService.getScriptCache=()=>({get(){return null},put(){},remove(){}})});
profile({});
let fetches=0;
ctx.responses=[{code:201,text:JSON.stringify([{token:'A'},{token:'B'}])},{code:502,text:''},{code:200,text:JSON.stringify({submissions:[{token:'B',status:{id:3},stdout:'2'},{token:'A',status:{id:3},stdout:'1'}]})}];
run("resolveJudge0CppLanguageId_=()=>54; judge0Fetch_=()=>responses.shift()");
test('student batch retries GET, checks returned tokens',()=>{let r=run("runJudge0Cases_('code',[['','1'],['','2']],'SAMPLE','IF_W4_P1',1)");assert.equal(r.passed,2);assert.equal(r.verdict,'ACCEPTED');assert.equal(ctx.responses.length,0)});
ctx.responses=[{code:201,text:JSON.stringify([{token:'A'}])},{code:200,text:JSON.stringify({submissions:[{token:'A',status:{id:13}}]})}];
test('internal error rejects instead of runtime verdict',()=>assert.throws(()=>run("runJudge0Cases_('code',[['','1']],'SUBMIT','IF_W4_P1',1)"),/lỗi hệ thống/));
ctx.responses=[{code:502,text:'bad gateway'}];
test('POST 502 fails without retry',()=>assert.throws(()=>run("runJudge0Cases_('code',[['','1']],'SUBMIT','IF_W4_P1',1)"),/502/));
// In-memory sheet mock: only synthetic data.
class Sheet{
 constructor(name,headers=[],width=26){this.name=name;this.rows=headers.length?[headers.slice()]:[];this.width=width;this.writes=0;}
 getLastRow(){return this.rows.length}getLastColumn(){return Math.max(0,...this.rows.map(r=>r.length))}getMaxColumns(){return this.width}
 insertColumnsAfter(_,n){this.width+=n;return this}setFrozenRows(){return this}
 appendRow(row){this.rows.push(Array.from(row));this.writes++;return this}
 getRange(r,c,n=1,m=1){if(c+m-1>this.width)throw Error('range too wide');let sh=this;return {getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>sh.rows[r+i-1]?.[c+j-1]??'')),setValues(v){for(let i=0;i<n;i++){let row=sh.rows[r+i-1]??(sh.rows[r+i-1]=[]);for(let j=0;j<m;j++)row[c+j-1]=v[i][j];}sh.writes++;return this},setValue(v){return this.setValues([[v]])},setFontWeight(){return this},createTextFinder(value){return {matchEntireCell(){return this},matchCase(){return this},useRegularExpression(){return this},findAll(){let out=[];for(let i=r;i<r+n;i++)if(String(sh.rows[i-1]?.[c-1]??'')===String(value))out.push({getRow:()=>i});return out},findNext(){return this.findAll()[0]||null}}}}}}
class Book{constructor(){this.sheets={}}getSheetByName(n){return this.sheets[n]||null}insertSheet(n){return this.sheets[n]=new Sheet(n)}}
ctx.book=new Book();
ctx.bad=new Sheet('bad',['A','','WRONG']);
ctx.book.sheets.bad=ctx.bad;
test('schema mismatch causes no write',()=>{assert.throws(()=>run("ensureSheet_(book,'bad',['A','B','C'])"));assert.equal(ctx.bad.writes,0)});
ctx.short=new Sheet('short',['A'],1);ctx.book.sheets.short=ctx.short;
test('append-only column expansion',()=>{run("ensureSheet_(book,'short',['A','B','C'])");assert.equal(ctx.short.width,3);assert.deepEqual(ctx.short.rows[0],['A','B','C'])});
run("getSpreadsheet_=()=>book;const QA_PIN='a'.repeat(64);const QA_ID=registerStudent_({className:'QA_TEST',stt:'1',name:'QA synthetic',pinHash:QA_PIN}).studentId;const QA_SRC='#include <iostream>\\nint main(){std::cout<<1;}';const QA_BASE={assignmentId:'IF_W4_P1',studentId:QA_ID,pinHash:QA_PIN,problemId:1,sourceCode:QA_SRC,clientId:'qa'};");
test('register duplicate same account',()=>assert.equal(run("registerStudent_({className:'QA_TEST',stt:'1',name:'QA synthetic',pinHash:QA_PIN}).studentId===QA_ID"),true));
test('save and resume source',()=>{run("studentActionCore_({...QA_BASE,action:'save',operationId:'save1'})");assert.equal(run("apiProblem_(QA_BASE).sourceCode===QA_SRC"),true);assert.equal(run("apiResume_(QA_BASE).progress.length"),1)});
test('save idempotent, rejects reuse',()=>{assert.equal(run("studentActionCore_({...QA_BASE,action:'save',operationId:'save1'}).duplicate"),true);assert.throws(()=>run("studentActionCore_({...QA_BASE,action:'save',operationId:'save1',sourceCode:QA_SRC+'x'})"))});
test('submission durable idempotence',()=>{assert.equal(run("studentActionCore_({...QA_BASE,action:'submit',operationId:'sub1'}).attempt"),1);assert.equal(run("studentActionCore_({...QA_BASE,action:'submit',operationId:'sub1'}).duplicate"),true);assert.equal(run("readObjects_(book.getSheetByName('SubmissionsV2'),SUBMISSION_HEADERS).length"),1)});
test('teacher review + feedback',()=>{run("saveTeacherReview('test-only',makeProgressKey_(QA_ID,1),'QA note',true,false,'IF_W4_P1');saveStudentFeedback('test-only',makeProgressKey_(QA_ID,1),'QA feedback','IF_W4_P1')");assert.equal(run("apiProblem_(QA_BASE).teacherFeedback"),'QA feedback');assert.equal(run("getDashboard('test-only','IF_W4_P1').items[0].reviewFlag"),true)});
test('teacher detail uses submitted result, not later custom',()=>{run("const QA_ENV=assignmentEnv_('IF_W4_P1');const QA_J=ensureSheet_(book,QA_ENV.judgeSheet,JUDGE_HEADERS);QA_J.appendRow(objectToRow_(JUDGE_HEADERS,{JUDGE_ID:'j1',STUDENT_ID:QA_ID,PROBLEM_ID:1,MODE:'SUBMIT',VERDICT:'WRONG_ANSWER',PASSED:1,TOTAL:2,CREATED_AT:'2026-01-01'}));QA_J.appendRow(objectToRow_(JUDGE_HEADERS,{JUDGE_ID:'j2',STUDENT_ID:QA_ID,PROBLEM_ID:1,MODE:'CUSTOM',VERDICT:'ACCEPTED',PASSED:1,TOTAL:1,CREATED_AT:'2026-01-02'}))");assert.equal(run("getDetail('test-only',makeProgressKey_(QA_ID,1),'IF_W4_P1').latest.judgeVerdict"),'WRONG_ANSWER');assert.equal(run("getDashboard('test-only','IF_W4_P1').items[0].judgeVerdict"),'WRONG_ANSWER')});
test('teacher wrong password rejected',()=>assert.throws(()=>run("getDashboard('bad','IF_W4_P1')")));
test('judge submit and failure preserve source, no fake grades, dedup',()=>{
  run("effectiveJudgeCases_=()=>[['','1']];runJudge0Cases_=()=>({verdict:'ACCEPTED',passed:1,total:1,details:[{test:1,verdict:'ACCEPTED'}]});");
  let r=run("runJudgeAction_({...QA_BASE,action:'judge_submit',operationId:'judge1'})");
  assert.equal(r.verdict,'ACCEPTED');
  assert.equal(run("runJudgeAction_({...QA_BASE,action:'judge_submit',operationId:'judge1'}).verdict"),'ACCEPTED');
  const n=run("readObjects_(QA_J,JUDGE_HEADERS).length");
  run("runJudge0Cases_=()=>{throw judge0CreateError_(502)}");
  assert.throws(()=>run("runJudgeAction_({...QA_BASE,sourceCode:QA_SRC+' // new',action:'judge_submit',operationId:'judge2'})"),/502/);
  assert.equal(run("readObjects_(QA_J,JUDGE_HEADERS).length"),n);
  assert.equal(run("apiProblem_(QA_BASE).sourceCode===QA_SRC+' // new'"),true);
});
console.log('TOTAL',total);
