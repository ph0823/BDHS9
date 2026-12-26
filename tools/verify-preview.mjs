// No network. Teacher preview must use the student judging path and never touch Sheets.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=fs.readdirSync(root).filter(f=>f.endsWith('.gs')).map(f=>fs.readFileSync(root+f,'utf8')).join('\n');
const bank=JSON.parse(fs.readFileSync(root+'practice-banks/v3/STRING_P1.json','utf8')),cache=new Map();
const c=vm.createContext({Logger:{log(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='TEACHER_PASSWORD'?'dung':null})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
  Utilities:{DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()]},
  SpreadsheetApp:new Proxy({},{get(){throw Error('Sheets touched');}})});
vm.runInContext(source,c);
c.getSpreadsheet_=()=>{throw Error('Sheets touched');};c.cppPracticeBank_=()=>bank;
let runs=[],fail=null;
c.judgeExecute_=(src,inputs)=>{runs.push(inputs);if(fail)throw fail;return inputs.map(s=>({status:{id:3},stdout:String(s.replace(/\n$/,'').length),stderr:'',compile_output:''}));};
const token='b'.repeat(64);let n=0;
const base=()=>({studentId:'PREVIEW_STRING_P1',pinHash:token,assignmentId:'STRING_P1',problemId:1,operationId:'op'+(++n),sourceCode:'int main(){return 0;} // code'});
const free=()=>{for(const k of cache.keys())if(k.startsWith('oj_rl_'))cache.delete(k);};
const poll=p=>c.apiJudgeResult_(p);

let p={...base(),action:'judge_sample'};assert.equal(poll(p).pending,true);
assert.throws(()=>c.runJudgeAction_(p),/mật khẩu/);assert.equal(poll(p).errorCode,'PREVIEW_AUTH');assert.equal(runs.length,0);
p={...base(),action:'judge_sample',previewPassword:'sai'};assert.throws(()=>c.runJudgeAction_(p));assert.equal(poll(p).errorCode,'PREVIEW_AUTH');assert.equal(runs.length,0);
p={...base(),action:'judge_sample',previewPassword:'dung'};c.runJudgeAction_(p);
let r=poll(p);assert.equal(r.verdict,'ACCEPTED');assert.equal(r.total,bank.cases[1].sample.length);assert('input' in r.details[0]);
console.log('PASS teacher password required once, sample run returns full details');
free();p={...base(),action:'judge_submit'};c.runJudgeAction_(p);r=poll(p);
assert.equal(r.total,c.effectiveJudgeCases_(c.assignmentEnv_('STRING_P1'),1,'SUBMIT').length);assert.equal(r.status,'SUBMITTED');
assert(r.details.every(d=>!('input' in d)&&!('expected' in d)&&!('actual' in d)));
const before=runs.length;c.runJudgeAction_(p);assert.equal(runs.length,before);
free();p={...base(),action:'judge_custom',customInput:'abcd'};c.runJudgeAction_(p);assert.equal(poll(p).details[0].actual,'4');
assert.equal(poll({...p,pinHash:'c'.repeat(64)}).pending,true);
console.log('PASS submit hides hidden tests, same operation runs once, result needs the session token');
p={...base(),action:'judge_custom'};assert.throws(()=>c.runJudgeAction_(p));assert.match(poll(p).error,/quá nhanh/);
free();fail=Object.assign(Error('x'),{down:true});p={...base(),action:'judge_submit'};assert.throws(()=>c.runJudgeAction_(p));assert.match(poll(p).error,/chưa chấm điểm/);assert.equal(poll(p).errorCode,'JUDGE_FAILED');
for(let i=0;i<9;i++)assert.throws(()=>c.runJudgeAction_({...base(),pinHash:'d'.repeat(64),action:'judge_sample',previewPassword:'sai'}));
p={...base(),pinHash:'d'.repeat(64),action:'judge_sample',previewPassword:'dung'};assert.throws(()=>c.runJudgeAction_(p),/quá nhiều lần/);
console.log('PASS rate limit, service failure message, password attempts limited, Sheets never touched');
