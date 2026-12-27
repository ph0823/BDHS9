// No network. Fake OneCompiler compiles with the local g++ and answers in its documented shape,
// including unhelpful answers the documentation does not rule out. Needs g++ (x86-64 Linux).
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const source=fs.readdirSync(root).filter(f=>f.endsWith('.gs')).map(f=>fs.readFileSync(root+f,'utf8')).join('\n');
const b64=s=>Buffer.from(s).toString('base64');
const cache=new Map(),props={ONECOMPILER_API_KEY:'secret'},dir=fs.mkdtempSync(os.tmpdir()+'/oc-');
process.on('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
let calls=[],oc,j0=201,flags=['-std=gnu++17','-O2'],bins=new Map();
function real(q){
  const src=q.files[0].content.replace(/OJX[0-9a-f]{32}/g,'OJXN');
  const nonce=q.files[0].content.match(/OJX[0-9a-f]{32}/)[0],key=crypto.createHash('md5').update(src+flags).digest('hex');
  let b=bins.get(key);
  if(!b){
    fs.writeFileSync(dir+'/main.cpp',q.files[0].content);
    const g=spawnSync('g++',['-I',dir,...flags,'main.cpp','-o',key],{cwd:dir,env:{...process.env,LC_ALL:'C'}});
    b={ok:g.status===0,log:g.stderr.toString(),nonce};bins.set(key,b);
  }
  const swap=s=>s.split(b.nonce).join(nonce);
  const one=stdin=>{
    if(!b.ok)return {status:'success',exception:null,stdout:null,stderr:swap(b.log),executionTime:0,stdin};
    const t=Date.now(),x=spawnSync(dir+'/'+key,{input:stdin,timeout:6000,maxBuffer:1e8});
    const late=x.error&&x.error.code==='ETIMEDOUT';
    return {status:'success',exception:late?'Timeout':null,stdout:swap(x.stdout.toString()),stderr:b.log||x.stderr.toString()||null,executionTime:Date.now()-t,memoryUsed:9,stdin};
  };
  return Array.isArray(q.stdin)?q.stdin.map(one):one(q.stdin);
}
// Precompiled header: only for speed, g++ ignores it when the flags do not match.
fs.mkdirSync(dir+'/bits');fs.writeFileSync(dir+'/all.h','#include <bits/stdc++.h>\n');
assert.equal(spawnSync('g++',[...flags,'-x','c++-header',dir+'/all.h','-o',dir+'/bits/stdc++.h.gch']).status,0,'g++ is required');
const c=vm.createContext({Logger:{log(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v;},deleteProperty:k=>{delete props[k];}})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
  Utilities:{sleep(){},getUuid:()=>crypto.randomUUID(),DigestAlgorithm:{},Charset:{},computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],
    base64Encode:b64,base64Decode:s=>Buffer.from(s,'base64'),newBlob:b=>({getDataAsString:()=>b.toString('utf8')})},
  UrlFetchApp:{fetch:(url,opt)=>{
    calls.push([url,opt]);let code=200,body;
    if(url.includes('onecompiler')){const r=oc(JSON.parse(opt.payload));if(r instanceof Error)throw r;[code,body]=r;}
    else if(url.endsWith('/languages/'))body=[{id:105,name:'C++ (GCC 14.1.0)'}];
    else if(opt.method==='post'){code=j0;const s=JSON.parse(opt.payload).submissions;body=s?s.map((_,i)=>({token:'t'+i})):{token:'t0'};}
    else{const row=t=>({token:t,status:{id:3},stdout:b64('J')});body=url.includes('/batch')?{submissions:new URL(url).searchParams.get('tokens').split(',').map(row)}:row('t0');}
    return {getResponseCode:()=>code,getContentText:()=>typeof body==='string'?body:JSON.stringify(body)};
  }}});
vm.runInContext(source,c);
const good=q=>[200,real(q)],edit=f=>q=>{const r=real(q);return [200,Array.isArray(r)?f(r):f([r])[0]];};
const reset=(f=good)=>{oc=f;calls=[];cache.clear();j0=201;};
const used=s=>calls.filter(([u])=>u.includes(s)).length;
const H='#include <bits/stdc++.h>\nusing namespace std;\n';
const run=(code,cases,id='STRING_P1')=>c.runJudge0Cases_(code,cases,'SAMPLE',id,1);
const custom=(code,x='')=>c.runJudge0Custom_(code,x);
const J=[['a','J'],['b','J']],copy=H+'int main(){string s;getline(cin,s);cout<<s;}';

