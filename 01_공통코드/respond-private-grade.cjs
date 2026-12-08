const fs=require('node:fs/promises');
const C=require('../docs/assets/my-grade-core.js');
const directory=require('../docs/assets/peer-directory.json');
const REPO='wonk19/class2026_02_surveying2',OWNER=40270480;
function requestFromEvent(event){
 if(event.action!=='opened'||event.repository?.full_name!==REPO||event.issue?.pull_request||event.issue?.user?.id!==event.sender?.id)return null;
 const actor=event.issue.user.id;
 if(actor!==OWNER&&!directory.teams.some(t=>t.members.some(m=>m.id===actor)))return null;
 const q=C.parse(event.issue.body);return q?{q,actor}:null;
}
function payloadFor(store,actor){
 if(store.course!==C.COURSE||!store.records||typeof store.records!=='object')throw Error('Invalid configuration');
 const d=Object.hasOwn(store.records,String(actor))?store.records[String(actor)]:null;
 if(!d)return {status:'unreleased'};
 if(typeof d.name!=='string'||d.name.length>100||typeof d.studentId!=='string'||!/^\d{6,15}$/.test(d.studentId)||!Number.isFinite(d.attendance)||d.attendance<0||d.attendance>10||!Number.isFinite(d.midterm)||d.midterm<0||d.midterm>100||!['A+','A0','B+','B0','C+'].includes(d.grade))throw Error('Invalid configuration');
 // Explicit whitelist: never serialize the grade store or other students.
 return {status:'ready',test:actor===OWNER&&d.test===true,name:d.name,studentId:d.studentId,attendance:d.attendance,midterm:d.midterm,grade:d.grade};
}
async function respond(event,store){const r=requestFromEvent(event);if(!r)return null;return {nonce:r.q.nonce,envelope:await C.seal(r.q,r.actor,payloadFor(store,r.actor))};}
async function main(){
 const event=JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
 if(!requestFromEvent(event))return;
 const result=await respond(event,JSON.parse(process.env.PRIVATE_GRADE_DATA||'{}'));
 const url=`https://api.github.com/repos/${REPO}/contents/docs/assets/01_grade-responses/${result.nonce}.json`;
 const headers={Authorization:`Bearer ${process.env.GITHUB_TOKEN}`,Accept:'application/vnd.github+json','Content-Type':'application/json'};
 const check=await fetch(url,{headers});if(check.ok)return;if(check.status!==404)throw Error('Storage check failed');
 const content=Buffer.from(JSON.stringify(result.envelope)+'\n').toString('base64');
 const r=await fetch(url,{method:'PUT',headers,body:JSON.stringify({message:'Publish encrypted grade response',content,branch:'main'})});
 if(!r.ok)throw Error('Encrypted response storage failed');
 console.log('Encrypted response stored. No grade data logged.');
}
if(require.main===module)main().catch(()=>{console.error('Private grade request failed. No personal data logged.');process.exitCode=1});
module.exports={requestFromEvent,payloadFor,respond};
