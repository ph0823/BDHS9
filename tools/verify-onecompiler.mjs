// No network. OneCompiler responses follow the shapes in its public API documentation.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=fs.readdirSync(root).filter(f=>f.endsWith('.gs')).map(f=>fs.readFileSync(root+f,'utf8')).join('\n');
const cache=new Map(),b64=s=>Buffer.from(s).toString('base64');
let key='secret',calls=[],oc,judge0Code=201;
const c=vm.createContext({Logger:{log(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='ONECOMPILER_API_KEY'?key:null})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
  Utilities:{sleep(){},DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],
    base64Encode:b64,base64Decode:s=>Buffer.from(s,'base64'),newBlob:b=>({getDataAsString:()=>b.toString('utf8')})},
  UrlFetchApp:{fetch:(url,opt)=>{
    calls.push([url,opt]);let code=200,body;
    if(url.includes('onecompiler')){const r=oc(JSON.parse(opt.payload));if(r instanceof Error)throw r;[code,body]=r;}
    else if(url.endsWith('/languages/'))body=[{id:105,name:'C++ (GCC 14.1.0)'}];
    else if(opt.method==='post'){code=judge0Code;const s=JSON.parse(opt.payload).submissions;body=s?s.map((_,i)=>({token:'t'+i})):{token:'t0'};}
    else{const row=t=>({token:t,status:{id:3},stdout:b64('J')});body=url.includes('/batch')?{submissions:new URL(url).searchParams.get('tokens').split(',').map(row)}:row('t0');}
    return {getResponseCode:()=>code,getContentText:()=>typeof body==='string'?body:JSON.stringify(body)};
  }}});
vm.runInContext(source,c);
const ok=(stdout,x={})=>({status:'success',exception:null,stdout,stderr:null,executionTime:9,...x});
const pair=[['a','A'],['b','B']],J=[['a','J'],['b','J']];
const run=(cases=pair)=>c.runJudge0Cases_('code',cases,'SAMPLE','FOR_P1',1);
const reset=f=>{oc=f;calls=[];cache.clear();judge0Code=201;};
const used=s=>calls.filter(([u])=>u.includes(s)).length;

reset(q=>[200,q.stdin.map(s=>ok(s.toUpperCase(),{stdin:s}))]);
let r=run();assert.equal(r.verdict,'ACCEPTED');assert.equal(r.passed,2);assert.equal(used('judge0'),0);
const [,opt]=calls[0];assert.equal(opt.headers['X-API-Key'],'secret');
assert.equal(JSON.stringify(JSON.parse(opt.payload)),JSON.stringify({language:'cpp',stdin:['a','b'],files:[{name:'main.cpp',content:'code'}]}));
reset(q=>[200,q.stdin.map(()=>ok('wrong'))]);assert.equal(run().verdict,'WRONG_ANSWER');
reset(q=>[200,ok(q.stdin)]);assert.equal(c.runJudge0Custom_('code','hi').details[0].actual,'hi');
console.log('PASS OneCompiler primary: batch, single, request format, wrong answer');

const gcc='main.cpp:3:5: error: expected ‘;’';
for(const body of [q=>q.stdin.map(()=>ok(null,{stderr:gcc})),()=>ok(null,{exception:gcc}),q=>q.stdin.map(()=>ok('',{exception:'Compilation failed',stderr:gcc}))]){
  reset(q=>[200,body(q)]);r=run();assert.equal(r.verdict,'COMPILE_ERROR');assert(r.compileOutput.includes(gcc));assert.equal(r.total,2);assert.equal(used('judge0'),0);
}
const one=x=>{reset(()=>[200,ok('7',x)]);return c.runJudge0Custom_('code','');};
r=one({stderr:"main.cpp:3:5: warning: no return"});assert.equal(r.verdict,'ACCEPTED');assert(r.compileOutput.includes('warning'));assert.equal(r.stderr,'');
assert.equal(one({exception:'Execution timed out'}).verdict,'TIME_LIMIT');
assert.equal(one({exception:'Timeout'}).verdict,'TIME_LIMIT');
assert.equal(one({executionTime:9000}).verdict,'TIME_LIMIT');
assert.equal(one({stderr:'Segmentation fault (core dumped)'}).verdict,'RUNTIME_ERROR');
assert.equal(one({exception:'exit code 139'}).verdict,'RUNTIME_ERROR');
console.log('PASS compile errors, warnings, time limit and runtime errors');

for(const bad of [()=>[200,{status:'success',error:'E001: operation timed out'}],()=>[500,'<html>'],()=>[200,'not json'],()=>[200,[]],
  ()=>[200,[ok('A')]],()=>[200,[ok('A',{stdin:'b'}),ok('B',{stdin:'a'})]],()=>[200,[ok('A'),null]],()=>new Error('transport')]){
  reset(bad);r=run(J);assert.equal(r.verdict,'ACCEPTED');assert.equal(used('onecompiler'),1);assert(used('judge0')>0);assert(!cache.has(c.oneCompilerPauseKey_()));
}
for(const bad of [[200,{status:'failed',error:'E002: API quota exceeded'}],[200,{status:'failed',error:'E003: invalid access_token'}],[429,{}]]){
  reset(()=>bad);run(J);run(J);assert.equal(used('onecompiler'),1);
}
for(const [,o] of calls.filter(([u])=>u.includes('judge0')))assert(!JSON.stringify(o).includes('secret'));
reset(()=>{throw Error('must not be called');});r=run([['x'.repeat(600000),'J'],['x'.repeat(600000),'J']]);assert.equal(r.passed,2);
let n=0;reset(q=>n++?[500,'']:[200,q.stdin.map(()=>ok('J'))]);r=run(Array(17).fill(['a','J']));assert.equal(r.passed,17);assert.equal(used('onecompiler'),2);
reset(()=>[200,{status:'success',error:'E001: operation timed out'}]);judge0Code=502;assert.throws(()=>run(),e=>e.slow===true&&e.down===true);
console.log('PASS fallback to Judge0 on unclear answers, quota pause, later chunk failure, key never sent to Judge0');

reset(()=>{throw Error('must not be called');});c.runJudge0Custom_('code','','-Wall');assert(used('judge0')>0);
key='';run(J);assert.equal(used('onecompiler'),0);
console.log('PASS custom compiler options and missing key use Judge0 only');