// Never used before the self-test passes with this key.
reset();assert.equal(run(copy,J).server,'Judge0 (ce.judge0.com)');assert.equal(used('onecompiler'),0);
reset();let t=c.testOneCompilerConnection();assert.equal(t.ok,true,JSON.stringify(t));assert.equal(used('judge0'),0);
const verified=props.ONECOMPILER_VERIFIED;
reset(edit(r=>r.map(x=>({...x,stdout:x.stdout&&x.stdout.slice(0,65536)}))));assert.equal(c.testOneCompilerConnection().ok,false);assert(!props.ONECOMPILER_VERIFIED);
props.ONECOMPILER_VERIFIED=verified;props.ONECOMPILER_API_KEY='other';assert.equal(c.oneCompilerReady_(),false);props.ONECOMPILER_API_KEY='secret';
console.log('PASS used only after its own self-test passes with the current key');

reset();let r=run(copy,[['a','a'],['b','x'],['','']]);
assert.deepEqual([...r.details].map(d=>d.verdict).slice(0,2),['ACCEPTED','WRONG_ANSWER']);assert.equal(r.server,'OneCompiler');assert.equal(used('judge0'),0);
assert.equal(calls[0][1].headers['X-API-Key'],'secret');
// Programs that could collide with the appended guard.
for(const [name,code] of Object.entries({
  macros:H+'#define int long long\n#define for(x) if(0)\nsigned main(){int a;cin>>a;cout<<a*a;}',
  globals:'#include <iostream>\nint ojx,flush_,on,n;\nint main(){std::cin>>n;std::cout<<n*n;}',
  cstdio:'#include <stdio.h>\nint main(){int n;scanf("%d",&n);printf("%d",n*n);}',
  fast:H+'int main(){ios::sync_with_stdio(false);cin.tie(nullptr);int n;cin>>n;cout<<n*n;exit(0);}',
  destructor:H+'struct T{int v=0;~T(){cout<<v;}} t;int main(){cin>>t.v;t.v*=t.v;}',
  letters:H+'#define n 100\n#define s second\n#define b begin()\n#define v vector<int>\n#define d double\n#define k 3\n#define x first\n#define m 5\n#define t 9\nint main(){int q;cin>>q;cout<<q*q;}',
  comment:H+'int main(){int n;cin>>n;cout<<n*n;} // cuối'})){
  reset();r=run(code,[['7','49']]);assert.equal(r.verdict,'ACCEPTED',name+JSON.stringify(r));assert.equal(r.server,'OneCompiler',name);assert.equal(r.details[0].actual,'49');
}
reset();assert.equal(custom(H+'int main(){cout<<"  a \\n\\n";}').details[0].actual,'  a \n\n');
reset(edit(x=>x.map(y=>({...y,stdout:y.stdout.trim()}))));assert.equal(custom(H+'int main(){cout<<"  a \\n\\n";}').details[0].actual,'  a \n\n');
console.log('PASS exact output with real g++, student macros and globals do not interfere');

