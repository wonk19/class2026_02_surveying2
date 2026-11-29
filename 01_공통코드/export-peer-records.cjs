// Public snapshot contains only whitelisted ciphertext and GitHub-authenticated metadata.
const fs=require('node:fs/promises'),path=require('node:path');
const C=require('../docs/assets/peer-core.js');
const directory=require('../docs/assets/peer-directory.json'),config=require('../docs/assets/peer-public-key.json');
const REPO='wonk19/class2026_02_surveying2';
function sanitize(i){
 if(i.pull_request||!Number.isSafeInteger(i.user?.id))return null;
 const e=C.parse(i.body);if(!e||e.keyId!==config.keyId||!C.eligible(directory,e,i.user.id))return null;
 return {number:i.number,user:{id:i.user.id,login:i.user.login},updated_at:i.updated_at,envelope:e};
}
async function collect(fetcher=fetch,token=process.env.GITHUB_TOKEN){
 const records=[];for(let page=1;;page++){
 const headers={Accept:'application/vnd.github+json'};if(token)headers.Authorization=`Bearer ${token}`;
 const r=await fetcher(`https://api.github.com/repos/${REPO}/issues?state=all&sort=created&direction=asc&per_page=100&page=${page}`,{headers});
 if(!r.ok)throw Error(`Peer snapshot failed (${r.status}); previous data retained`);
 const rows=await r.json();if(!Array.isArray(rows))throw Error('Invalid issue list');for(const row of rows){const v=sanitize(row);if(v)records.push(v);}
 if(!(r.headers.get('link')||'').includes('rel="next"'))break;
 }
 return {schema:1,repository:REPO,directory:directory.version,generatedAt:new Date().toISOString(),records};
}
async function main(){const data=await collect(),target=path.join(__dirname,'../docs/assets/peer-records.json');let previous;try{previous=JSON.parse(await fs.readFile(target,'utf8'));}catch{}
 if(previous?.directory===data.directory&&JSON.stringify(previous.records)===JSON.stringify(data.records)){console.log('Peer records unchanged');return;}
 await fs.writeFile(target,JSON.stringify(data,null,2)+'\n');console.log(`Exported ${data.records.length} encrypted submissions`);
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={collect,sanitize};
