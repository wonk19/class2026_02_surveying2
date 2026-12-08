(()=>{'use strict';
const $=id=>document.getElementById(id),C=MyGradeCore;
let active=null,busy=false,timer=null,expires=0;
function clear(){active=null;clearInterval(timer);timer=null;$('result').hidden=true;$('grade-details').replaceChildren();$('test-note').hidden=true;$('request').hidden=true;$('github-request').removeAttribute('href');$('prepare').disabled=false;}
function status(t){$('status').textContent=t;}
async function check(){
 if(!active||busy||document.hidden)return;if(Date.now()>expires){clear();status('조회 시간이 만료되었습니다. 새 요청을 준비해 주세요.');return;}
 busy=true;const current=active;
 try{
  const r=await fetch(`https://raw.githubusercontent.com/wonk19/class2026_02_surveying2/main/docs/assets/01_grade-responses/${current.request.nonce}.json?refresh=${Date.now()}`,{cache:'no-store',credentials:'omit'});
  if(r.status===404){status('응답 대기 중입니다. GitHub에서 Create issue까지 완료했는지 확인하세요.');return;}if(!r.ok)throw Error();
  const d=await C.open(current.request,current.key,await r.json());if(current!==active)return;
  clearInterval(timer);timer=null;
  if(d.status==='unreleased'){clear();status('이 GitHub 계정에 아직 등록된 성적이 없습니다.');return;}
  if(d.status!=='ready')throw Error();
  $('grade-details').replaceChildren();for(const [label,value] of [['이름',d.name],['학번',d.studentId],['출석점수',`${d.attendance} / 10`],['중간고사 점수',`${d.midterm} / 100`],['최종 학점',d.grade]]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;$('grade-details').append(dt,dd);}
  $('test-note').hidden=!d.test;$('result').hidden=false;$('request').hidden=true;active=null;status('본인 계정에 등록된 자료를 확인했습니다. 열람 후 종료해 주세요.');
 }catch{if(current===active)status('응답을 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.');}finally{busy=false;}
}
$('prepare').onclick=async()=>{clear();$('prepare').disabled=true;status('개인 조회를 준비하고 있습니다.');try{active=await C.createRequest();expires=Date.now()+15*60*1000;const body=C.issueBody(active.request);$('github-request').href='https://github.com/wonk19/class2026_02_surveying2/issues/new?'+new URLSearchParams({title:'[내 성적 조회] 개인 조회 요청',body});$('request').hidden=false;status('GitHub에서 본인 계정으로 Create issue를 누른 뒤 이 창으로 돌아오세요.');timer=setInterval(check,12000);}catch{clear();status('이 브라우저에서 조회 준비에 실패했습니다. 최신 브라우저에서 다시 시도해 주세요.');}};
$('check').onclick=check;$('close-result').onclick=()=>{clear();status('열람을 종료했습니다.');};window.addEventListener('focus',check);window.addEventListener('pagehide',clear);
})();
