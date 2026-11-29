const assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const C=require('../docs/assets/peer-core.js');
const dir={version:'test-v1',teams:[{id:1,leaderId:11,members:[{name:'Leader',id:11},{name:'A',id:12},{name:'B',id:13}]},{id:2,leaderId:21,members:[{name:'Other',id:21},{name:'Other B',id:22}]}]};
async function main(){
 const pair=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
 const config={keyId:'test',publicKey:await webcrypto.subtle.exportKey('jwk',pair.publicKey)};
 const key=await C.importPrivate({course:C.COURSE,keyId:'test',privateKey:await webcrypto.subtle.exportKey('jwk',pair.privateKey)},config);
 const make=(number,id,envelope)=>({number,user:{id,login:'u'+id},envelope});
 const a=await C.seal(dir,config,11,[{target:12,value:'상'},{target:13,value:'하'}]);
 const same=await C.seal(dir,config,11,[{target:12,value:'상'},{target:13,value:'하'}]);assert.notEqual(a.cipher,same.cipher);assert.notEqual(a.wrapped,same.wrapped);
 const low=await C.seal(dir,config,11,[{target:12,value:'하'},{target:13,value:'중'}]);assert.equal(a.cipher.length,low.cipher.length);
 const body=C.issueBody(a);assert(!body.includes('"ratings"'));assert(!body.includes('"value"'));assert.deepEqual(C.parse(body),a);
 const valid=await C.open(dir,config,make(1,11,a),key);assert.equal(valid.ratings[0].value,'상');
 await assert.rejects(()=>C.open(dir,config,make(2,12,a),key));
 await assert.rejects(()=>C.open(dir,config,make(2,21,a),key));
 await assert.rejects(()=>C.open(dir,config,make(2,11,{...a,group:2}),key));
 await assert.rejects(()=>C.open(dir,config,make(2,11,{...a,cipher:(a.cipher[0]==='A'?'B':'A')+a.cipher.slice(1)}),key));
 await assert.rejects(()=>C.open(dir,config,make(2,11,{...a,directory:'forged'}),key));
 await assert.rejects(()=>C.seal(dir,config,12,[{target:13,value:'상'}]));
 await assert.rejects(()=>C.seal(dir,config,11,[{target:11,value:'상'},{target:13,value:'중'}]));
 await assert.rejects(()=>C.seal(dir,config,11,[{target:12,value:'상'},{target:12,value:'중'}]));
 await assert.rejects(()=>C.seal(dir,config,11,[{target:12,value:'상'}]));
 await assert.rejects(()=>C.seal(dir,config,11,[{target:12,value:'10'},{target:13,value:'하'}]));
 const member=await C.seal(dir,config,12,[{target:11,value:'중'}]);
 // Even if an attacker changes the outer identity to their account, GCM binds it.
 await assert.rejects(()=>C.open(dir,config,make(2,13,{...member,actor:13}),key));
 const report=await C.review(dir,config,[make(1,11,a),make(2,12,member),make(3,11,low),make(4,11,{...a,cipher:'broken'})],key);
 assert.equal(report.latest[11].issue,3);assert.equal(report.latest[11].ratings[0].value,'하');assert.equal(report.latest[12].ratings[0].value,'중');assert.equal(report.errors.length,1);
 const wrong=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
 await assert.rejects(()=>C.open(dir,config,make(1,11,a),wrong.privateKey));
 assert(!C.parse('<!-- survey2-peer-v1\n{}\n-->'));assert(!C.parse('plaintext 상'));
 console.log('PASS peer privacy, randomized/fixed-length ciphertext, instructor decryption, author binding, cross-team denial, self/duplicate/missing targets, rating bounds, tampering, stale directory, latest valid revision, wrong key');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
