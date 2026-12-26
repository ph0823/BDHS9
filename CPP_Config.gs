/** V3.0 Modular C++ Learning System — Cấu hình và schema sheet.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
const CONFIG = {
  // TEACHER_PASSWORD được đọc từ Script Properties.
  STUDENTS_SHEET: 'StudentsV2',
  PROGRESS_SHEET: 'ProgressV2',
  SUBMISSION_SHEET: 'SubmissionsV2',
  JUDGE_SHEET: 'JudgeResultsV2',
  MAX_SOURCE_CHARS: 45000,
  JUDGE0_ENABLED: true,
  get JUDGE0_BASE_URL(){return judge0Profile_().base;},
  JUDGE0_LANGUAGE_ID: 0, // 0 = tự dò C++ đang hoạt động từ /languages/. Có thể gán ID cụ thể nếu muốn.
  JUDGE0_COMPILER_OPTIONS: '-std=c++17 -O2',
  JUDGE_TIME_LIMIT: 2.0,
  JUDGE_MEMORY_LIMIT: 128000,
  JUDGE_POLL_MS: 650,
  JUDGE_MAX_POLLS: 22,
  PROBLEM_COUNT: 15,
  DEFAULT_ASSIGNMENT_ID: 'IF_W4_P1',
  VERSION: 'CPP-MODULAR-V3.1.1+THEORY-V2.1'
};

// Không lưu khóa API trong GitHub. Chỉ chủ dự án thiết lập Script Properties.
let judge0ProfileMemo_;
function judge0Profile_(){
  if(judge0ProfileMemo_)return judge0ProfileMemo_;
  const p=PropertiesService.getScriptProperties();
  const mode=String(p.getProperty('JUDGE0_PROFILE')||'public').trim().toLowerCase();
  let base='https://ce.judge0.com',headers={};
  if(mode==='rapidapi'){
    base='https://judge0-ce.p.rapidapi.com';
    const key=String(p.getProperty('JUDGE0_RAPIDAPI_KEY')||'').trim();
    if(!key)throw new Error('Chưa cấu hình JUDGE0_RAPIDAPI_KEY trong Script Properties.');
    headers={'X-RapidAPI-Key':key,'X-RapidAPI-Host':'judge0-ce.p.rapidapi.com'};
  }else if(mode==='custom'){
    base=String(p.getProperty('JUDGE0_CUSTOM_URL')||'').trim().replace(/\/+$/,'');
    if(!/^https:\/\/[A-Za-z0-9.-]+(?::[0-9]+)?(?:\/[A-Za-z0-9._~-]+)*$/.test(base))
      throw new Error('JUDGE0_CUSTOM_URL phải là URL HTTPS hợp lệ, không có thông tin đăng nhập hoặc truy vấn.');
    const token=String(p.getProperty('JUDGE0_CUSTOM_TOKEN')||'').trim();
    if(token)headers={'X-Auth-Token':token};
  }else if(mode!=='public'){
    throw new Error('JUDGE0_PROFILE không hợp lệ. Chọn public, rapidapi hoặc custom.');
  }
  return judge0ProfileMemo_={mode,base,headers};
}

const STUDENT_HEADERS = [
  'STUDENT_ID','CLASS','STT','NAME','PIN_HASH','CREATED_AT','LAST_LOGIN_AT',
  'LAST_CLIENT_ID','LAST_OPERATION_ID','STATUS'
];

const PROGRESS_HEADERS = [
  'KEY','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','GROUP_ID','STATUS','ATTEMPT',
  'SOURCE_CODE','FIRST_OPENED_AT','LAST_ACTIVE_AT','SAVED_AT','SUBMITTED_AT',
  'NEED_HELP','TEACHER_NOTE','REVIEW_FLAG','CLIENT_ID','LAST_OPERATION_ID','UPDATED_AT',
  'TEACHER_FEEDBACK','FEEDBACK_AT','RECENT_OPS_JSON'
];

const SUBMISSION_HEADERS = [
  'RECORD_ID','KEY','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','GROUP_ID','ATTEMPT',
  'SOURCE_CODE','SUBMITTED_AT','CLIENT_ID','OPERATION_KEY','SOURCE_HASH'
];


const JUDGE_HEADERS = [
  'JUDGE_ID','OPERATION_ID','STUDENT_ID','CLASS','STT','NAME','PROBLEM_ID','MODE','ATTEMPT',
  'VERDICT','PASSED','TOTAL','DETAILS_JSON','COMPILE_OUTPUT','STDERR','CREATED_AT','SOURCE_HASH','BANK_SHA256','REQUEST_HASH'
];

