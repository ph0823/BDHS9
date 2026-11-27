const JUDGE_DIAGNOSTICS_P2 = {
  4:{
    1:'A_CONTAINS_B', 2:'B_CONTAINS_A',
    3:'DISJOINT_REVERSE', 4:'DISJOINT_FORWARD',
    5:'TOUCHING_FORWARD', 6:'TOUCHING_REVERSE',
    7:'OVERLAP_FORWARD', 8:'OVERLAP_REVERSE',
    9:'PRIORITY_A_CONTAINS_POINT', 10:'PRIORITY_B_CONTAINS_POINT'
  },
  5:{
    1:'OVERLAP_FORWARD', 2:'OVERLAP_REVERSE',
    3:'DISJOINT_REVERSE', 4:'DISJOINT_FORWARD',
    5:'NEGATIVE_OVERLAP', 6:'EQUAL_INTERVAL',
    7:'POINT_INSIDE', 8:'POINT_INSIDE_NEGATIVE',
    9:'NEGATIVE_OVERLAP_REVERSE', 10:'EXTREME_RANGE'
  }
};

function diagnosticHintsForStudent_(assignmentId,problemId,details){
  if(String(assignmentId)!=='IF_W4_P2') return [];
  problemId=Number(problemId);
  if(problemId!==4 && problemId!==5) return [];
  const failed=(details||[]).filter(x=>String(x.verdict||'')!=='ACCEPTED').map(x=>Number(x.test));
  if(!failed.length) return [];
  const tags=failed.map(i=>(JUDGE_DIAGNOSTICS_P2[problemId]||{})[i]||'').filter(Boolean);
  const out=[];
  if(problemId===4){
    if(tags.some(x=>/DISJOINT/.test(x))) out.push('Kiểm tra điều kiện rời nhau theo CẢ HAI hướng: A nằm trái B và B nằm trái A.');
    if(tags.some(x=>/TOUCHING/.test(x))) out.push('Kiểm tra tiếp xúc theo CẢ HAI hướng. Hai đoạn chỉ có đúng một điểm chung mới là TOUCHING.');
    if(tags.some(x=>/OVERLAP/.test(x))) out.push('Kiểm tra chồng lấn theo CẢ HAI hướng; không nên dùng một điều kiện OR quá rộng khiến nhiều trường hợp đều thành OVERLAP.');
    if(tags.some(x=>/CONTAINS|PRIORITY/.test(x))) out.push('Kiểm tra đúng thứ tự ưu tiên: EQUAL → chứa nhau → DISJOINT → TOUCHING → OVERLAP. Đoạn một điểm vẫn có thể bị đoạn kia chứa.');
  }else if(problemId===5){
    if(tags.some(x=>/DISJOINT/.test(x))) out.push('Kiểm tra trường hợp hai đoạn rời nhau theo CẢ HAI hướng.');
    if(tags.some(x=>/POINT/.test(x))) out.push('Nếu L = R thì giao là một điểm L R, KHÔNG phải EMPTY.');
    if(tags.some(x=>/OVERLAP|EQUAL/.test(x))) out.push('Cách an toàn: L = max(a,c), R = min(b,d); nếu L > R thì EMPTY, ngược lại in L R.');
    if(tags.some(x=>/EXTREME/.test(x))) out.push('Dữ liệu có thể tới ±10^18; dùng long long và tránh phép tính không cần thiết.');
  }
  return [...new Set(out)];
}

function diagnosticTagsForTeacher_(assignmentId,problemId,details){
  if(String(assignmentId)!=='IF_W4_P2') return [];
  problemId=Number(problemId);
  const map=JUDGE_DIAGNOSTICS_P2[problemId]||{};
  return (details||[]).filter(x=>String(x.verdict||'')!=='ACCEPTED')
    .map(x=>({test:Number(x.test),tag:map[Number(x.test)]||'OTHER'}));
}


// FOR_P1: 15 bài, mỗi bài 3 test mẫu + 2 test kiểm tra thêm.
