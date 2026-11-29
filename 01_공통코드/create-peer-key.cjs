// Usage: node create-peer-key.cjs PRIVATE_PATH_OUTSIDE_REPO PUBLIC_CONFIG_PATH
const fs=require('node:fs'),path=require('node:path'),{webcrypto}=require('node:crypto');
async function main(){
 const [privatePath,publicPath]=process.argv.slice(2);if(!privatePath||!publicPath)throw Error('Both output paths required');
 const repo=path.resolve(__dirname,'..'),target=path.resolve(privatePath);
 const rel=path.relative(repo,target);if(!rel.startsWith('..')&&!path.isAbsolute(rel))throw Error('Private key must be outside repository');
 if(fs.existsSync(target)||fs.existsSync(publicPath))throw Error('Refusing to replace an existing key');
 const pair=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']);
 const publicKey=await webcrypto.subtle.exportKey('jwk',pair.publicKey),privateKey=await webcrypto.subtle.exportKey('jwk',pair.privateKey);
 const keyId=webcrypto.randomUUID(),course='surveying2-2026-2';
 fs.writeFileSync(target,JSON.stringify({course,keyId,privateKey},null,2),{flag:'wx',mode:0o600});
 fs.writeFileSync(publicPath,JSON.stringify({course,keyId,publicKey},null,2)+'\n',{flag:'wx'});
 console.log('Created private key outside repository and public encryption configuration.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
