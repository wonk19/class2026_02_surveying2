(()=>{'use strict';
const $=id=>document.getElementById(id),C=PeerCore,REPO='wonk19/class2026_02_surveying2';
let directory,config,snapshot,actorId=null,key=null,ready=false,epoch=0;
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
function message(id,text,error=false){$(id).textContent=text;$(id).classList.toggle('error',error);}
async function json(url){const r=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('자료를 불러오지 못했습니다. 잠시 후 새로고침하세요.');return r.json();}
function hideEditor(){actorId=null;$('editor').hidden=true;$('rating-fields').replaceChildren();$('submit-box').hidden=true;$('encrypted-body').value='';$('submit-link').removeAttribute('href');}
function lock(){epoch++;key=null;$('key-file').value='';$('review-results').replaceChildren();message('review-state','열람을 종료했습니다.');}
function showTeam(){hideEditor();const t=directory.teams.find(t=>t.id===+$('team-select').value);if(!t)return;
 const leader=t.members.find(m=>m.id===t.leaderId),members=t.members.filter(m=>m.id!==t.leaderId);
 $('team-summary').textContent=`${t.id}조 · 총 ${t.members.length}명 · 조장 ${leader.name}`;
 $('leader-account').textContent=`${leader.name} · @${leader.login} 계정으로 제출`;
 $('leader-open').disabled=!ready;$('leader-open').onclick=()=>edit(leader.id);
 $('member-list').replaceChildren();for(const m of members){const row=el('div');row.className='peer-row';const name=el('div',m.name);name.append(el('small',`@${m.login}`));const b=el('button','작성');b.className='quiet';b.type='button';b.disabled=!ready;b.onclick=()=>edit(m.id);row.append(name,b);$('member-list').append(row);}
}
function edit(id){if(!ready)return;hideEditor();actorId=id;const a=C.actor(directory,id);const targets=a.leader?a.team.members.filter(m=>m.id!==id):a.team.members.filter(m=>m.id===a.team.leaderId);
 $('editor-heading').textContent=`${a.team.id}조 · ${a.member.name}의 ${a.leader?'조원':'조장'} 평가`;
 $('editor-account').textContent=`@${a.member.login} 본인의 GitHub 계정으로 제출하세요. 이름 선택만으로 본인 인증이 완료되지는 않습니다.`;
 for(const m of targets){const f=el('fieldset');f.className='rating-field';f.append(el('legend',m.name));const opts=el('div');opts.className='rating-options';for(const v of (a.leader?['상','중','하','미참여']:['상','중','하'])){const lab=el('label');const input=el('input');input.type='radio';input.name=`rating-${m.id}`;input.value=v;input.required=true;lab.append(input,document.createTextNode(C.ratingLabel(v)));opts.append(lab);}f.append(opts);if(a.leader){const reasonLabel=el('label','미참여 사유 (필수, 100자 이내)');reasonLabel.hidden=true;const reason=el('textarea');reason.name=`reason-${m.id}`;reason.maxLength=100;reason.rows=3;reason.disabled=true;reason.placeholder='맡은 업무, 수행하지 않은 내용, 다른 조원이 대신 수행한 내용을 적으세요.';reasonLabel.append(reason);f.append(reasonLabel);opts.addEventListener('change',()=>{const absent=opts.querySelector('input:checked')?.value==='미참여';reasonLabel.hidden=!absent;reason.disabled=!absent;reason.required=absent;});}$('rating-fields').append(f);}
 $('editor').hidden=false;$('editor').scrollIntoView({behavior:'smooth',block:'nearest'});
}
async function review(){if(!key||!snapshot)return;const run=++epoch,localKey=key;message('review-state','암호문과 작성 계정을 검증하는 중입니다.');
 const result=await C.review(directory,config,snapshot.records,localKey);if(run!==epoch||!key)return;
 $('review-results').replaceChildren();let completed=0,total=0;
 for(const t of directory.teams){const card=el('section');card.className='review-card';card.append(el('h3',`${t.id}조`));const leader=t.members.find(m=>m.id===t.leaderId),byLeader=result.latest[leader.id];total+=t.members.length;if(byLeader)completed++;
 card.append(el('h4',`조장 ${leader.name} → 조원`));const ul=el('ul');for(const m of t.members.filter(m=>m.id!==leader.id)){const rating=byLeader?.ratings.find(r=>r.target===m.id);const li=el('li',`${m.name}: ${rating?C.ratingLabel(rating.value):'미제출'}`);if(rating?.value==='미참여')li.append(el('p',`교수 검토 대기 · 사유: ${rating.reason}`));ul.append(li);}card.append(ul,el('h4','조원 → 조장'));const members=el('ul');for(const m of t.members.filter(m=>m.id!==leader.id)){const r=result.latest[m.id];if(r)completed++;members.append(el('li',`${m.name}: ${r?C.ratingLabel(r.ratings[0].value):'미제출'}`));}card.append(members);$('review-results').append(card);}
 if(result.errors.length){const p=el('p',`검증에서 제외된 제출: ${result.errors.map(e=>'#'+e.issue).join(', ')}. 유효한 이전 평가는 유지합니다.`);p.className='error';$('review-results').append(p);}
 message('review-state',`유효 제출 ${completed}/${total}명 · 갱신 ${new Date(snapshot.generatedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}`);
}
function showParticipation(){
 const groups=C.participation(directory,config,snapshot.records),body=$('participation-body');body.replaceChildren();
 let total=0,submitted=0;
 for(const t of groups){
  const members=[...t.members].sort((a,b)=>Number(b.leader)-Number(a.leader));
  const heading=el('tr');heading.className='participation-group-heading';
  const groupTitle=el('th',`${t.group}조`);groupTitle.colSpan=4;
  const count=el('span',`제출 ${members.filter(m=>m.submitted).length} / ${members.length}명`);count.className='group-submission-count';groupTitle.append(count);heading.append(groupTitle);body.append(heading);
  for(const [index,m] of members.entries()){total++;if(m.submitted)submitted++;
   const row=el('tr');row.className=m.leader?'participation-leader-row':'';
   const name=el('th',m.name);name.scope='row';
   if(m.leader){const badge=el('span','★ 조장');badge.className='leader-badge';name.append(badge);}
   const status=el('td'),badge=el('span',m.submitted?'제출':'미제출');badge.className=m.submitted?'submission-done':'submission-pending';status.append(badge);
   if(index===0){const group=el('td',`${t.group}조`);group.rowSpan=members.length;group.className='participation-group-cell';row.append(group);}
   row.append(name,el('td',m.leader?'조장 → 조원':'조원 → 조장'),status);body.append(row);
  }
 }
 message('participation-summary',`전체 ${total}명 · 제출 ${submitted}명 · 미제출 ${total-submitted}명`);
 $('participation-updated').textContent=`자료 갱신: ${new Date(snapshot.generatedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}`;
}
let refreshingParticipation=false;
async function fetchSnapshot(round){
 const stamp=Date.now(),urls=[`assets/peer-records.json?v=${stamp}`,`https://raw.githubusercontent.com/${REPO}/main/docs/assets/peer-records.json?v=${stamp}`];
 const versions=(await Promise.allSettled(urls.map(json))).filter(r=>r.status==='fulfilled').map(r=>r.value).filter(v=>v.schema===1&&Array.isArray(v.records)&&v.directory===round&&Number.isFinite(Date.parse(v.generatedAt)));
 if(!versions.length)throw Error('제출 자료를 불러오지 못했습니다. 새로고침 후 작성하세요.');
 return versions.sort((a,b)=>Date.parse(b.generatedAt)-Date.parse(a.generatedAt))[0];
}
async function refreshParticipation(){
 if(!ready||document.hidden||refreshingParticipation)return;
 refreshingParticipation=true;const currentDirectory=directory;
 try{
  const next=await fetchSnapshot(currentDirectory.version);
  if(!ready||directory!==currentDirectory)return;
  if(!snapshot||Date.parse(next.generatedAt)>=Date.parse(snapshot.generatedAt)){
   snapshot=next;showParticipation();
  }
  message('participation-auto',`30초마다 자동 확인 · 마지막 확인 ${new Date().toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul'})}`);
 }catch{
  if(ready&&directory===currentDirectory)message('participation-auto','자동 갱신 연결 지연 · 마지막 현황을 유지하며 다시 시도합니다.',true);
 }finally{refreshingParticipation=false;}
}
async function load(){ready=false;epoch++;$('participation-body').replaceChildren();message('participation-summary','제출 현황을 확인하는 중입니다.');$('participation-updated').textContent='';$('refresh').disabled=true;hideEditor();message('load-state','명단과 제출 자료를 확인하는 중입니다.');try{
 [directory,config]=await Promise.all([json('assets/peer-directory.json'),json('assets/peer-public-key.json')]);
 snapshot=await fetchSnapshot(directory.version);
 const selected=$('team-select').value;$('team-select').replaceChildren();for(const t of directory.teams){const opt=el('option',`${t.id}조`);opt.value=t.id;$('team-select').append(opt);}if(selected)$('team-select').value=selected;
 showParticipation();ready=true;$('team-select').disabled=false;showTeam();message('load-state','명단 확인 완료 · 제출 후 자동 반영까지 잠시 걸릴 수 있습니다. 최종 유효 여부는 교수 열람 시 검증합니다.');if(key)await review();
 }catch(e){message('participation-summary','제출 현황을 불러오지 못했습니다. 새로고침해 주세요.',true);message('load-state',e.message,true);$('leader-open').disabled=true;$('member-list').replaceChildren();}finally{$('refresh').disabled=false;}}
 $('rating-form').onsubmit=async event=>{event.preventDefault();if(!ready||!actorId||!event.currentTarget.reportValidity())return;const submit=event.currentTarget.querySelector('[type=submit]');submit.disabled=true;try{
 const a=C.actor(directory,actorId),ids=a.leader?a.team.members.filter(m=>m.id!==actorId).map(m=>m.id):[a.team.leaderId],f=new FormData(event.currentTarget);
 const ratings=ids.map(target=>{const value=f.get(`rating-${target}`);return value==='미참여'?{target,value,reason:String(f.get(`reason-${target}`)||'').trim()}:{target,value};});const envelope=await C.seal(directory,config,actorId,ratings),body=C.issueBody(envelope);
 const title=`[${a.team.id}조][상호평가] 암호화 제출`,url=`https://github.com/${REPO}/issues/new?${new URLSearchParams({title,body})}`,long=url.length>6000;
 $('submit-link').href=long?`https://github.com/${REPO}/issues/new?${new URLSearchParams({title})}`:url;$('submit-link').dataset.copy=String(long);$('encrypted-body').value=body;$('encrypted-body').hidden=!long;
 message('submit-message',long?'GitHub에서 제출을 누르면 암호문 전체를 복사합니다. GitHub 본문에 붙여넣고 Create issue를 누르세요. 아직 제출되지 않았습니다.':'GitHub에 암호문이 자동으로 채워집니다. 본인 계정을 확인하고 Create issue를 누르세요. 아직 제출되지 않았습니다.');$('submit-box').hidden=false;$('submit-box').scrollIntoView({behavior:'smooth',block:'nearest'});
 }catch(e){message('editor-account',e.message,true);}finally{submit.disabled=false;}};
 $('rating-form').oninput=$('rating-form').onchange=()=>{$('submit-box').hidden=true;$('submit-link').removeAttribute('href');$('encrypted-body').value='';};
 $('submit-link').onclick=async e=>{if(e.currentTarget.dataset.copy!=='true')return;try{await navigator.clipboard.writeText($('encrypted-body').value);}catch{e.preventDefault();$('encrypted-body').hidden=false;$('encrypted-body').focus();$('encrypted-body').select();message('submit-message','자동 복사가 차단되었습니다. 선택된 암호문을 복사하고 GitHub에서 제출을 다시 누르세요.');$('submit-link').dataset.copy='false';}};
 $('key-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;lock();try{if(file.size>20000)throw Error('열람 키 파일을 확인하세요.');key=await C.importPrivate(JSON.parse(await file.text()),config);await review();}catch{lock();message('review-state','이 수업의 교수 열람 키 파일인지 확인하세요.',true);}};
 $('team-select').onchange=showTeam;$('refresh').onclick=load;$('cancel').onclick=hideEditor;$('lock').onclick=lock;
 setInterval(refreshParticipation,30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshParticipation();});
 window.addEventListener('focus',refreshParticipation);
 window.addEventListener('pageshow',refreshParticipation);
 window.addEventListener('pagehide',()=>{lock();hideEditor();});load();
})();
