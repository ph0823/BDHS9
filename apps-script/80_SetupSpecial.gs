/** WHILECODE: chỉ tạo các sheet WHILE_CODE_P1, không chạm IF/FOR/QUEST. */
function setupWhileCodeP1(){const ss=getSpreadsheet_(); const env=ASSIGNMENTS.WHILE_CODE_P1; for(const pair of [[env.progressSheet,PROGRESS_HEADERS],[env.submissionSheet,SUBMISSION_HEADERS],[env.judgeSheet,JUDGE_HEADERS]]){const sh=ensureSheet_(ss,pair[0],pair[1]); sh.setFrozenRows(1);} return {ok:true,assignmentId:env.id,sheets:[env.progressSheet,env.submissionSheet,env.judgeSheet]};}

/** Chỉ khởi tạo 3 sheet của DoWhileCode; không sửa dữ liệu IF, FOR, WHILE. */
function setupDoWhileCodeP1(){const ss=getSpreadsheet_(); const env=ASSIGNMENTS.DO_WHILE_CODE_P1; for(const pair of [[env.progressSheet,PROGRESS_HEADERS],[env.submissionSheet,SUBMISSION_HEADERS],[env.judgeSheet,JUDGE_HEADERS]]){const sh=ensureSheet_(ss,pair[0],pair[1]);sh.setFrozenRows(1);} return {ok:true,assignmentId:env.id,sheets:[env.progressSheet,env.submissionSheet,env.judgeSheet]};}


/** Danh mục bài tập cho trang quản lý giáo viên thống nhất.
 * Danh mục có thể mở rộng trong ASSIGNMENTS mà KHÔNG sửa HTML giáo viên.
 * Tùy chọn thêm sheet GV_DanhMucBaiTap với 4 cột:
 * ASSIGNMENT_ID | LABEL | TITLES_JSON | INFO_JSON
 * Sheet chỉ thay nhãn và đề hiển thị, KHÔNG thay ngân hàng test bí mật.
 */
function getUnifiedCatalog(password) {
  checkTeacherPassword_(password);
  var ss=getSpreadsheet_(), sheet=ss.getSheetByName('GV_DanhMucBaiTap'), overrides={};
  if(sheet && sheet.getLastRow()>1) {
    var rows=sheet.getRange(2,1,sheet.getLastRow()-1,4).getValues();
    rows.forEach(function(r){
      var id=String(r[0]||'').trim();if(!id||!ASSIGNMENTS[id])return;
      var titles={},info={};
      try{titles=JSON.parse(String(r[2]||'{}'))||{}}catch(e){}
      try{info=JSON.parse(String(r[3]||'{}'))||{}}catch(e){}
      overrides[id]={label:String(r[1]||''),titles:titles,info:info};
    });
  }
  return {ok:true,assignments:Object.keys(ASSIGNMENTS).map(function(id){
    var a=ASSIGNMENTS[id],o=overrides[id]||{},count=Object.keys(a.cases||{}).length;
    return {id:id,label:o.label||a.label||id,problemCount:count||15,titles:o.titles||{},info:o.info||{}};
  })};
}

