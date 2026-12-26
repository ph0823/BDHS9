// No network. Fake OnlineCompiler.io follows its public documentation, including the 64 KB output cap.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=fs.readdirSync(root).filter(f=>f.endsWith('.gs')).map(f=>fs.readFileSync(root+f,'utf8')).join('\n');
const b64=s=>Buffer.from(s).toString('base64'),unb64=s=>Buffer.from(s||'','base64').toString();
const cache=new Map(),OC='api.onlinecompiler.io/api/judge0',FULL='run-code-sync',J0='ce.judge0.com';
let keys={ONLINECOMPILER_API_KEY:'secret'},calls=[],program,over,jobs=new Map(),seq=0;
const c=vm.createContext({Logger:{log(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>keys[k]||null})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
  Utilities:{sleep(){},DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],
    base64Encode:b64,base64Decode:s=>[...Buffer.from(s,'base64')],newBlob:b=>({getDataAsString:()=>Buffer.from(b).toString('utf8')})},
  UrlFetchApp:{fetch:(url,opt)=>{
    const body=opt.payload&&JSON.parse(opt.payload),online=url.includes(OC);
    calls.push({url,opt,body});
    const reply=(code,data)=>({getResponseCode:()=>code,getContentText:()=>typeof data==='string'?data:JSON.stringify(data)});
    const o=over&&over(url,opt,body);if(o)return reply(...o);
    if(url.includes(FULL)){
      const r=program(body.input),out=Buffer.from(r.stdout||'');
      return reply(200,{output:'',error:r.stderr||'',exit_code:r.exit||0,time:'0.1',memory:'9',files_truncated:false,
        files:[{name:'oj-stdout.txt',size:out.length,content_base64:out.toString('base64')}]});
    }
    if(url.endsWith('/languages/'))return reply(200,[{id:105,name:'C++ (GCC 14.1.0)'}]);
    if(opt.method==='post')return reply(201,[].concat(body.submissions||body).map(s=>{
      const r=program(unb64(s.stdin)),token='t'+(++seq);
      jobs.set(token,{token,status:{id:r.id||3},stdout:b64(online?Buffer.from(r.stdout||'').subarray(0,65536):r.stdout||''),
        stderr:b64(r.stderr||''),compile_output:b64(r.compile||'')});
      return {token};
    }).slice(0,body.submissions?undefined:1).reduce((a,x)=>body.submissions?[...(a||[]),x]:x,null));
    const batch=new URL(url).searchParams.get('tokens');
    return reply(200,batch?{submissions:batch.split(',').map(t=>jobs.get(t))}:jobs.get(url.match(/submissions\/([^?]+)/)[1]));
  }}});
vm.runInContext(source,c);
const used=s=>calls.filter(x=>x.url.includes(s)&&x.opt.method==='post').length;
const reset=(p,o)=>{program=p;over=o;calls=[];cache.clear();};
const run=(cases,id='STRING_P1')=>c.runJudge0Cases_('code',cases,'SUBMIT',id,1);
const echo=s=>({stdout:s});

reset(echo);let r=run([['a','a'],['b','x']]);
assert.equal(r.passed,1);assert.equal(r.verdict,'WRONG_ANSWER');assert.equal(used(J0),0);assert.equal(used(OC),1);
const post=calls.find(x=>x.opt.method==='post');
assert.equal(post.opt.headers['X-Auth-Token'],'secret');
assert(post.body.submissions.every(s=>s.compiler_options===''&&s.language_id===105&&s.cpu_time_limit===2));
reset(()=>({stdout:'7',stderr:'code.cc:3:5: warning: unused'}));
r=c.runJudge0Custom_('code','');assert.equal(r.verdict,'ACCEPTED');assert(r.compileOutput.startsWith('main.cpp:3:5'));assert.equal(r.stderr,'');
reset(()=>({id:6,compile:'code.cc:3:5: error: x'}));assert.equal(run([['a','a']]).verdict,'COMPILE_ERROR');assert.equal(used(J0),0);
reset(()=>({id:5}));assert.equal(run([['a','a']]).verdict,'TIME_LIMIT');
reset(()=>({id:11,stderr:'code.cc:3:5: warning: x\nterminate called'}));assert.equal(run([['a','a']]).verdict,'RUNTIME_ERROR');
console.log('PASS primary provider: request format, verdicts, warnings, no compiler options');

