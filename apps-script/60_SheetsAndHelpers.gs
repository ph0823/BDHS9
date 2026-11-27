// ===== Helpers =====
function getSpreadsheet_(){const ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw new Error('Code.gs phải được tạo từ Google Sheet.');return ss;}
function ensureSheet_(ss,name,headers){
  let sh=ss.getSheetByName(name);
  if(!sh) sh=ss.insertSheet(name);

  if(sh.getLastRow()===0){
    sh.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    return sh;
  }

  // Cho phép nâng cấp an toàn bằng cách chỉ THÊM cột mới ở cuối.
  // Các cột cũ phải giữ đúng tên và thứ tự.
  const existingWidth=Math.max(sh.getLastColumn(),headers.length);
  const existing=sh.getRange(1,1,1,existingWidth).getValues()[0];

  for(let i=0;i<headers.length;i++){
    const actual=String(existing[i]||'');
    if(!actual){
      sh.getRange(1,i+1).setValue(headers[i]).setFontWeight('bold');
    }else if(actual!==headers[i]){
      throw new Error('Sheet '+name+' có cấu trúc cột không đúng tại cột '+(i+1)+': cần "'+headers[i]+'", đang có "'+actual+'".');
    }
  }
  return sh;
}
function normalizeIdentity_(p,requireName){
  const className=limitText_(String(p.className||'').trim().toUpperCase(),30);
  const stt=limitText_(String(p.stt||'').trim(),20);
  const name=limitText_(String(p.name||'').trim().replace(/\s+/g,' '),120);
  if(!className)throw new Error('Thiếu lớp.');
  if(!/^\d{1,3}$/.test(stt)||Number(stt)<=0)throw new Error('STT không hợp lệ.');
  if(requireName && name.length<2)throw new Error('Họ tên không hợp lệ.');
  return {className,stt:String(Number(stt)),name};
}
function normalizePinHash_(x){x=String(x||'').trim().toLowerCase();if(!/^[0-9a-f]{64}$/.test(x))throw new Error('Mã key không hợp lệ.');return x;}
function makeProgressKey_(studentId,problemId){return String(studentId)+'|'+String(problemId);}
function normalizeKeyPart_(s){return String(s||'').trim().toUpperCase().replace(/\s+/g,' ');}
function groupForProblem_(problemId,env){if(env&&env.id==='ARRAY_1D_P1')return problemId<=5?'A':(problemId<=10?'B':(problemId<=15?'C':'D'));if(problemId<=3)return'A';if(problemId<=6)return'B';if(problemId<=9)return'C';if(problemId<=12)return'D';return'E';}
function blankProgressRecord_(key,student,problemId,groupId,now,clientId){return {
  KEY:key,STUDENT_ID:student.STUDENT_ID,CLASS:student.CLASS,STT:student.STT,NAME:student.NAME,
  PROBLEM_ID:problemId,GROUP_ID:groupId,STATUS:'OPENED',ATTEMPT:0,SOURCE_CODE:'',
  FIRST_OPENED_AT:now,LAST_ACTIVE_AT:now,SAVED_AT:'',SUBMITTED_AT:'',NEED_HELP:'NO',
  TEACHER_NOTE:'',REVIEW_FLAG:'NO',CLIENT_ID:clientId||'',LAST_OPERATION_ID:'',UPDATED_AT:now,
  TEACHER_FEEDBACK:'',FEEDBACK_AT:''
};}
function findRowByKey_(sh,key){const last=sh.getLastRow();if(last<2)return 0;const cell=sh.getRange(2,1,last-1,1).createTextFinder(key).matchEntireCell(true).findNext();return cell?cell.getRow():0;}
function findRowByStudentId_(sh,id){const last=sh.getLastRow();if(last<2)return 0;const cell=sh.getRange(2,1,last-1,1).createTextFinder(id).matchEntireCell(true).findNext();return cell?cell.getRow():0;}
function writeProgressRecord_(sh,rowIndex,rec){const row=objectToRow_(PROGRESS_HEADERS,rec);if(rowIndex)sh.getRange(rowIndex,1,1,row.length).setValues([row]);else sh.appendRow(row);}
function writeStudentById_(sh,id,rec){const rowIndex=findRowByStudentId_(sh,id);if(!rowIndex)throw new Error('Không tìm thấy hồ sơ.');writeStudentAtRow_(sh,rowIndex,rec);}
function writeStudentAtRow_(sh,rowIndex,rec){sh.getRange(rowIndex,1,1,STUDENT_HEADERS.length).setValues([objectToRow_(STUDENT_HEADERS,rec)]);}
function objectToRow_(headers,obj){return headers.map(h=>{const v=obj[h];if(v===null||typeof v==='undefined')return'';if(typeof v==='string'&&/^[=+@]/.test(v))return"'"+v;return v;});}
function rowToObject_(headers,row){const o={};headers.forEach((h,i)=>o[h]=row[i]);return o;}
function readObjects_(sh,headers){const last=sh.getLastRow();if(last<2)return[];return sh.getRange(2,1,last-1,headers.length).getValues().filter(r=>r[0]!=='').map(r=>rowToObject_(headers,r));}
function checkTeacherPassword_(password){const expected=String(PropertiesService.getScriptProperties().getProperty('TEACHER_PASSWORD')||'').trim();if(!expected)throw new Error('Chưa cấu hình TEACHER_PASSWORD trong Script Properties.');if(String(password||'')!==expected)throw new Error('Mật khẩu giáo viên không đúng.');}
function limitText_(s,maxLen){s=String(s==null?'':s);return s.length>maxLen?s.slice(0,maxLen):s;}
function errorText_(e){return e&&e.message?String(e.message):String(e||'Lỗi không xác định');}


