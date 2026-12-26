/** V3.0 Modular C++ Learning System — Đọc JSON thực hành; cache và bản dự phòng đã kiểm tra SHA-256.
 * Cùng dự án Apps Script; không thay đổi URL web app hoặc sheet cũ.
 */
const CPP_PRACTICE_BANK_BASE='https://raw.githubusercontent.com/ph0823/BDHS9/main/practice-banks/v3/';
const CPP_PRACTICE_BANK_MEM=Object.create(null);
function cppPracticeBankValidate_(raw,env){
  if(typeof raw!=='string'||sha256Text_(raw)!==env.bankSha256)throw new Error('Ngân hàng '+env.id+' không đúng phiên bản SHA-256.');
  var bank=JSON.parse(raw);
  if(!bank||bank.schemaVersion!==1||bank.assignmentId!==env.id||!bank.cases||Array.isArray(bank.cases)||typeof bank.cases!=='object'||!bank.titles||!bank.info)throw new Error('Ngân hàng '+env.id+' sai cấu trúc.');
  if(typeof bank.titles!=='object'||Array.isArray(bank.titles)||typeof bank.info!=='object'||Array.isArray(bank.info))throw new Error('Metadata ngân hàng không hợp lệ.');
  var keys=Object.keys(bank.cases);
  if(keys.length!==env.problemCount)throw new Error('Ngân hàng '+env.id+' thiếu bài.');
  for(var i=1;i<=env.problemCount;i++){
    var item=bank.cases[String(i)];
    if(env.useBankMeta&&(typeof bank.titles[String(i)]!=='string'||!bank.info[String(i)]||typeof bank.info[String(i)]!=='object'))throw new Error('Thiếu metadata bài '+i);
    if(!item||!['sample','hidden'].every(function(k){return Array.isArray(item[k])&&item[k].length>0&&item[k].every(function(tc){return Array.isArray(tc)&&tc.length===2&&typeof tc[0]==='string'&&typeof tc[1]==='string';});}))throw new Error('Bộ test '+env.id+' / '+i+' không hợp lệ.');
  }
  return bank;
}
function cppPracticeBankFetch_(env){
  var res=UrlFetchApp.fetch(CPP_PRACTICE_BANK_BASE+encodeURIComponent(env.bankFile),{muteHttpExceptions:true});
  if(res.getResponseCode()!==200)throw new Error('GitHub trả HTTP '+res.getResponseCode());
  return res.getContentText('UTF-8');
}
function cppPracticeBankCacheKey_(env){return 'CPP_PRACTICE_V3_'+env.bankSha256;}
function cppPracticeBankBackupKey_(env){return 'CPP_PRACTICE_V3_BACKUP_'+env.id+'_';}
function cppPracticeBankBackupRead_(env){
  var props=PropertiesService.getScriptProperties(),legacy=cppPracticeBankBackupKey_(env),prefixes=[legacy+env.bankSha256+'_',legacy],lastError='';
  for(var k=0;k<prefixes.length;k++){
    try{
      var prefix=prefixes[k],meta=JSON.parse(props.getProperty(prefix+'META')||'null');
      if(!meta||meta.hash!==env.bankSha256||!Number.isInteger(meta.parts)||meta.parts<1||meta.parts>100)continue;
      var chunks=[];for(var i=0;i<meta.parts;i++){var part=props.getProperty(prefix+i);if(!part)throw new Error('Thiếu phần dự phòng.');chunks.push(part);}
      var raw=Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(chunks.join('')),'application/x-gzip',env.bankFile+'.gz')).getDataAsString('UTF-8');
      cppPracticeBankValidate_(raw,env);return raw;
    }catch(e){lastError=errorText_(e);}
  }
  throw new Error('Chưa có bản dự phòng đúng phiên bản.'+(lastError?' '+lastError:''));

}
function cppPracticeBankBackupWrite_(raw,env){
  cppPracticeBankValidate_(raw,env);
  var encoded=Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(raw,'application/json',env.bankFile)).getBytes()),parts=encoded.match(/.{1,7000}/g)||[],prefix=cppPracticeBankBackupKey_(env)+env.bankSha256+'_',values={};
  if(!parts.length||parts.length>100)throw new Error('Ngân hàng quá lớn cho bản dự phòng.');
  parts.forEach(function(part,i){values[prefix+i]=part;});
  values[prefix+'META']=JSON.stringify({hash:env.bankSha256,parts:parts.length});
  var props=PropertiesService.getScriptProperties(),previous=JSON.parse(props.getProperty(prefix+'META')||'null');
  props.setProperties(values,false);
  cppPracticeBankValidate_(cppPracticeBankBackupRead_(env),env);
  if(previous&&Number.isInteger(previous.parts)&&previous.parts<=100)for(var i=parts.length;i<previous.parts;i++)props.deleteProperty(prefix+i);
}
function cppPracticeBankCachePut_(raw,env){try{CacheService.getScriptCache().put(cppPracticeBankCacheKey_(env),raw,21600);}catch(e){}}
function cppPracticeBank_(id){
  var env=assignmentEnv_(id);
  if(CPP_PRACTICE_BANK_MEM[env.id])return CPP_PRACTICE_BANK_MEM[env.id];
  var raw,bank;
  try{raw=CacheService.getScriptCache().get(cppPracticeBankCacheKey_(env));if(raw)bank=cppPracticeBankValidate_(raw,env);}catch(e){}
  if(!bank){
    try{raw=cppPracticeBankFetch_(env);bank=cppPracticeBankValidate_(raw,env);}
    catch(e){try{raw=cppPracticeBankBackupRead_(env);bank=cppPracticeBankValidate_(raw,env);}catch(backupErr){throw new Error('Chưa tải được ngân hàng thực hành '+env.id+'. Hãy thử lại hoặc báo giáo viên đồng bộ ngân hàng.');}}
    cppPracticeBankCachePut_(raw,env);
  }
  CPP_PRACTICE_BANK_MEM[env.id]=bank;return bank;
}
// Chạy trong trình chỉnh sửa Apps Script trước khi triển khai, không mở API cho học sinh.
function cppPrimePracticeBanks_(){
  var report=[];
  Object.keys(ASSIGNMENTS).forEach(function(id){
    var env=ASSIGNMENTS[id];
    try{var raw=cppPracticeBankFetch_(env),bank=cppPracticeBankValidate_(raw,env);cppPracticeBankBackupWrite_(raw,env);cppPracticeBankCachePut_(raw,env);CPP_PRACTICE_BANK_MEM[id]=bank;report.push({id:id,ok:true,problems:env.problemCount});}
    catch(e){report.push({id:id,ok:false,error:errorText_(e)});}
  });
  var result={ok:report.every(function(r){return r.ok;}),banks:report};
  Logger.log(JSON.stringify(result));return result;
}