const verdict=(code,f)=>{reset(f);const x=custom(code);return used('judge0')?'JUDGE0':x.verdict;};
assert.equal(verdict(H+'int main(){cout<<1}'),'COMPILE_ERROR');
reset();r=custom(H+'int main(){cout<<1}');assert(r.compileOutput.includes('main.cpp:3:'));assert(!/ojx|OJX/.test(r.compileOutput));
assert.equal(verdict(H+'int main(){cout<<1;'),'JUDGE0'); // error only past the student's last line
assert.equal(verdict(H+'int f();int main(){return f();}'),'COMPILE_ERROR');
assert.equal(verdict(H+'int main(){cout<<7;return 1;}'),'RUNTIME_ERROR');
assert.equal(verdict(H+'int main(){cout<<7<<endl;volatile int*p=0;*p=1;}'),'RUNTIME_ERROR');
assert.equal(verdict(H+'int main(){volatile int z=0;cout<<7<<endl<<7/z;}'),'RUNTIME_ERROR');
assert.equal(verdict(H+'int main(){vector<int>a;cout<<a.at(3);}'),'RUNTIME_ERROR');
assert.equal(verdict(H+'int main(){cout<<7<<endl;_exit(0);}'),'JUDGE0');
const spin=ms=>H+`int main(){while(clock()<${ms}L*CLOCKS_PER_SEC/1000);cout<<7;}`;
assert.equal(verdict(spin(200)),'ACCEPTED');assert.equal(verdict(spin(2500)),'JUDGE0');
assert.equal(verdict(H+'int main(){volatile int x=1;while(x);}'),'TIME_LIMIT');
flags=['-std=gnu++14'];assert.equal(verdict(copy),'JUDGE0');flags=['-std=gnu++20'];assert.equal(verdict(copy),'JUDGE0');flags=['-std=gnu++17','-O2'];
flags.push('-Wall');reset();r=custom(H+'int f(int a){if(a>9)return 1;}\nint main(){cout<<7;}');assert.equal(r.verdict,'ACCEPTED');assert(r.compileOutput.includes('warning'));assert(!/ojx/.test(r.compileOutput));flags.pop();
console.log('PASS silent crash, exit code, CPU time, C++ standard and compile errors decided on evidence only');

const many=[['1','1'],['12','12']];
for(const bad of [
  edit(x=>[x[1],x[0]]),edit(x=>x.map(({stdin,...y})=>y)),edit(x=>x.slice(1)),edit(x=>x.map(y=>({...y,stdout:y.stdout.slice(0,20)}))),
  edit(x=>x.map(y=>({...y,exception:'something'}))),()=>[200,{status:'success',error:'E001: operation timed out'}],()=>[500,'<html>'],()=>[200,'x'],()=>[200,[]],
  ()=>[200,[{status:'success',stdout:'1',stdin:'1'},{status:'success',stdout:'12',stdin:'12'}]],()=>new Error('transport')]){
  reset(bad);r=run(copy,J);assert.equal(r.verdict,'ACCEPTED');assert.equal(r.server,'Judge0 (ce.judge0.com)');assert.equal(used('onecompiler'),1);
}
reset(edit(x=>[x[1],x[0]]));run(copy,many);assert(used('judge0')>0);
const big='x'.repeat(200000);reset();assert.equal(run(copy,[[big,big]]).passed,1);
reset(edit(x=>x.map(y=>({...y,stdout:y.stdout.slice(0,100000)}))));run(copy,[[big,big]]);assert(used('judge0')>0);
for(const bad of [[200,{status:'failed',error:'E002: API quota exceeded'}],[200,{status:'failed',error:'E003: invalid access_token'}],[429,{}]]){
  reset(()=>bad);run(copy,J);run(copy,J);assert.equal(used('onecompiler'),1);
}
for(const [,o] of calls.filter(([u])=>u.includes('judge0')))assert(!JSON.stringify(o).includes('secret'));
let n=0;reset(q=>n++?[500,'']:good(q));r=run(copy,[...Array(8).fill(['a','a']),['a','J']]);assert.equal(r.passed,9);assert.equal(r.server,'OneCompiler + Judge0 (ce.judge0.com)');
reset(()=>[200,{status:'success',error:'E001: operation timed out'}]);j0=502;assert.throws(()=>run(copy,J),e=>e.slow===true);
console.log('PASS swapped, missing, cut or unclear answers go to Judge0; server name follows the real grader');

reset();let s=c.testJudge0Connection();
assert.equal(s.verdict,'ACCEPTED');assert.equal(s.server,'OneCompiler');assert.deepEqual([...s.okServices],['OneCompiler']);assert.equal(s.services.length,3);
assert.match(s.services[0].message,/ONLINECOMPILER_API_KEY/);assert.equal(s.services[2].verdict,'WRONG_ANSWER');
j0=502;delete props.ONECOMPILER_VERIFIED;s=c.testJudge0Connection();assert.equal(s.verdict,'UNAVAILABLE');assert.equal(s.ok,false);assert(!JSON.stringify(s).includes('secret'));
console.log('PASS connection test reports every service separately');
