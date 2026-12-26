// Exercise the actual browser functions with in-memory storage and a delayed transport.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const quiz=read('tnIfForDsChuoi.html');
const noop=()=>{};
const person={studentId:'sample'};
const a={id:'exam',owner:'sample',official:true,deadline:Date.now()+60000,
  revision:1,baseRevision:0,items:[{selected:1}]};
let resolveSave,choices,submitted;
const ui=vm.createContext({
  ASSIGN:'quiz',identity:person,db:{active:a,history:[]},conflict:false,view:'result',
  checkpointBusy:{},checkpointTimers:{},syncBusy:{},storageOK:false,
  save:noop,syncUi:noop,persistSync:noop,renderQuiz:noop,closeModal:noop,renderResult:noop,
  setTimeout:noop,clearTimeout:noop,modal:(_,body,actions)=>{choices=actions;},
  warn:msg=>{throw Error(msg);},
  jsonp:(api,p)=>{
    if(api==='theory_exam_save')return new Promise(resolve=>{resolveSave=resolve;});
    assert.equal(api,'theory_exam_submit');
    submitted=p;
    return {ok:false,conflict:true,revision:2,items:[{selected:3}]};
  }
});
vm.runInContext(quiz.slice(quiz.indexOf('function officialParams('),quiz.indexOf('function pickMode(')),ui);
const saving=ui.checkpoint(a);
a.items[0].selected=2;a.revision++;a.endedAt=Date.now();
ui.db.history.push(a);ui.db.active=null;
const sending=ui.syncOfficial(a);
assert.equal(submitted,undefined);
resolveSave({ok:true,revision:1});
await Promise.all([saving,sending]);
assert.equal(submitted.baseRevision,1);
assert.equal(submitted.selected,'[2]');
assert.equal(ui.db.active,a);assert.equal(ui.db.history.length,0);
assert.equal(a.endedAt,null);assert.equal(a.needsChoice,true);
choices[0].fn();
assert.equal(a.items[0].selected,2);assert.equal(a.baseRevision,2);
ui.resolveAnswers(a,{revision:3,items:[{selected:0}]});
choices[1].fn();
assert.equal(a.items[0].selected,0);assert.equal(a.baseRevision,3);
console.log('PASS submit waits for save, sends latest selection, restores conflict and supports both choices');

const practice=read('DaySo_ThucHanh.html');
const draft={dirty:true,savedAt:'old',localRevision:1};
let confirm=false,requests=[];
const client=vm.createContext({
  identity:person,currentProblem:1,localState:{1:draft},PREVIEW_MODE:false,saveFlights:{},saveNeedsRetry:{},
  getEditorCode:()=> 'local',storageGet:()=> 'local',storageSet:noop,draftKey:()=> 'key',
  buildActionPayload:()=>({operationId:'op'}),saveFlightKey:()=> 'flight',saveState:noop,
  postPayload:async p=>{requests.push(p.baseServerSavedAt);},
  waitProblem:async()=>requests.at(-1)==='old'?
    {conflict:true,remote:{savedAt:'new',sourceCode:'remote'},error:'changed'}:
    {ok:true,lastOperationId:'op',savedAt:'accepted'},
  window:{confirm:()=>confirm},setStatus:noop,fmtTime:noop,errorText:String,debugEvent:noop
});
vm.runInContext(practice.slice(practice.indexOf('function queueSaveProblem('),practice.indexOf('function flushDirtyCurrent(')),client);
assert.equal(await client.queueSaveProblem(1,false,true),false);
assert.equal(draft.dirty,true);assert.equal(draft.savedAt,'old');
confirm=true;
assert.equal(await client.queueSaveProblem(1,false,true),true);
assert.deepEqual(requests,['old','old','new']);
assert.equal(draft.savedAt,'accepted');assert.equal(draft.dirty,false);
console.log('PASS draft retained on cancel, explicit confirmation retries against reviewed server version');
