const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('docs/assets/peer.js','utf8');
const fn=source.slice(source.indexOf('async function refreshParticipation(){'),source.indexOf('async function load(){'));
let resolve,fail=false,calls=0,renders=0,messages=[];
const ctx={ready:true,document:{hidden:false},refreshingParticipation:false,directory:{version:'official'},snapshot:{generatedAt:'2026-12-02T01:00:00Z'},Date,
 fetchSnapshot:()=>{calls++;return fail?Promise.reject(Error('offline')):new Promise(r=>resolve=r)},showParticipation:()=>renders++,message:(...x)=>messages.push(x)};
vm.createContext(ctx);vm.runInContext(fn,ctx);
(async()=>{
 const first=ctx.refreshParticipation();await ctx.refreshParticipation();assert.equal(calls,1);
 resolve({generatedAt:'2026-12-02T02:00:00Z',records:[]});await first;assert.equal(renders,1);
 const second=ctx.refreshParticipation();resolve({generatedAt:'2026-12-02T00:00:00Z'});await second;assert.equal(renders,1);assert.equal(ctx.snapshot.generatedAt,'2026-12-02T02:00:00Z');
 fail=true;await ctx.refreshParticipation();assert.equal(ctx.snapshot.generatedAt,'2026-12-02T02:00:00Z');assert.equal(messages.at(-1)[2],true);
 ctx.document.hidden=true;const before=calls;await ctx.refreshParticipation();assert.equal(calls,before);ctx.document.hidden=false;
 fail=false;const stale=ctx.refreshParticipation();ctx.directory={version:'new-round'};resolve({generatedAt:'2026-12-02T03:00:00Z'});await stale;assert.equal(renders,1);
 assert(!/hideEditor|showTeam|review\(|rating-fields|actorId|epoch/.test(fn));assert(source.includes('setInterval(refreshParticipation,30000)'));
 console.log('PASS: automatic refresh, overlap prevention, hidden tab skip, stale request rejection, no rollback, offline retention, editor and private review untouched');
})().catch(e=>{console.error(e);process.exitCode=1});
