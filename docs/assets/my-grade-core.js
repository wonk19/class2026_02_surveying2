(function(root){
'use strict';
const COURSE='surveying2-2026-2',MARK='survey2-grade-request-v1';
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)));
const un64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
function validRequest(q){return q&&Object.keys(q).sort().join(',')==='course,nonce,publicKey,v'&&q.v===1&&q.course===COURSE&&/^[a-f0-9]{32}$/.test(q.nonce)&&q.publicKey&&Object.keys(q.publicKey).sort().join(',')==='e,kty,n'&&q.publicKey.kty==='RSA'&&q.publicKey.e==='AQAB'&&/^[A-Za-z0-9_-]{512}$/.test(q.publicKey.n);}
function parse(body){if(typeof body!=='string'||body.length>3000)return null;const m=/<!-- survey2-grade-request-v1\n([^]*?)\n-->/.exec(body);if(!m)return null;try{const q=JSON.parse(m[1]);return validRequest(q)?q:null;}catch{return null;}}
async function createRequest(){
 const pair=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']);
 const pub=await crypto.subtle.exportKey('jwk',pair.publicKey),nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 return {request:{v:1,course:COURSE,nonce,publicKey:{kty:pub.kty,n:pub.n,e:pub.e}},key:pair.privateKey};
}
async function fingerprint(q){return b64(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(q))));}
function header(e){return {v:1,course:COURSE,nonce:e.nonce,actor:e.actor,requestHash:e.requestHash};}
function issueBody(q){if(!validRequest(q))throw Error('Invalid request');return '본인 성적 조회 요청입니다. 본문을 수정하지 마세요. 성적과 개인 열람키는 포함되어 있지 않습니다.\n\n<!-- '+MARK+'\n'+JSON.stringify(q)+'\n-->';}
async function seal(q,actor,payload){
 if(!validRequest(q)||!Number.isSafeInteger(actor))throw Error('Invalid request');
 const h={v:1,course:COURSE,nonce:q.nonce,actor,requestHash:await fingerprint(q)};
 const pub=await crypto.subtle.importKey('jwk',q.publicKey,{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
 const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
 const plain=enc.encode(JSON.stringify({...payload,...h}));if(plain.length>2048)throw Error('Payload too large');
 const padded=new Uint8Array(2048);padded.fill(32);padded.set(plain);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},pub,await crypto.subtle.exportKey('raw',aes));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(h))},aes,padded);
 return {...h,iv:b64(iv),wrapped:b64(wrapped),cipher:b64(cipher)};
}
async function open(q,key,e){
 if(e.v!==1||e.course!==COURSE||e.nonce!==q.nonce||e.requestHash!==await fingerprint(q)||!Number.isSafeInteger(e.actor))throw Error('다른 조회 요청의 응답입니다.');
 const raw=await crypto.subtle.decrypt({name:'RSA-OAEP'},key,un64(e.wrapped));
 const aes=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(e.iv),additionalData:enc.encode(JSON.stringify(header(e)))},aes,un64(e.cipher));
 const d=JSON.parse(dec.decode(plain));if(Object.entries(header(e)).some(([k,v])=>d[k]!==v))throw Error('응답 검증 실패');return d;
}
const api={COURSE,validRequest,parse,createRequest,fingerprint,issueBody,seal,open};
if(typeof module!=='undefined')module.exports=api;else root.MyGradeCore=api;
})(typeof window!=='undefined'?window:globalThis);
