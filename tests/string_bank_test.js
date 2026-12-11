const fs=require('fs'),vm=require('vm'),assert=require('assert');
const gs=fs.readFileSync('CodeChamBai.gs','utf8'),html=fs.readFileSync('Chuoi_ThucHanh.html','utf8');
const sandbox={};vm.createContext(sandbox);
const bank=gs.match(/const JUDGE_CASES_STRING_P1 = (.*);/)[1];
function extract(name,next){const a=gs.indexOf('function '+name+'('),b=gs.indexOf('function '+next+'(',a+1);assert(a>=0&&b>a);return gs.slice(a,b);}
vm.runInContext(extract('stringLimitCases_','assignmentProblemCount_')+extract('judgeOutputMatches_','findJudgeByOperation_'),sandbox);
const original=JSON.parse(bank),problems=JSON.parse(html.match(/var PROBLEMS = (.*);/)[1]);assert.equal(problems.length,44);
let base=0,limits=0;const data={};
for(let i=1;i<=44;i++){assert.equal(original[i].sample.length,3);assert.deepStrictEqual(problems[i-1].tests,original[i].sample);base+=original[i].sample.length+original[i].hidden.length;let extra=sandbox.stringLimitCases_(i);limits+=extra.length;data[i]=original[i].sample.concat(original[i].hidden,extra);}
assert.equal(base,265);assert.equal(limits,44);
const cases=[[' B \n',' B ',22,true],['B\n',' B ',22,false],['A\n','A ',37,false],['A \n','A ',37,true],['\n','',3,true],['','',3,false],['\n\n','',3,false],['','',30,true],['\n','',30,false],['','',33,true],['\n','',33,false],['\n\n','\n',19,true],['\n','\n',19,false],['abc\n\n','abc\n',19,true],['abc\n','abc\n',19,false],['A\r\n','A',12,true],['A\n\n','A',12,false],[' A  \n',' A  ',4,true]];
for(const [a,e,p,w] of cases)assert.equal(sandbox.judgeOutputMatches_(a,e,'STRING_P1',p),w);
for(const id of ['IF_W4_P1','IF_W4_P2','FOR_P1','WHILE_CODE_P1','DO_WHILE_CODE_P1','ARRAY_1D_P1'])for(const [a,e] of cases)assert.equal(sandbox.judgeOutputMatches_(a,e,id,1),sandbox.normalizeJudgeOutput_(a)===sandbox.normalizeJudgeOutput_(e));
assert.equal((html.match(/<option value="[A-H]">/g)||[]).length,8);assert.equal(Object.keys(JSON.parse(html.match(/var STRING_DIAGRAMS=(.*);/)[1])).length,10);
assert(!html.includes('JUDGE_CASES_STRING_P1'));for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);new vm.Script(gs);const teacher=fs.readFileSync('QuanLyBaiTap.html','utf8');for(const m of teacher.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(m[1].replace(/<\?[\s\S]*?\?>/g,'null'));
fs.writeFileSync(process.argv[2],JSON.stringify(data));console.log('Bank: '+base+' baseline + '+limits+' limits. Comparator: '+cases.length+' strict checks + '+(cases.length*6)+' legacy checks. JS syntax and structural checks passed.');
