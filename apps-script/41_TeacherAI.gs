/* ===== AI hỗ trợ giáo viên: OJ quyết định đúng/sai, AI chỉ phân tích + đề xuất phản hồi ===== */
function openAiConfig_(){
  const props=PropertiesService.getScriptProperties();
  const key=String(props.getProperty('OPENAI_API_KEY')||'').trim();
  const model=String(props.getProperty('OPENAI_MODEL')||'gpt-5-mini').trim();
  if(!key) throw new Error('Chưa cấu hình OPENAI_API_KEY trong Script Properties.');
  return {key:key,model:model};
}
function openAiOutputText_(obj){
  const out=(obj&&obj.output)||[];
  for(let i=0;i<out.length;i++){
    const c=(out[i]&&out[i].content)||[];
    for(let j=0;j<c.length;j++){
      if(c[j]&&c[j].type==='output_text'&&typeof c[j].text==='string') return c[j].text;
    }
  }
  if(obj&&typeof obj.output_text==='string')return obj.output_text;
  return '';
}
function openAiJson_(instructions,input,schemaName,schema){
  const cfg=openAiConfig_();
  const payload={
    model:cfg.model,
    reasoning:{effort:'low'},
    instructions:String(instructions||''),
    input:String(input||''),
    text:{
      verbosity:'low',
      format:{type:'json_schema',name:schemaName,strict:true,schema:schema}
    }
  };
  const resp=UrlFetchApp.fetch('https://api.openai.com/v1/responses',{
    method:'post',
    contentType:'application/json',
    headers:{Authorization:'Bearer '+cfg.key},
    payload:JSON.stringify(payload),
    muteHttpExceptions:true,
    followRedirects:true
  });
  const code=resp.getResponseCode(),body=resp.getContentText();
  if(code<200||code>=300)throw new Error('OpenAI API lỗi HTTP '+code+': '+limitText_(body,500));
  const obj=JSON.parse(body||'{}');
  const txt=openAiOutputText_(obj);
  if(!txt)throw new Error('AI không trả nội dung phân tích.');
  try{return {data:JSON.parse(txt),model:cfg.model,responseId:obj.id||''};}
  catch(e){throw new Error('AI trả dữ liệu không đúng định dạng JSON.');}
}
function aiSingleSchema_(){
  return {
    type:'object',additionalProperties:false,
    properties:{
      level:{type:'string',enum:['DAT','GAN_DUNG','CAN_SUA_DIEU_KIEN','SAI_HUONG','LOI_CU_PHAP']},
      summary:{type:'string'},
      issues:{type:'array',items:{type:'string'}},
      focus:{type:'string'},
      feedback:{type:'string'},
      confidence:{type:'integer',minimum:0,maximum:100}
    },
    required:['level','summary','issues','focus','feedback','confidence']
  };
}
function aiBatchSchema_(){
  return {
    type:'object',additionalProperties:false,
    properties:{
      analyses:{
        type:'array',
        items:{
          type:'object',additionalProperties:false,
          properties:{
            key:{type:'string'},
            level:{type:'string',enum:['GAN_DUNG','CAN_SUA_DIEU_KIEN','SAI_HUONG','LOI_CU_PHAP']},
            summary:{type:'string'},
            focus:{type:'string'},
            feedback:{type:'string'},
            confidence:{type:'integer',minimum:0,maximum:100}
          },
          required:['key','level','summary','focus','feedback','confidence']
        }
      }
    },
    required:['analyses']
  };
}
function problemMetaFromJson_(metaJson,pid){
  let all={};try{all=JSON.parse(String(metaJson||'{}'))||{};}catch(e){}
  return all[String(pid)]||all[pid]||{};
}
function latestSubmitJudgeRaw_(studentId,problemId,env){
  return readObjects_(ensureSheet_(getSpreadsheet_(),env.judgeSheet,JUDGE_HEADERS),JUDGE_HEADERS)
    .filter(x=>String(x.STUDENT_ID)===String(studentId)&&Number(x.PROBLEM_ID)===Number(problemId)&&String(x.MODE)==='SUBMIT')
    .sort((a,b)=>String(b.CREATED_AT).localeCompare(String(a.CREATED_AT)))[0]||null;
}
function aiEvidence_(rec,j,env,meta){
  let details=[];try{details=JSON.parse((j&&j.DETAILS_JSON)||'[]')||[];}catch(e){}
  const def=env.cases[Number(rec.PROBLEM_ID)]||{hidden:[]};
  const failed=details.filter(d=>String(d.verdict||'')!=='ACCEPTED').map(d=>{
    const n=Number(d.test)||0,tc=(def.hidden||[])[n-1]||[];
    return {test:n,verdict:d.verdict||'',input:String(tc[0]===undefined?'':tc[0]),expected:String(tc[1]===undefined?'':tc[1])};
  });
  return {
    key:String(rec.KEY||''),student:String(rec.NAME||''),className:String(rec.CLASS||''),
    problemId:Number(rec.PROBLEM_ID),problemTitle:String(meta.title||''),
    statement:String(meta.statement||''),inputSpec:String(meta.input||''),outputSpec:String(meta.output||''),
    constraints:String(meta.constraints||''),hint:String(meta.hint||''),
    sourceCode:String(rec.SOURCE_CODE||''),
    judge:j?{verdict:String(j.VERDICT||''),passed:Number(j.PASSED)||0,total:Number(j.TOTAL)||0,compileOutput:String(j.COMPILE_OUTPUT||''),stderr:String(j.STDERR||''),failedTests:failed}:null
  };
}
function teacherAiAnalyze(password,key,assignmentId,problemMetaJson){
  checkTeacherPassword_(password);
  const env=assignmentEnv_(assignmentId);key=String(key||'');
  if(!key)throw new Error('Thiếu KEY.');
  const p=ensureSheet_(getSpreadsheet_(),env.progressSheet,PROGRESS_HEADERS),rowIndex=findRowByKey_(p,key);
  if(!rowIndex)throw new Error('Không tìm thấy bài làm.');
  const rec=rowToObject_(PROGRESS_HEADERS,p.getRange(rowIndex,1,1,PROGRESS_HEADERS.length).getValues()[0]);
  const j=latestSubmitJudgeRaw_(rec.STUDENT_ID,rec.PROBLEM_ID,env);
  if(!j)throw new Error('Bài này chưa có kết quả Nộp & chấm để AI đối chiếu.');
  const meta=problemMetaFromJson_(problemMetaJson,rec.PROBLEM_ID),ev=aiEvidence_(rec,j,env,meta);
  if(String(j.VERDICT)==='ACCEPTED'){
    return {ok:true,model:'OJ',analysis:{level:'DAT',summary:'Bài đã vượt toàn bộ test ẩn của Online Judge.',issues:[],focus:'Không cần sửa logic.',feedback:'Bài của em đã vượt toàn bộ test. Em có thể xem lại cách viết để rút gọn và trình bày rõ hơn.',confidence:100}};
  }
  const instructions='Bạn là trợ lý chấm C++ cho giáo viên THCS bồi dưỡng học sinh giỏi. Online Judge là nguồn quyết định đúng/sai. Hãy phân tích dựa trên đề, code và test ẩn bị sai. Không đưa lời giải/code hoàn chỉnh. Chỉ ra nguyên nhân gần nhất, ngắn gọn, có tính sư phạm. Phản hồi cho học sinh tối đa 90 từ, dùng tiếng Việt, gợi mở để học sinh tự sửa.';
  const r=openAiJson_(instructions,JSON.stringify(ev),'teacher_code_analysis',aiSingleSchema_());
  return {ok:true,model:r.model,responseId:r.responseId,analysis:r.data,evidence:{failedCount:(ev.judge.failedTests||[]).length,passed:ev.judge.passed,total:ev.judge.total}};
}
function teacherAiAnalyzeFailed(password,assignmentId,problemMetaJson,limit){
  checkTeacherPassword_(password);
  const env=assignmentEnv_(assignmentId),ss=getSpreadsheet_();
  const rows=readObjects_(ensureSheet_(ss,env.progressSheet,PROGRESS_HEADERS),PROGRESS_HEADERS);
  const judges=readObjects_(ensureSheet_(ss,env.judgeSheet,JUDGE_HEADERS),JUDGE_HEADERS).filter(x=>String(x.MODE)==='SUBMIT');
  const latest=latestJudgeMapAll_(judges);
  const items=[];
  rows.forEach(rec=>{
    const j=latest[String(rec.STUDENT_ID)+'|'+String(rec.PROBLEM_ID)]||null;
    if(!j||!j.VERDICT||String(j.VERDICT)==='ACCEPTED')return;
    const meta=problemMetaFromJson_(problemMetaJson,rec.PROBLEM_ID);
    items.push(aiEvidence_(rec,j,env,meta));
  });
  items.sort((a,b)=>String(a.student).localeCompare(String(b.student),'vi')||a.problemId-b.problemId);
  const max=Math.max(1,Math.min(12,Number(limit)||8)),selected=items.slice(0,max);
  if(!selected.length)return {ok:true,model:'',analyses:[],remaining:0};
  const compact=selected.map(x=>({
    key:x.key,student:x.student,className:x.className,problemId:x.problemId,problemTitle:x.problemTitle,
    statement:x.statement,sourceCode:x.sourceCode,
    judge:x.judge
  }));
  const instructions='Bạn là trợ lý chấm nhanh C++ cho giáo viên THCS. Online Judge là nguồn quyết định đúng/sai. Với MỖI bài, phân tích nguyên nhân chính từ code và test sai. Không cung cấp code lời giải hoàn chỉnh. Viết summary và focus thật ngắn; feedback tối đa 70 từ, tiếng Việt, đủ để giáo viên có thể gửi sau khi duyệt.';
  const r=openAiJson_(instructions,JSON.stringify({submissions:compact}),'teacher_batch_analysis',aiBatchSchema_());
  const byKey={};selected.forEach(x=>byKey[x.key]=x);
  const analyses=(r.data.analyses||[]).map(a=>{
    const x=byKey[a.key]||{};
    return Object.assign({},a,{student:x.student||'',className:x.className||'',problemId:x.problemId||0,problemTitle:x.problemTitle||''});
  });
  return {ok:true,model:r.model,responseId:r.responseId,analyses:analyses,remaining:Math.max(0,items.length-selected.length),totalFailed:items.length};
}

