/** V3.0 Modular C++ Learning System — Google Sheets và các hàm dùng chung.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
/** Chạy 1 lần sau khi cập nhật backend V2. */
function setupSystem() {
  const ss=getSpreadsheet_();
  const st=ensureSheet_(ss,CONFIG.STUDENTS_SHEET,STUDENT_HEADERS);
  st.setFrozenRows(1); st.getRange('A:E').setNumberFormat('@');
  [210,80,60,180,270,155,155,160,180,80].forEach((w,i)=>st.setColumnWidth(i+1,w));
  Object.keys(ASSIGNMENTS).forEach(id=>{
    const env=ASSIGNMENTS[id];
    const p=ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS);
    const s=ensureSheet_(ss,env.submissionSheet,SUBMISSION_HEADERS);
    const j=ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS);
    p.setFrozenRows(1);s.setFrozenRows(1);j.setFrozenRows(1);
    p.getRange('A:E').setNumberFormat('@');p.getRange('J:J').setNumberFormat('@');
    s.getRange('A:F').setNumberFormat('@');s.getRange('J:J').setNumberFormat('@');
    j.getRange('A:Q').setNumberFormat('@');
    [230,210,80,60,180,80,70,110,70,430,155,155,155,155,85,240,90,160,180,155,320,170].forEach((w,i)=>p.setColumnWidth(i+1,w));
  });
  return {ok:true,version:CONFIG.VERSION,assignments:Object.keys(ASSIGNMENTS)};
}

// ===== Helpers =====
function getSpreadsheet_() {
  const id = PropertiesService
    .getScriptProperties()
    .getProperty('SPREADSHEET_ID');

  if (!id) {
    throw new Error('Chưa cấu hình SPREADSHEET_ID.');
  }

  return SpreadsheetApp.openById(id);
}

function ensureSheet_(ss,name,headers){
  let sh=ss.getSheetByName(name);
  if(!sh) sh=ss.insertSheet(name);

  // Validate entire existing schema before writing any missing headers.
  const width=Math.min(sh.getMaxColumns(),headers.length);
  const existing=sh.getLastRow()&&width?sh.getRange(1,1,1,width).getValues()[0]:[];
  for(let i=0;i<headers.length;i++){
    const actual=String(existing[i]||'');
    if(actual&&actual!==headers[i])throw new Error('Sheet '+name+' có cấu trúc cột không đúng tại cột '+(i+1)+': cần "'+headers[i]+'", đang có "'+actual+'".');
  }
  if(sh.getMaxColumns()<headers.length)sh.insertColumnsAfter(sh.getMaxColumns(),headers.length-sh.getMaxColumns());
  if(sh.getLastRow()===0){
    sh.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    return sh;
  }
  for(let i=0;i<headers.length;i++)if(!String(existing[i]||''))sh.getRange(1,i+1).setValue(headers[i]).setFontWeight('bold');
  return sh;
}
function findRowByKey_(sh,key){const last=sh.getLastRow();if(last<2)return 0;const cell=sh.getRange(2,1,last-1,1).createTextFinder(key).matchEntireCell(true).findNext();return cell?cell.getRow():0;}
function findRowByStudentId_(sh,id){const last=sh.getLastRow();if(last<2)return 0;const cell=sh.getRange(2,1,last-1,1).createTextFinder(id).matchEntireCell(true).findNext();return cell?cell.getRow():0;}
function writeProgressRecord_(sh,rowIndex,rec){const row=objectToRow_(PROGRESS_HEADERS,rec);if(rowIndex)sh.getRange(rowIndex,1,1,row.length).setValues([row]);else sh.appendRow(row);}
function writeStudentById_(sh,id,rec){const rowIndex=findRowByStudentId_(sh,id);if(!rowIndex)throw new Error('Không tìm thấy hồ sơ.');writeStudentAtRow_(sh,rowIndex,rec);}
function writeStudentAtRow_(sh,rowIndex,rec){sh.getRange(rowIndex,1,1,STUDENT_HEADERS.length).setValues([objectToRow_(STUDENT_HEADERS,rec)]);}
function objectToRow_(headers,obj){return headers.map(h=>{const v=obj[h];if(v===null||typeof v==='undefined')return'';if(typeof v==='string'&&/^[=+@]/.test(v))return"'"+v;return v;});}
function rowToObject_(headers,row){const o={};headers.forEach((h,i)=>o[h]=row[i]);return o;}
function readObjects_(sh,headers){const last=sh.getLastRow();if(last<2)return[];return sh.getRange(2,1,last-1,headers.length).getValues().filter(r=>r[0]!=='').map(r=>rowToObject_(headers,r));}
function limitText_(s,maxLen){s=String(s==null?'':s);return s.length>maxLen?s.slice(0,maxLen):s;}
function errorText_(e){return e&&e.message?String(e.message):String(e||'Lỗi không xác định');}


/** WHILECODE: chỉ tạo các sheet WHILE_CODE_P1, không chạm IF/FOR/QUEST. */
function setupWhileCodeP1(){const ss=getSpreadsheet_(); const env=ASSIGNMENTS.WHILE_CODE_P1; for(const pair of [[env.progressSheet,PROGRESS_HEADERS],[env.submissionSheet,SUBMISSION_HEADERS],[env.judgeSheet,JUDGE_HEADERS]]){const sh=ensureSheet_(ss,pair[0],pair[1]); sh.setFrozenRows(1);} return {ok:true,assignmentId:env.id,sheets:[env.progressSheet,env.submissionSheet,env.judgeSheet]};}

/** Chỉ khởi tạo 3 sheet của DoWhileCode; không sửa dữ liệu IF, FOR, WHILE. */
function setupDoWhileCodeP1(){const ss=getSpreadsheet_(); const env=ASSIGNMENTS.DO_WHILE_CODE_P1; for(const pair of [[env.progressSheet,PROGRESS_HEADERS],[env.submissionSheet,SUBMISSION_HEADERS],[env.judgeSheet,JUDGE_HEADERS]]){const sh=ensureSheet_(ss,pair[0],pair[1]);sh.setFrozenRows(1);} return {ok:true,assignmentId:env.id,sheets:[env.progressSheet,env.submissionSheet,env.judgeSheet]};}



// Exact lookup in one column, not a full read of all student source code.
function findObjectsByColumn_(sh,headers,column,value){
  const idx=headers.indexOf(column),last=sh.getLastRow();
  if(idx<0||last<2)return [];
  return sh.getRange(2,idx+1,last-1,1).createTextFinder(String(value)).matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll()
    .map(cell=>rowToObject_(headers,sh.getRange(cell.getRow(),1,1,headers.length).getValues()[0]));
}
