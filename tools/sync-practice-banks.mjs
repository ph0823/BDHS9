import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),registryPath=path.join(root,'CPP_AssignmentRegistry.gs');
let source=fs.readFileSync(registryPath,'utf8'),c=vm.createContext({});
vm.runInContext(source,c);
const registry=vm.runInContext('ASSIGNMENTS',c);
const manifest={schemaVersion:1,banks:[]};
for(const [id,env] of Object.entries(registry)){
  assert(/^[A-Z0-9_]+$/.test(id));assert.equal(env.bankFile,id+'.json');
  const raw=fs.readFileSync(path.join(root,'practice-banks/v3',env.bankFile)),b=JSON.parse(raw);
  assert.equal(b.assignmentId,id);assert.equal(b.schemaVersion,1);
  assert.equal(Object.keys(b.cases).length,env.problemCount);
  let samples=0,hidden=0;
  for(let i=1;i<=env.problemCount;i++){
    const p=b.cases[i];assert(p);
    for(const k of ['sample','hidden'])assert(Array.isArray(p[k])&&p[k].length&&p[k].every(t=>Array.isArray(t)&&t.length===2&&t.every(x=>typeof x==='string')));
    if(env.useBankMeta){assert.equal(typeof b.titles[i],'string');assert(b.info[i]&&typeof b.info[i]==='object');}
    samples+=p.sample.length;hidden+=p.hidden.length;
  }
  const sha=crypto.createHash('sha256').update(raw).digest('hex');
  if(process.argv.includes('--write')){
    if(sha!==env.bankSha256){const old='"bankSha256": "'+env.bankSha256+'"';assert.equal(source.split(old).length,2);source=source.replace(old,'"bankSha256": "'+sha+'"');}
  }else assert.equal(sha,env.bankSha256,id+' SHA mismatch; review bank and run --write');
  manifest.banks.push({id,file:env.bankFile,sha256:sha,problemCount:env.problemCount,samples,hidden});
}
const file=path.join(root,'practice-banks/v3/manifest.json'),json=JSON.stringify(manifest,null,2)+'\n';
if(process.argv.includes('--write')){fs.writeFileSync(registryPath,source);fs.writeFileSync(file,json);}
else assert.equal(fs.readFileSync(file,'utf8'),json,'Manifest mismatch');
console.log('PASS '+manifest.banks.length+' bank manifest entries; '+(process.argv.includes('--write')?'updated registry and manifest':'checked hashes and schema'));
