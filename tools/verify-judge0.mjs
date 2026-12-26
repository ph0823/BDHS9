// No network. Simulate Judge0 at the Apps Script HTTP boundary.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=fs.readdirSync(root).filter(f=>f.endsWith('.gs')).map(f=>fs.readFileSync(root+f,'utf8')).join('\n');
const b64=s=>Buffer.from(s).toString('base64').replace(/.{60}/g,'$&\n');
const cache=new Map(),calls=[],sleep=[];
let handler;
const c=vm.createContext({
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
  Utilities:{base64Encode:s=>Buffer.from(s,'utf8').toString('base64'),base64Decode:s=>Buffer.from(s,'base64'),
    newBlob:b=>({getDataAsString:()=>Buffer.from(b).toString('utf8')}),sleep:x=>sleep.push(x),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},
    computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()]},
  UrlFetchApp:{fetch:(url,opt)=>{
    calls.push([url,opt]);
    const [code,body]=url.endsWith('/languages/')?[200,[{id:url.startsWith('https://backup.test')?99:54,name:'C++ (GCC 12)'}]]:handler(url,opt);
    return {getResponseCode:()=>code,getContentText:()=>JSON.stringify(body)};
  }},Logger:{log(){}}
});
vm.runInContext(source,c);
const cfg=vm.runInContext('CONFIG',c);
const pair=[['a','A'],['b','B']],jobs=[{token:'a'},{token:'b'}];
const row=(token,id=3)=>({token,stdout:b64(token.toUpperCase()),status:{id}});
const ok=[200,{submissions:[row('b'),row('a')]}];
const send=()=>c.runJudge0Cases_('test',pair,'SAMPLE','FOR_P1',1);
const posts=()=>calls.filter(([,o])=>o.method==='post');
function queue(...list){
  calls.length=0;sleep.length=0;
  handler=()=>{assert(list.length,'unexpected HTTP request');return list.shift();};
}
for(const run of [send,()=>c.runWhileCodeCasesFast_('test',pair,'SAMPLE',1),()=>c.runJudge0CasesTeacher_('test',pair,'SAMPLE','FOR_P1',1)]){
  queue([201,jobs],[200,{submissions:[row('b')]}],[200,{submissions:[row('b'),row('a',2)]}],ok);
  const out=run();assert.equal(out.verdict,'ACCEPTED');assert.equal(out.details[0].actual,'A');
  assert.equal(posts().length,1);
}
for(const rows of [[row('a'),row('a')],[row('a'),row('z')],[row('a'),{}],[row('a',13),row('b')]]){
  queue([201,jobs],[200,{submissions:rows}]);assert.throws(send,/Judge0/);
}
queue([201,[jobs[0],jobs[0]]]);assert.throws(send,/token/);
queue([201,jobs],[200,{submissions:[row('a')]}]);
assert.throws(()=>c.runJudge0CasesWait_('x',pair,'SUBMIT',1,1),/đang bận/);
console.log('PASS shuffled, incomplete, pending, missing, duplicate and foreign tokens, internal error and timeout');
queue([429,{}],[201,jobs],[503,{}],[429,{}],ok);
assert.equal(send().passed,2);assert.equal(posts().length,2);
assert(sleep.some(x=>x>=1000));
queue([201,jobs],[503,{}],[503,{}],[503,{}]);assert.throws(send,/đang bận/);assert.equal(posts().length,1);
queue([503,{token:'a'}]);assert.throws(send,/không rõ/);assert.equal(posts().length,1);
queue();handler=()=>{throw Error('transport');};assert.throws(send,/transport/);assert.equal(posts().length,1);
for(const run of [c.runJudge0Custom_,c.runJudge0CustomTeacher_]){
  queue([201,{token:'a'}],[429,{}],[200,row('a')]);assert.equal(run('x','input').details[0].actual,'A');
  queue([201,{token:'a'}],[200,row('b')]);assert.throws(()=>run('x','input'),/token/);
}
console.log('PASS backoff and bounded retries, no resubmit after transport exception, custom teacher and student');
cfg.JUDGE0_BACKUP_URL='https://backup.test';cfg.JUDGE0_AUTH_HEADER='X-Auth-Token';cfg.JUDGE0_AUTH_TOKEN='fake';
queue([503,{}],[503,{}],[503,{}],[201,jobs],ok);
assert.equal(send().passed,2);
assert.equal(JSON.parse(posts().at(-1)[1].payload).submissions[0].language_id,99);
for(const [url,opt] of calls.filter(([u])=>u.startsWith(cfg.JUDGE0_BACKUP_URL)))assert(!opt.headers['X-Auth-Token']);
assert(calls.at(-1)[0].startsWith(cfg.JUDGE0_BACKUP_URL));
queue([201,jobs],[503,{}],[503,{}],[503,{}]);assert.throws(send,/đang bận/);
assert(!calls.some(([u])=>u.startsWith(cfg.JUDGE0_BACKUP_URL)));
for(const code of [502,504,521]){
  queue([code,{}],[201,jobs],ok);assert.equal(send().passed,2);assert.equal(posts().length,2);
  assert(posts()[1][0].startsWith(cfg.JUDGE0_BACKUP_URL));
}
cfg.JUDGE0_BACKUP_URL='';
queue([502,{}]);assert.throws(send,e=>e.down===true&&/đang hỏng/.test(e.message));assert.equal(posts().length,1);
queue([201,jobs],[502,{}],[504,{}],ok);assert.equal(send().passed,2);assert.equal(posts().length,1);
const vi='Kết quả ‘;’ '.repeat(20);
queue([201,{token:'a'}],[200,{token:'a',status:{id:6},stdout:null,compile_output:b64(vi)}]);
const enc=c.runJudge0Custom_('// tiếng Việt','ấ');
assert.equal(enc.compileOutput,vi);assert.equal(enc.details[0].actual,'');
assert(calls.filter(([u])=>u.includes('/submissions')).every(([u])=>u.includes('base64_encoded=true')));
assert.equal(Buffer.from(JSON.parse(posts()[0][1].payload).source_code,'base64').toString(),'// tiếng Việt');
queue([201,{token:'a'}],[200,{token:'a',status:{id:3},stdout:b64(Buffer.from([65,255]))}]);
assert.equal(c.runJudge0Custom_('x','').details[0].actual,'A\ufffd');
console.log('PASS gateway failures use backup without replay, base64 keeps Vietnamese and tolerates invalid bytes');
console.log('PASS opt-in fallback, host-specific language and credentials, tokens pinned to issuing host');
const eight=Array.from({length:8},(_,i)=>({token:'t'+i}));
queue([201,eight],[200,{submissions:eight.map(x=>row(x.token,6))}]);
const err=c.runJudge0Cases_('bad',Array(17).fill(pair[0]),'SUBMIT','FOR_P1',1);
assert.equal(err.details.length,17);assert.equal(err.verdict,'COMPILE_ERROR');assert.equal(posts().length,1);
assert(err.details.every(d=>!('input' in d)&&!('expected' in d)));
assert.equal(err.details[8].skipped,true);
const practice=(sid='a',src='code',mode='SAMPLE',version='1')=>c.studentJudgeRun_({id:'FOR_P1',bankSha256:version},sid,src,1,mode,'',pair);
queue([201,jobs],ok);practice();practice();assert.equal(posts().length,1);
for(const args of [['b'],['a','changed'],['a','code','SAMPLE','2'],['a','code','SUBMIT'],['a','code','SUBMIT']]){
  queue([201,jobs],ok);practice(...args);assert.equal(posts().length,1);
}
console.log('PASS stop on compile failure, hidden detail filtering, cache isolation and fresh grading');
const html=fs.readFileSync(root+'DaySo_ThucHanh.html','utf8');
const button={style:{}};
let polls=0,code,retryPid;
const ui=vm.createContext({currentProblem:2,document:{getElementById:()=>button},getPendingJudge:()=>true,
  resendPendingJudge:pid=>{retryPid=pid;},getClientId:()=>1,ASSIGNMENT_ID:'FOR_P1',errorText:String,
  apiJsonp:async()=>{polls++;return {ok:false,errorCode:code,error:'test'};}});
vm.runInContext(html.slice(html.indexOf('function updatePendingButton('),html.indexOf('function applyJudgeResponse(')),ui);
for(code of ['JUDGE_FAILED','JUDGE_RETRY']){
  polls=0;
  await assert.rejects(ui.pollJudge('op',2,{},36),e=>e.code===code);
  assert.equal(polls,1);
}
ui.updatePendingButton(2,true);button.onclick();assert.equal(retryPid,2);
console.log('PASS browser stops polling on failure and offers recovery for the same operation');
