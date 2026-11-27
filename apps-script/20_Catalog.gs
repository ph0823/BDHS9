const ASSIGNMENTS = {
  IF_W4_P1:{id:'IF_W4_P1',label:'IF mở rộng - Phần 1',progressSheet:'ProgressV2',submissionSheet:'SubmissionsV2',judgeSheet:'JudgeResultsV2',get cases(){return JUDGE_CASES_P1;}},
  IF_W4_P2:{id:'IF_W4_P2',label:'IF mở rộng - Phần 2',progressSheet:'ProgressV2_P2',submissionSheet:'SubmissionsV2_P2',judgeSheet:'JudgeResultsV2_P2',get cases(){return JUDGE_CASES_P2;}},
  FOR_P1:{id:'FOR_P1',label:'FOR - 15 bài cơ bản',progressSheet:'Progress_FOR_P1',submissionSheet:'Submissions_FOR_P1',judgeSheet:'JudgeResults_FOR_P1',get cases(){return JUDGE_CASES_FOR_P1;}},
  WHILE_CODE_P1:{id:'WHILE_CODE_P1',label:'WhileCode - 15 bài WHILE',progressSheet:'Progress_WHILE_CODE_P1',submissionSheet:'Submissions_WHILE_CODE_P1',judgeSheet:'JudgeResults_WHILE_CODE_P1',get cases(){return JUDGE_CASES_WHILE_CODE_P1;}},
  ARRAY_1D_P1:{id:'ARRAY_1D_P1',label:'Dãy số – Mảng một chiều (23 bài)',progressSheet:'Progress_ARRAY_1D_P1',submissionSheet:'Submissions_ARRAY_1D_P1',judgeSheet:'JudgeResults_ARRAY_1D_P1',get cases(){return JUDGE_CASES_ARRAY_1D_P1;},problemCount:23},
  DO_WHILE_CODE_P1:{id:'DO_WHILE_CODE_P1',label:'DoWhileCode - 15 bài DO...WHILE',progressSheet:'Progress_DO_WHILE_CODE_P1',submissionSheet:'Submissions_DO_WHILE_CODE_P1',judgeSheet:'JudgeResults_DO_WHILE_CODE_P1',get cases(){return JUDGE_CASES_DO_WHILE_CODE_P1;}}
};
function assignmentProblemCount_(env){return Number(env&&env.problemCount)||CONFIG.PROBLEM_COUNT;}

function assignmentEnv_(id){
  id=String(id||CONFIG.DEFAULT_ASSIGNMENT_ID);
  // Tương thích tên cũ trong giai đoạn chuyển đổi, nhưng trả về ID chuẩn IF_W4_P2.
  if(id==='IF_TUAN2_P2') id='IF_W4_P2';
  if(!ASSIGNMENTS[id]) throw new Error('Bộ bài không hợp lệ: '+id);
  return ASSIGNMENTS[id];
}

