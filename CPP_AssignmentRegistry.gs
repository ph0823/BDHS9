/** V3.0 Modular C++ Learning System — Danh mục chuyên đề và quy tắc chấm.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
const ASSIGNMENTS = {
  "STRING_P1": {
    "id": "STRING_P1",
    "label": "Chuỗi C++ (44 bài)",
    "progressSheet": "Progress_STRING_P1",
    "submissionSheet": "Submissions_STRING_P1",
    "judgeSheet": "JudgeResults_STRING_P1",
    "problemCount": 44,
    "bankFile": "STRING_P1.json",
    "groupEnds": [
      5,
      11,
      17,
      23,
      26,
      32,
      38,
      44
    ],
    "compareMode": "STRING_EXACT",
    "submitIncludesSamples": true,
    "boundaryRule": "STRING_LIMIT_V1",
    "bankSha256": "8c8843c67d9c971680efed316009d9e50106c80224d2ca7d1b16940e9ac88e90",
    "useBankMeta": true
  },
  "IF_W4_P1": {
    "id": "IF_W4_P1",
    "label": "IF mở rộng - Phần 1",
    "progressSheet": "ProgressV2",
    "submissionSheet": "SubmissionsV2",
    "judgeSheet": "JudgeResultsV2",
    "problemCount": 15,
    "bankFile": "IF_W4_P1.json",
    "groupEnds": [
      3,
      6,
      9,
      12,
      15
    ],
    "compareMode": "NORMALIZED",
    "submitIncludesSamples": false,
    "boundaryRule": "",
    "bankSha256": "f93424d0b9227337c3c772d933e92a69a5e7fd9d102037453b6fa63b9898af29",
    "useBankMeta": false
  },
  "IF_W4_P2": {
    "id": "IF_W4_P2",
    "label": "IF mở rộng - Phần 2",
    "progressSheet": "ProgressV2_P2",
    "submissionSheet": "SubmissionsV2_P2",
    "judgeSheet": "JudgeResultsV2_P2",
    "problemCount": 15,
    "bankFile": "IF_W4_P2.json",
    "groupEnds": [
      3,
      6,
      9,
      12,
      15
    ],
    "compareMode": "NORMALIZED",
    "submitIncludesSamples": false,
    "boundaryRule": "",
    "bankSha256": "86f69e866d0da717efa18ec80559eea96abdc7e85058bcfc089963c0895a4507",
    "useBankMeta": false
  },
  "FOR_P1": {
    "id": "FOR_P1",
    "label": "FOR - 15 bài cơ bản",
    "progressSheet": "Progress_FOR_P1",
    "submissionSheet": "Submissions_FOR_P1",
    "judgeSheet": "JudgeResults_FOR_P1",
    "problemCount": 15,
    "bankFile": "FOR_P1.json",
    "groupEnds": [
      3,
      6,
      9,
      12,
      15
    ],
    "compareMode": "NORMALIZED",
    "submitIncludesSamples": true,
    "boundaryRule": "",
    "bankSha256": "50e2d16c27958eeab855fe65eff6fc205c11c5276cef7a0cd2b8fa2811b689c3",
    "useBankMeta": false
  },
  "WHILE_CODE_P1": {
    "id": "WHILE_CODE_P1",
    "label": "WhileCode - 15 bài WHILE",
    "progressSheet": "Progress_WHILE_CODE_P1",
    "submissionSheet": "Submissions_WHILE_CODE_P1",
    "judgeSheet": "JudgeResults_WHILE_CODE_P1",
    "problemCount": 15,
    "bankFile": "WHILE_CODE_P1.json",
    "groupEnds": [
      3,
      6,
      9,
      12,
      15
    ],
    "compareMode": "NORMALIZED",
    "submitIncludesSamples": true,
    "boundaryRule": "",
    "bankSha256": "0cb16743f0cb96edae601fd3c100d29b8f4b85829f9ab179db5304f1bdb47f59",
    "useBankMeta": false
  },
  "ARRAY_1D_P1": {
    "id": "ARRAY_1D_P1",
    "label": "Dãy số – Mảng một chiều (23 bài)",
    "progressSheet": "Progress_ARRAY_1D_P1",
    "submissionSheet": "Submissions_ARRAY_1D_P1",
    "judgeSheet": "JudgeResults_ARRAY_1D_P1",
    "problemCount": 23,
    "bankFile": "ARRAY_1D_P1.json",
    "groupEnds": [
      5,
      10,
      15,
      23
    ],
    "compareMode": "NORMALIZED",
    "submitIncludesSamples": false,
    "boundaryRule": "",
    "bankSha256": "346935ab6d54913a3bd57f1efec658d954b5fe39d8519f4a7902c17cd62f5450",
    "useBankMeta": true
  },
  "DO_WHILE_CODE_P1": {
    "id": "DO_WHILE_CODE_P1",
    "label": "DoWhileCode - 15 bài DO...WHILE",
    "progressSheet": "Progress_DO_WHILE_CODE_P1",
    "submissionSheet": "Submissions_DO_WHILE_CODE_P1",
    "judgeSheet": "JudgeResults_DO_WHILE_CODE_P1",
    "problemCount": 15,
    "bankFile": "DO_WHILE_CODE_P1.json",
    "groupEnds": [
      3,
      6,
      9,
      12,
      15
    ],
    "compareMode": "NORMALIZED",
    "submitIncludesSamples": false,
    "boundaryRule": "",
    "bankSha256": "fc4fcc12a843a97a3690682e0ef79243930561145838d5821bf961f51025b9dc",
    "useBankMeta": false
  }
};
/* V1.2: boundary tests generated only for STRING_P1. Expected string omits final LF. */
function stringLimitCases_(pid){
  var n=100000,A='A'.repeat(n),a='a'.repeat(n),sp=' '.repeat(n),z='Z'.repeat(n),x='X'.repeat(n);
  var pair;
  switch(Number(pid)){
  case 1:pair=[sp,String(n)];break;
  case 2:pair=['A'+'x'.repeat(n-2)+'Z','A Z'];break;
  case 3:pair=['A '.repeat(n/2),'A'.repeat(n/2)];break;
  case 4:pair=['A'.repeat(n-1)+'Z','Z'+'A'.repeat(n-1)];break;
  case 5:return [['1000\n'+Array(999).fill('x').join('\n')+'\n'+'Z'.repeat(1000)+'\n','Z'.repeat(1000)]];
  case 6:pair=[sp+'\n ','100000'];break;
  case 7:pair=['9'.repeat(n),'100000'];break;
  case 8:pair=['Az0 !'.repeat(n/5),'20000 20000 20000 20000 20000'];break;
  case 9:pair=['Ab'.repeat(n/2),'50000 50000'];break;
  case 10:pair=[A+'\nA','0 99999'];break;
  case 11:pair=['A1'+a.slice(2),'YES'];break;
  case 12:pair=[a,A];break;
  case 13:pair=[A,a];break;
  case 14:pair=['aZ'.repeat(n/2),'Az'.repeat(n/2)];break;
  case 15:pair=[A+'\n'+a,'0'];break;
  case 16:pair=['9'.repeat(n),'900000'];break;
  case 17:pair=['999999999999999999','999999999999999999'];break;
  case 18:pair=['A9'.repeat(n/2),'9'.repeat(n/2)];break;
  case 19:pair=['A9'.repeat(n/2),'A'.repeat(n/2)+'\n'+'9'.repeat(n/2)];break;
  case 20:pair=[A+'\nA',''];break;
  case 21:pair=[A+'\nA ',' '.repeat(n)];break;
  case 22:pair=[sp+'\n0 99999',sp];break;
  case 23:pair=[A+'\n100000\n ',A+' '];break;
  case 24:pair=['Z'+a.slice(1),a.slice(1)+'Z'];break;
  case 25:pair=[a,'YES'];break;
  case 26:pair=['A '.repeat(n/2),'YES'];break;
  case 27:pair=['a '.repeat(n/2),'50000'];break;
  case 28:pair=[sp,''];break;
  case 29:pair=[a,'A'+a.slice(1)];break;
  case 30:pair=['A '.repeat(n/2),Array(n/2).fill('A').join('\n')];break;
  case 31:pair=[a,a];break;
  case 32:pair=['A '+a.slice(2),a.slice(2)+' A'];break;
  case 33:pair=[A,'A 100000'];break;
  case 34:case 35:pair=[z,'Z 100000'];break;
  case 36:pair=[a.slice(1)+'Z','Z'];break;
  case 37:pair=[a.slice(1)+'Z','aZ'];break;
  case 38:pair=[A+'\n'+A,'YES'];break;
  case 39:pair=[('999999999999x').repeat(7692)+'0000','7691999999992308'];break;
  case 40:pair=[('999999999999x').repeat(7692)+'0000','999999999999'];break;
  case 41:pair=['A'.repeat(4999)+'B\n'+'A'.repeat(2499)+'B','2500'];break;
  case 42:pair=['A'.repeat(5000)+'\n'+'A'.repeat(2500),'2501'];break;
  case 43:pair=['AB'.repeat(n/2),'A1B1'.repeat(n/2)];break;
  case 44:pair=['AB'.replace(/./g,function(c){return c+'1';}).repeat(n/2),'AB'.repeat(n/2)];break;
  default:return [];
  }
  return [[pair[0]+'\n',pair[1]]];
}
function assignmentJudgeCases_(env,pid){
  var base=cppPracticeBank_(env.id).cases[pid];if(!base||env.boundaryRule!=='STRING_LIMIT_V1')return base;
  return {sample:base.sample,hidden:base.hidden.concat(stringLimitCases_(pid))};
}

