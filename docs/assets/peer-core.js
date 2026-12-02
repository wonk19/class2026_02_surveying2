(function(root){
'use strict';
const COURSE='surveying2-2026-2',MARK='survey2-peer-v1';
const MULTIPLIERS=Object.freeze({'상':1,'중':0.95,'하':0.85});
const BASE_PERCENT=85,BONUS_PERCENT=Object.freeze({'상':15,'중':10,'하':0});
function ratingLabel(value){return value==='미참여'?'미참여 · 교수 별도 결정':value==='하'?'하 · 가산 없음':`${value} · ${BONUS_PERCENT[value]}% 가산`;}
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function fingerprint(value){return b64(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(value))));}
function actor(directory,id){for(const t of directory.teams){const m=t.members.find(m=>m.id===id);if(m)return {team:t,member:m,leader:t.leaderId===id};}return null;}
function eligible(directory,e,id){
 const a=actor(directory,id);
 return !!a&&e.v===1&&e.course===COURSE&&e.directory===directory.version&&e.actor===id&&e.group===a.team.id&&e.kind===(a.leader?'leader-members':'member-leader');
}
function parse(body){
 if(typeof body!=='string'||body.length>18000)return null;
 const m=/<!-- survey2-peer-v1\n([^]*?)\n-->/.exec(body);if(!m)return null;
 try{const e=JSON.parse(m[1]);if(!e||e.v!==1||!['iv','wrapped','cipher','keyId','directory'].every(k=>typeof e[k]==='string'))return null;
 if(!/^[A-Za-z0-9+/=]{16}$/.test(e.iv)||! /^[A-Za-z0-9+/=]{512}$/.test(e.wrapped)||! /^[A-Za-z0-9+/=]{40,14000}$/.test(e.cipher))return null;
 return {v:1,course:e.course,directory:e.directory,actor:e.actor,group:e.group,kind:e.kind,keyId:e.keyId,iv:e.iv,wrapped:e.wrapped,cipher:e.cipher};}catch{return null;}
}
function header(e){return {v:1,course:COURSE,directory:e.directory,actor:e.actor,group:e.group,kind:e.kind,keyId:e.keyId};}
function validRatings(directory,e,ratings){
 const a=actor(directory,e.actor);if(!a||!eligible(directory,e,e.actor)||!Array.isArray(ratings))return false;
 const ids=a.leader?a.team.members.filter(m=>m.id!==a.member.id).map(m=>m.id):[a.team.leaderId];
 return ratings.length===ids.length&&ratings.every(r=>r&&typeof r==='object')&&new Set(ratings.map(r=>r.target)).size===ids.length&&ratings.every(r=>ids.includes(r.target)&&(r.reason===undefined||(typeof r.reason==='string'&&r.reason.length<=100))&&(['상','중','하'].includes(r.value)||(a.leader&&r.value==='미참여'&&typeof r.reason==='string'&&r.reason.trim().length>0)));
}
async function seal(directory,config,id,ratings){
 const a=actor(directory,id);if(!a)throw Error('확인된 조원 계정이 아닙니다.');
 const h={v:1,course:COURSE,directory:directory.version,actor:id,group:a.team.id,kind:a.leader?'leader-members':'member-leader',keyId:config.keyId};
 if(!validRatings(directory,h,ratings))throw Error('평가 대상·등급과 미참여 사유(1~100자)를 확인하세요.');
 const pub=await crypto.subtle.importKey('jwk',config.publicKey,{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
 const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));
 const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,await crypto.subtle.exportKey('raw',aes));
 const payload=enc.encode(JSON.stringify({...h,ratings,nonce:b64(crypto.getRandomValues(new Uint8Array(16)))}));
 // Fixed-size plaintext prevents score-dependent ciphertext lengths.
 if(payload.length>2048)throw Error('평가 데이터가 너무 큽니다.');const padded=new Uint8Array(2048);padded.fill(32);padded.set(payload);
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(h))},aes,padded);
 return {...h,iv:b64(iv),wrapped:b64(wrapped),cipher:b64(cipher)};
}
async function importPrivate(file,config){
 if(file.course!==COURSE||file.keyId!==config.keyId||file.privateKey?.n!==config.publicKey.n||file.privateKey?.e!==config.publicKey.e)throw Error('이 수업의 교수 열람 키가 아닙니다.');
 return crypto.subtle.importKey('jwk',file.privateKey,{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt']);
}
async function open(directory,config,record,key){
 const e=record.envelope;if(!eligible(directory,e,record.user.id)||e.keyId!==config.keyId)throw Error('작성 계정 또는 평가 권한 불일치');
 const raw=await crypto.subtle.decrypt({name:'RSA-OAEP'},key,un64(e.wrapped));
 const aes=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);
 const h=header(e),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(e.iv),additionalData:enc.encode(JSON.stringify(h))},aes,un64(e.cipher));
 const d=JSON.parse(dec.decode(plain));
 if(Object.keys(h).some(k=>d[k]!==h[k])||!validRatings(directory,e,d.ratings))throw Error('평가 내용 또는 대상 불일치');
 return d;
}
async function review(directory,config,records,key){
 const latest={},errors=[];
 for(const r of [...records].sort((a,b)=>a.number-b.number)){
  try{const d=await open(directory,config,r,key);latest[d.actor]={...d,issue:r.number,updatedAt:r.updated_at};}
  catch{errors.push({issue:r.number,reason:'권한 또는 암호문 검증 실패 — 평가에 반영하지 않음'});}
 }
 return {latest,errors};
}
// Public participation only: never decrypt or return evaluation content.
function participation(directory,config,records){
 const submitted=new Set();
 for(const r of records||[]){const e=r?.envelope;
  if(e&&e.keyId===config.keyId&&eligible(directory,e,r.user?.id))submitted.add(r.user.id);
 }
 return directory.teams.map(t=>({group:t.id,members:t.members.map(m=>({name:m.name,leader:m.id===t.leaderId,submitted:submitted.has(m.id)}))}));
}
function issueBody(envelope){return '조원 상호평가 암호화 제출입니다. 평가 점수나 열람 키를 본문·댓글에 추가하지 마세요.\n\n<!-- '+MARK+'\n'+JSON.stringify(envelope)+'\n-->';}
const api={COURSE,MULTIPLIERS,BASE_PERCENT,BONUS_PERCENT,ratingLabel,actor,eligible,parse,fingerprint,validRatings,seal,importPrivate,open,review,participation,issueBody};
if(typeof module!=='undefined')module.exports=api;else root.PeerCore=api;
})(typeof window!=='undefined'?window:globalThis);
