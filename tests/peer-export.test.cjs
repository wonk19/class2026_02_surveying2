const assert=require('node:assert/strict');
const C=require('../docs/assets/peer-core.js'),{collect,sanitize}=require('../01_공통코드/export-peer-records.cjs');
const directory=require('../docs/assets/peer-directory.json'),config=require('../docs/assets/peer-public-key.json');
async function main(){
 const t=directory.teams[0],id=t.leaderId,ratings=t.members.filter(m=>m.id!==id).map(m=>({target:m.id,value:'상'}));
 const envelope=await C.seal(directory,config,id,ratings);
 const absent=await C.seal(directory,config,id,ratings.map(r=>({...r,value:'미참여',reason:'가'.repeat(100)})));assert.equal(absent.cipher.length,envelope.cipher.length);assert(C.parse(C.issueBody(absent)));
 const issue={number:1,user:{id,login:'registered'},body:C.issueBody(envelope)+'\nACCIDENTAL PLAIN TEXT',title:'PRIVATE TEXT',updated_at:'2026-11-29T00:00:00Z'};
 const safe=sanitize(issue);assert(safe);assert(!JSON.stringify(safe).includes('PLAIN'));assert(!JSON.stringify(safe).includes('PRIVATE'));assert(!('body' in safe));assert(!('title' in safe));
 assert.equal(sanitize({...issue,user:{id:99999,login:'registered'}}),null);assert.equal(sanitize({...issue,pull_request:{}}),null);
 assert.equal(sanitize({...issue,body:'plaintext rating'}),null);
 assert.equal(sanitize({...issue,body:C.issueBody({...envelope,directory:'2026-11-29-v1'})}),null); // Retired trial round must never reappear.
 let n=0;const result=await collect(async()=>({ok:true,headers:{get:()=>++n===1?'rel="next"':''},json:async()=>[issue]}));assert.equal(result.records.length,2);
 await assert.rejects(()=>collect(async()=>({ok:false,status:403})),/previous data retained/);
 const url='https://github.com/wonk19/class2026_02_surveying2/issues/new?'+new URLSearchParams({title:'[1조][상호평가] 암호화 제출',body:C.issueBody(envelope)});assert(url.length<6000,`URL too long: ${url.length}`);
 console.log('PASS ciphertext-only snapshot, author filtering, pagination, fail-closed export, auto-filled GitHub URL ('+url.length+' chars)');
}
main().catch(e=>{console.error(e);process.exitCode=1});