function assignmentProblemCount_(env){return Number(env&&env.problemCount)||CONFIG.PROBLEM_COUNT;}

function assignmentEnv_(id){
  id=String(id||CONFIG.DEFAULT_ASSIGNMENT_ID);
  // Tương thích tên cũ trong giai đoạn chuyển đổi, nhưng trả về ID chuẩn IF_W4_P2.
  if(id==='IF_TUAN2_P2') id='IF_W4_P2';
  if(!Object.prototype.hasOwnProperty.call(ASSIGNMENTS,id)) throw new Error('Bộ bài không hợp lệ: '+id);
  return ASSIGNMENTS[id];
}


function groupForProblem_(problemId,env){
  var ends=env&&env.groupEnds||[3,6,9,12,15];
  for(var i=0;i<ends.length;i++)if(problemId<=ends[i])return String.fromCharCode(65+i);
  return String.fromCharCode(64+ends.length);
}

// Single source of truth for the order of tests used by Judge0 and AI.
function effectiveJudgeCases_(env,pid,mode){
  if(mode==='CUSTOM')return null;
  var def=assignmentJudgeCases_(env,pid);
  if(!def)throw new Error('Chưa cấu hình bộ test cho bài này.');
  if(mode==='SAMPLE')return def.sample;
  if(mode==='HIDDEN')return def.hidden;
  if(mode==='SUBMIT')return env.submitIncludesSamples?def.sample.concat(def.hidden):def.hidden;
  throw new Error('Chế độ chấm không hợp lệ.');
}
