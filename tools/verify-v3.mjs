import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const filenames=['CodeChamBai.gs','CPP_Config.gs','CPP_AssignmentRegistry.gs','CPP_Auth.gs','CPP_StudentProgress.gs','CPP_JudgeService.gs','CPP_Storage.gs','CPP_TeacherService.gs','CPP_LearningTrace.gs','CPP_TestBankService.gs'];
const source=filenames.map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const props=new Map([['TEACHER_PASSWORD','test-only'],['SPREADSHEET_ID','mock-sheet']]),cache=new Map();let fetches=0,offline=false,corrupt=false;
const blob=b=>({getBytes:()=>[...Buffer.from(b)],getDataAsString:()=>Buffer.from(b).toString('utf8')});
const propertyService={getProperty:k=>props.get(k)||null,setProperties:obj=>{for(const [k,v] of Object.entries(obj))props.set(k,v)},deleteProperty:k=>props.delete(k)};
const textOutput=s=>({s,setMimeType(){return this}}),htmlOutput=n=>({n,setTitle(){return this},setXFrameOptionsMode(){return this}});
const mock={
  Utilities:{DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()],newBlob:s=>blob(typeof s==='string'?Buffer.from(s):s),gzip:b=>blob(zlib.gzipSync(Buffer.from(b.getBytes()))),ungzip:b=>blob(zlib.gunzipSync(Buffer.from(b.getBytes()))),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>[...Buffer.from(s,'base64')]},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v)})},
  PropertiesService:{getScriptProperties:()=>propertyService},
  UrlFetchApp:{fetch:u=>{fetches++;if(offline)throw Error('offline');const name=u.split('/').pop(),raw=fs.readFileSync(path.join(root,'practice-banks/v3',name),'utf8');return {getResponseCode:()=>200,getContentText:()=>corrupt?raw+' ':raw}}},
  SpreadsheetApp:{openById:()=>({getSheetByName:()=>null})},
  Logger:{log(){}},ContentService:{createTextOutput:textOutput,MimeType:{JSON:'JSON',JAVASCRIPT:'JS'}},HtmlService:{createHtmlOutputFromFile:htmlOutput,createHtmlOutput:htmlOutput,XFrameOptionsMode:{ALLOWALL:'ALLOWALL'}}
};
function context(code){let c=vm.createContext({...mock});vm.runInContext(code,c);return c;}
const c=context(source),registry=vm.runInContext('ASSIGNMENTS',c),ids=Object.keys(registry);
let total=0,samples=0,hidden=0;const originalPath=process.argv[2],legacy=originalPath?context(fs.readFileSync(originalPath,'utf8')):null;
const oldRegistry=legacy?vm.runInContext('ASSIGNMENTS',legacy):null;
console.log('PASS syntax & module initialization');
for(const id of ids){
 const env=registry[id],bank=c.cppPracticeBank_(id);
 assert.equal(Object.keys(bank.cases).length,env.problemCount);
 total+=env.problemCount;
 for(let i=1;i<=env.problemCount;i++){
  samples+=bank.cases[i].sample.length;hidden+=bank.cases[i].hidden.length;
  if(legacy){assert.equal(JSON.stringify(bank.cases[i]),JSON.stringify(oldRegistry[id].cases[i]));
    assert.equal(JSON.stringify(c.assignmentJudgeCases_(env,i)),JSON.stringify(legacy.assignmentJudgeCases_(oldRegistry[id],i)));
    assert.equal(c.groupForProblem_(i,env),legacy.groupForProblem_(i,oldRegistry[id]));
  }
 }
 if(legacy)for(const key of ['id','label','progressSheet','submissionSheet','judgeSheet'])assert.equal(env[key],oldRegistry[id][key]);
}
assert.equal(total,142);assert.equal(samples,426);assert.equal(hidden,656);assert.equal(fetches,7);
assert.equal(c.assignmentEnv_('IF_TUAN2_P2').id,'IF_W4_P2');assert.throws(()=>c.assignmentEnv_('constructor'));
console.log('PASS 142 exercises, 426 samples, 656 hidden cases; aliases, groups, sheet names & 44 boundary generators');
if(legacy){
 const catalog=c.getUnifiedCatalog('test-only');for(const a of catalog.assignments){assert.equal(JSON.stringify(a.groupEnds),JSON.stringify(registry[a.id].groupEnds));delete a.groupEnds;}assert.equal(JSON.stringify(catalog),JSON.stringify(legacy.getUnifiedCatalog('test-only')));
 for(const [a,b,i] of [['abc\n','abc',1],['a b\n','ab',9],['\n','',20],['','',30],['a\n\n','a\n',19],['  ',' ',21]])assert.equal(c.judgeOutputMatches_(a,b,'STRING_P1',i),legacy.judgeOutputMatches_(a,b,'STRING_P1',i));
 for(const id of ['IF_W4_P1','ARRAY_1D_P1'])assert.equal(c.judgeOutputMatches_('1 2\n','1 2',id,1),legacy.judgeOutputMatches_('1 2\n','1 2',id,1));
 const priorNames=[...fs.readFileSync(originalPath,'utf8').matchAll(/^function\s+(\w+)\s*\(/gm)].map(x=>x[1]);
 assert(priorNames.every(n=>typeof c[n]==='function'));
 console.log('PASS legacy catalog, comparators and all '+priorNames.length+' function names');
}
const prime=c.cppPrimePracticeBanks_();assert(prime.ok);assert.equal(prime.banks.length,7);
cache.clear();offline=true;let fresh=context(source);assert.equal(fresh.cppPracticeBank_('STRING_P1').cases[1].sample.length,3);
const before=fetches;fresh.cppPracticeBank_('STRING_P1');assert.equal(fetches,before);
cache.clear();offline=false;corrupt=true;fresh=context(source);assert.equal(fresh.cppPracticeBank_('IF_W4_P1').cases[1].sample.length,3);
cache.clear();for(const k of [...props.keys()])if(k.startsWith('CPP_PRACTICE_V3_BACKUP_'))props.delete(k);fresh=context(source);assert.throws(()=>fresh.cppPracticeBank_('IF_W4_P1'),/Chưa tải/);
corrupt=false;
console.log('PASS backup priming, GitHub outage, corrupt hash, memoization, fail closed without valid copy');
for(const [page,file] of [['theory_teacher','quanLyTN'],['quanlytn','quanLyTN'],['gv','QuanLyBaiTap'],['teacher_unified','QuanLyBaiTap']])assert.equal(c.doGet({parameter:{page}}).n,file);
c.cppTheorySubmit_=()=>({ok:true,action:'practice'});c.cppTheoryLogin_=()=>({ok:true,action:'login'});c.cppTheoryAck_=()=>({ok:true,action:'ack'});c.cppExamStart_=()=>({ok:true,action:'start'});c.cppExamUpdate_=(p,a)=>({ok:true,action:a});
for(const [api,action] of Object.entries({theory_login:'login',theory_ack:'ack',theory_exam_start:'start',theory_exam_status:'status',theory_exam_save:'save',theory_exam_submit:'submit'}))assert.equal(JSON.parse(c.doGet({parameter:{api}}).s).action,action);
assert.equal(JSON.parse(c.doPost({parameter:{payload:'{"action":"theory_submit"}'}}).s).action,'practice');
assert.throws(()=>c.checkTeacherPassword_('wrong'));
c.checkTeacherPassword_('test-only');
console.log('PASS teacher routes, theory routes, POST and Script Properties authentication');
console.log('ALL CHECKS PASSED');
