// ===== Trang giáo viên: giữ API cũ để file if_tuan1_giaovien.html hiện tại tiếp tục chạy =====

function teacherRunCode(password, assignmentId, problemId, sourceCode, mode, customInput) {
  checkTeacherPassword_(password);
  const env=assignmentEnv_(assignmentId);
  problemId=parseInt(problemId,10);
  if(!(problemId>=1&&problemId<=assignmentProblemCount_(env)))throw new Error('Mã bài không hợp lệ.');
  const source=String(sourceCode||'');
  if(source.trim().length<20)throw new Error('Mã nguồn đang trống hoặc quá ngắn.');
  if(source.length>CONFIG.MAX_SOURCE_CHARS)throw new Error('Mã nguồn quá dài.');
  const def=env.cases[problemId];
  if(!def)throw new Error('Chưa cấu hình bộ test cho bài này.');

  mode=String(mode||'sample').toLowerCase();
  let result;
  let label='';
  if(mode==='sample'){
    label='TEST MẪU';
    result=runJudge0CasesTeacher_(source,def.sample,'SAMPLE');
  }else if(mode==='hidden'){
    label='TEST ẨN';
    // Giáo viên được xem input/output của test ẩn để chẩn đoán chính xác.
    result=runJudge0CasesTeacher_(source,def.hidden,'SAMPLE');
  }else if(mode==='custom'){
    label='DỮ LIỆU TỰ THỬ';
    result=runJudge0CustomTeacher_(source,String(customInput==null?'':customInput));
  }else{
    throw new Error('Chế độ chạy thử không hợp lệ.');
  }

  result.ok=true;
  result.mode=mode;
  result.modeLabel=label;
  result.assignmentId=env.id;
  result.problemId=problemId;
  result.version=CONFIG.VERSION;
  if(mode==='hidden'){
    result.diagnosticTags=diagnosticTagsForTeacher_(env.id,problemId,result.details||[]);
  }else{
    result.diagnosticTags=[];
  }
  return result;
}


