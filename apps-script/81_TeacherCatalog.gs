function setupUnifiedTeacherCatalog(){
  var ss=getSpreadsheet_(),sh=ss.getSheetByName('GV_DanhMucBaiTap')||ss.insertSheet('GV_DanhMucBaiTap');
  var head=['ASSIGNMENT_ID','LABEL','TITLES_JSON','INFO_JSON'];
  sh.getRange(1,1,1,head.length).setValues([head]);sh.setFrozenRows(1);
  var exists={};if(sh.getLastRow()>1)sh.getRange(2,1,sh.getLastRow()-1,1).getValues().forEach(function(r){exists[String(r[0])]=true});
  var add=Object.keys(ASSIGNMENTS).filter(function(id){return !exists[id]}).map(function(id){return [id,ASSIGNMENTS[id].label||id,'','']});
  if(add.length)sh.getRange(sh.getLastRow()+1,1,add.length,4).setValues(add);
  return 'Đã đăng ký '+Object.keys(ASSIGNMENTS).length+' bộ bài; giữ nguyên dữ liệu cũ.';
}

function setupDaySoArrayP1(){var env=ASSIGNMENTS.ARRAY_1D_P1,ss=getSpreadsheet_();[[env.progressSheet,PROGRESS_HEADERS],[env.submissionSheet,SUBMISSION_HEADERS],[env.judgeSheet,JUDGE_HEADERS]].forEach(function(x){var sh=ensureSheet_(ss,x[0],x[1]);sh.setFrozenRows(1);});setupUnifiedTeacherCatalog();var sh=ss.getSheetByName('GV_DanhMucBaiTap');if(sh){var rows=sh.getRange(2,1,sh.getLastRow()-1,4).getValues();for(var i=0;i<rows.length;i++){if(String(rows[i][0])===env.id){if(!String(rows[i][2]||'').trim())sh.getRange(i+2,3).setValue(JSON.stringify(DAYSO_TITLES));if(!String(rows[i][3]||'').trim())sh.getRange(i+2,4).setValue(JSON.stringify(DAYSO_INFO));break;}}}return {ok:true,assignmentId:env.id,problemCount:23};}

