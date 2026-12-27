import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const files=fs.readdirSync(root).filter(f=>f.endsWith('.gs'));
const source=files.map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const banks=Object.fromEntries(fs.readdirSync(path.join(root,'practice-banks/v3')).filter(f=>f!=='manifest.json').map(f=>[f.replace('.json',''),JSON.parse(fs.readFileSync(path.join(root,'practice-banks/v3',f),'utf8'))]));
const copy=x=>JSON.parse(JSON.stringify(x));
let locked=false,uuid=0,judgeRuns=0,failJudgeAppend=false,failProgressWrite=false;
const sheets=new Map(),cache=new Map(),student={STUDENT_ID:'S-test',CLASS:'9A1',STT:'4',NAME:'Nguyễn Test',PIN_HASH:'a'.repeat(64),STATUS:'ACTIVE'};
const mock={Utilities:{getUuid:()=>String(++uuid),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()]},LockService:{getScriptLock:()=>({waitLock(){assert(!locked,'nested lock');locked=true;},releaseLock(){locked=false;}})},SpreadsheetApp:{flush(){}},CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})}};
function context(){const c=vm.createContext({...mock});vm.runInContext(source,c);return c;}
const c=context();
const reg=vm.runInContext('ASSIGNMENTS',c),prog=vm.runInContext('PROGRESS_HEADERS',c),subs=vm.runInContext('SUBMISSION_HEADERS',c),judges=vm.runInContext('JUDGE_HEADERS',c);
function sheet(name,headers){if(!sheets.has(name))sheets.set(name,{name,headers,rows:[],appendRow(row){if(failJudgeAppend&&name.startsWith('JudgeResults')){failJudgeAppend=false;throw Error('write fail');}this.rows.push(copy(row));},getRange(row,col,n,m){return {getValues:()=>[copy(this.rows[row-2]||[])],createTextFinder:v=>({matchEntireCell(){return this},matchCase(){return this},useRegularExpression(){return this},findAll:()=>this.rows.map((r,i)=>String(r[col-1])===v?{getRow:()=>i+2}:null).filter(Boolean)})}},getLastRow(){return this.rows.length+1;}});return sheets.get(name);}
c.getSpreadsheet_=()=>({getSheetByName:()=>null});c.ensureSheet_=(_,name,h)=>sheet(name,h);
c.authenticateStudentById_=()=>student;c.touchStudent_=()=>{};c.checkTeacherPassword_=()=>{};c.cppPracticeBank_=id=>banks[id];
c.findRowByKey_=(sh,key)=>{const i=sh.rows.findIndex(r=>String(r[0])===key);return i<0?0:i+2};
c.writeProgressRecord_=(sh,i,r)=>{if(failProgressWrite){failProgressWrite=false;throw Error('progress write fail');}const a=copy(c.objectToRow_(prog,r));if(i)sh.rows[i-2]=a;else sh.rows.push(a);};
c.judgeRateLimit_=()=>{};
c.runJudge0Cases_=(_source,cases)=>{judgeRuns++;return {server:'OneCompiler',verdict:'ACCEPTED',passed:cases.length,total:cases.length,details:cases.map((_,i)=>({test:i+1,verdict:'ACCEPTED'}))}};
c.runJudge0Custom_=()=>{judgeRuns++;return {verdict:'ACCEPTED',passed:1,total:1,details:[]}};
const src='#include <iostream>\nint main(){return 0;}';
const base={assignmentId:'IF_W4_P1',studentId:'S-test',pinHash:student.PIN_HASH,problemId:1,sourceCode:src,clientId:'x'};
const submit={...base,action:'submit',operationId:'direct-1'};
assert.equal(c.studentActionCore_(submit).attempt,1);
assert.equal(c.studentActionCore_(submit).attempt,1);
c.studentActionCore_({...submit,operationId:'direct-2'});
assert.equal(c.studentActionCore_(submit).attempt,1);
assert.equal(sheet(reg.IF_W4_P1.submissionSheet,subs).rows.length,2);
assert.throws(()=>c.studentActionCore_({...submit,sourceCode:src+'//different'}),/Mã thao tác/);
failProgressWrite=true;const interrupted={...submit,operationId:'interrupted'};
assert.throws(()=>c.studentActionCore_(interrupted),/progress write fail/);
assert.equal(c.studentActionCore_(interrupted).attempt,3);
assert.equal(sheet(reg.IF_W4_P1.submissionSheet,subs).rows.length,3);
console.log('PASS durable submit replay, conflict, recovery after partial write');
const version=()=>c.apiProblem_(base).savedAt;
const save={...base,baseServerSavedAt:version(),action:'save',operationId:'save-a'};
c.studentActionCore_(save);c.studentActionCore_({...save,sourceCode:src+'//new',operationId:'save-b'});c.studentActionCore_(save);
assert.equal(sheet(reg.IF_W4_P1.progressSheet,prog).rows[0][prog.indexOf('SOURCE_CODE')],src+'//new');
assert.notEqual(version(),save.baseServerSavedAt);
for(const action of ['save','submit']){
  for(const stamp of [undefined,'',save.baseServerSavedAt]){
    const stale={...save,action,operationId:'late-'+action,baseServerSavedAt:stamp};
    assert.equal(c.studentActionCore_(stale).conflict,true);
    assert.equal(c.apiProblem_(base).sourceCode,src+'//new');
  }
}
const lateJudge={...save,action:'judge_submit',operationId:'late-judge'};
assert.equal(c.runJudgeAction_(lateJudge).conflict,true);
assert.equal(c.apiJudgeResult_(lateJudge).errorCode,'JUDGE_FAILED');
assert.equal(judgeRuns,0);
assert.equal(c.apiProblem_(base).sourceCode,src+'//new');
console.log('PASS delayed save, replay, missing base, stale direct submit and stale judge');
const oj={...base,baseServerSavedAt:version(),action:'judge_submit',operationId:'judge-1'};
assert.equal(c.runJudgeAction_(oj).attempt,4);
assert.equal(c.runJudgeAction_(oj).attempt,4);assert.equal(judgeRuns,1);
assert.throws(()=>c.runJudgeAction_({...oj,problemId:2}),/Mã thao tác/);
const oj2={...oj,operationId:'judge-2'};failJudgeAppend=true;
assert.throws(()=>c.runJudgeAction_(oj2),/write fail/);
assert.equal(c.apiJudgeResult_(oj2).errorCode,'JUDGE_RETRY');
const beforeRecovery=judgeRuns;
assert.equal(c.runJudgeAction_(oj2).attempt,5);
assert.equal(judgeRuns,beforeRecovery);
assert.equal(c.apiJudgeResult_(oj2).verdict,'ACCEPTED');assert.equal(c.apiJudgeResult_(oj2).server,'OneCompiler');
assert.equal(judges.at(-1),'JUDGE_SERVER');assert.equal(sheet(reg.IF_W4_P1.judgeSheet,judges).rows.at(-1)[judges.length-1],'OneCompiler');
assert.equal(c.judgePublicForTeacher_({MODE:'SAMPLE'},'IF_W4_P1').server,'');
assert.equal(sheet(reg.IF_W4_P1.submissionSheet,subs).rows.length,5);
assert.equal(sheet(reg.IF_W4_P1.judgeSheet,judges).rows.length,2);
const oj3={...oj,operationId:'judge-3'},originalRunner=c.runJudge0Cases_;
c.runJudge0Cases_=(source,cases)=>{
  assert.equal(c.runJudgeAction_(oj3).pending,true);
  c.studentActionCore_({...base,action:'save',baseServerSavedAt:version(),sourceCode:src+'//edited while judging',operationId:'newer-draft'});
  return originalRunner(source,cases);
};
assert.equal(c.runJudgeAction_(oj3).attempt,6);
c.runJudge0Cases_=originalRunner;
assert.equal(sheet(reg.IF_W4_P1.progressSheet,prog).rows[0][prog.indexOf('SOURCE_CODE')],src+'//edited while judging');
assert.equal(sheet(reg.IF_W4_P1.submissionSheet,subs).rows.length,6);
assert.equal(sheet(reg.IF_W4_P1.judgeSheet,judges).rows.length,3);
const busy={...oj,baseServerSavedAt:version(),sourceCode:c.apiProblem_(base).sourceCode,operationId:'busy'};
c.runJudge0Cases_=()=>{throw c.judgeBusyError_();};
assert.throws(()=>c.runJudgeAction_(busy),/đang bận/);
assert.equal(c.apiJudgeResult_(busy).errorCode,'JUDGE_FAILED');
assert.equal(c.apiJudgeResult_(busy).pending,false);
assert.equal(sheet(reg.IF_W4_P1.submissionSheet,subs).rows.length,6);
assert.equal(sheet(reg.IF_W4_P1.judgeSheet,judges).rows.length,3);
c.runJudge0Cases_=originalRunner;
console.log('PASS busy service reported without recording a grade or attempt');
console.log('PASS concurrent same request lease and newer draft preservation');
console.log('PASS judge replay and recovery after JudgeResults write failure');
for(const id of Object.keys(reg)){const env=reg[id];for(let pid=1;pid<=env.problemCount;pid++){const cases=c.effectiveJudgeCases_(env,pid,'SUBMIT');const def=c.assignmentJudgeCases_(env,pid);assert.equal(cases.length,def.hidden.length+(env.submitIncludesSamples?def.sample.length:0));for(let k=0;k<cases.length;k++){let pair=cases[k],ev=c.aiEvidence_({PROBLEM_ID:pid},{DETAILS_JSON:JSON.stringify([{test:k+1,verdict:'WRONG_ANSWER'}]),BANK_SHA256:env.bankSha256},env,{}).judge.failedTests[0];assert(ev.available);assert.equal(ev.input,pair[0].slice(0,2000));assert.equal(ev.expected,pair[1].slice(0,2000));}}}
assert(!c.judgeSourceMatches_({SOURCE_CODE:src},{SOURCE_HASH:c.sha256Text_(src+'x')},reg.FOR_P1));
assert(!c.judgeSourceMatches_({SOURCE_CODE:src},{SOURCE_HASH:c.sha256Text_(src),BANK_SHA256:'old'},reg.FOR_P1));
assert.deepEqual(copy(c.aiAnonymousEvidence_({key:'test',student:'name',className:'class',problemId:1})),{problemId:1});
console.log('PASS every effective test (including generated strings), stale source/bank, anonymous evidence');
const big=c.compactJudgeDetails_([{test:1,verdict:'WRONG_ANSWER',actual:'"'.repeat(100000),input:'x'.repeat(100000),expected:'y'.repeat(100000)}]);assert(JSON.stringify(big).length<=44000);assert(big[0].truncated);
c.cppPracticeBank_=()=>{throw Error('offline');};
c.runJudge0CustomTeacher_=()=>({verdict:'ACCEPTED'});
assert.equal(c.teacherRunCode('x','STRING_P1',1,src,'custom','1').verdict,'ACCEPTED');
assert.equal(c.runJudgeAction_({...base,baseServerSavedAt:version(),action:'judge_custom',operationId:'custom-1',customInput:'3'}).verdict,'ACCEPTED');
const cat=c.getUnifiedCatalog('x');assert.equal(cat.assignments.length,7);for(const a of cat.assignments)assert.equal(JSON.stringify(a.groupEnds),JSON.stringify(reg[a.id].groupEnds));assert.equal(cat.assignments.filter(a=>a.bankUnavailable).length,2);
assert.throws(()=>c.assertStudentActive_({STATUS:'LOCKED'}),/khóa/);assert.throws(()=>c.assertStudentActive_({STATUS:'DELETED'}),/khóa/);
console.log('PASS output bounds, custom offline, partial catalog and locked profiles');
for(let i=0;i<20;i++){let order=[...files].sort(()=>Math.random()-.5);vm.runInNewContext(order.map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n'),{});}
for(const f of fs.readdirSync(root).filter(f=>f.endsWith('.html'))){for(const m of fs.readFileSync(path.join(root,f),'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(m[2].trim()&&!/type=["'](?:application\/json|module)/i.test(m[1]))new vm.Script(m[2],{filename:f});}}
console.log('PASS 11 Apps Script files in 20 load orders, all three inline HTML scripts');
// Official quiz: use the real finalizer, with a one-question snapshot.
const id='cpp_1234567890',now=Date.now();
const exam={studentId:student.STUDENT_ID,assignmentId:vm.runInContext('CPP_THEORY_ID',c),requestId:id,selected:'[1]',revision:11,baseRevision:10};
const row=[id,student.STUDENT_ID,'session',now,now+60000,'[{"answer":1}]','[0]',10,'ACTIVE','9A','4','Test'];
let writes=0;
c.cppExamSheet_=()=>({getRange:(_,col)=>({setValue:v=>{row[col-1]=v;},setValues:()=>{writes++;}})});
c.cppExamRows_=()=>[{r:row,row:2}];
c.cppTheoryFind_=()=>null;
for(const action of ['save','submit']){
  for(const patch of [{revision:9},{revision:10},{baseRevision:9},{baseRevision:undefined}]){
    const reply=c.cppExamUpdate_({...exam,...patch},action);
    assert.equal(reply.conflict,true);
    assert.equal(reply.items[0].q.answer,undefined);
    assert.equal(row[8],'ACTIVE');assert.equal(row[6],'[0]');assert.equal(writes,0);
  }
}
assert.equal(c.cppExamUpdate_(exam,'save').revision,11);
assert.equal(c.cppExamUpdate_(exam,'save').revision,11);
assert.equal(writes,1);
assert.equal(c.cppExamUpdate_(exam,'submit').score,10);
assert.equal(row[8],'DONE');
Object.assign(row,{4:now-1,6:'[0]',7:10,8:'ACTIVE'});
assert.equal(c.cppExamUpdate_(exam,'submit').score,0);
assert.equal(row[8],'DONE');assert.equal(writes,1);
console.log('PASS official exam conflicts, idempotent save, submit and deadline');
console.log('ALL V3.1 CHECKS PASSED');