const big='x'.repeat(100000);
reset(echo);r=run([['a','a'],[big,big]]);assert.equal(r.passed,2);assert.equal(used(FULL),1);assert.equal(used(J0),0);
const full=calls.find(x=>x.url.includes(FULL));
assert.equal(full.opt.headers.Authorization,'secret');assert.equal(full.body.code,'code');assert.equal(full.body.files.length,1);
reset(s=>({stdout:s.slice(0,-1)+'y'}));assert.equal(run([[big,big]]).verdict,'WRONG_ANSWER');assert.equal(used(FULL),1);
reset(()=>({stdout:'z'.repeat(90000)}));assert.equal(run([[big,big]]).verdict,'WRONG_ANSWER');assert.equal(used(FULL)+used(J0),0);
const vn='é'.repeat(50000);reset(echo);assert.equal(run([[vn,vn]]).passed,1);assert.equal(used(FULL),1);
reset(echo);assert.equal(run([[big,big]],'FOR_P1').passed,1);assert.equal(used(FULL),1);
const edge='x'.repeat(65536);reset(echo);assert.equal(run([[edge,edge]]).passed,1);
reset(echo);r=c.runJudge0Custom_('code',big);assert(r.details[0].actual.includes('lược bớt'));
for(const bad of [[429,{error:'busy'}],[200,{exit_code:0,files:[]}],[200,{exit_code:-1,files:[]}],[200,{exit_code:0,files:[{name:'oj-stdout.txt',size:9,content_base64:b64('xx')}]}],[200,'<html>']]){
  reset(echo,u=>u.includes(FULL)?bad:null);assert.equal(run([['a','a'],[big,big]]).passed,2);assert.equal(used(J0),1);
}
reset(echo,u=>u.includes(FULL)?[429,{}]:u.includes(J0)?[502,'']:null);assert.throws(()=>run([[big,big]]),e=>e.down===true);
for(const [exit,v] of [[124,'TIME_LIMIT'],[139,'RUNTIME_ERROR']]){
  reset(echo,u=>u.includes(FULL)?[200,{exit_code:exit,files:[]}]:null);assert.equal(run([[big,big]]).verdict,v);
}
console.log('PASS 64 KB cap: full output rerun, sure mismatch, Judge0 fallback, never graded on cut output');

for(const code of [429,500,502,503,422]){
  reset(echo,u=>u.includes(OC)?[code,{error:'x'}]:null);assert.equal(run([['a','a']]).passed,1);assert.equal(used(J0),1);assert(!cache.has(c.onlineCompilerPauseKey_()));
}
for(const code of [403,404]){
  reset(echo,u=>u.includes(OC)?[code,{error:'key'}]:null);run([['a','a']]);run([['a','a']]);assert.equal(used(OC),1);assert.equal(used(J0),2);
}
for(const x of calls.filter(x=>x.url.includes(J0)))assert(!JSON.stringify(x).includes('secret'));
assert(calls.filter(x=>x.url.includes(J0)&&x.body).every(x=>x.body.submissions[0].compiler_options==='-std=c++17 -O2'));
reset(echo,u=>u.includes(OC)?[429,{}]:u.includes(J0)?[502,'']:null);assert.throws(()=>run([['a','a']]),e=>e.busy===true&&!e.down);
reset(echo);c.runJudge0Custom_('code','','-Wall');assert.equal(used(OC),0);assert.equal(used(J0),1);
keys={};reset(echo);assert.equal(run([['a','a']]).passed,1);assert.equal(used(OC),0);
console.log('PASS Judge0 fallback, key pause, key never sent to Judge0, no key keeps Judge0 only');
