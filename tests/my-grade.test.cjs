const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=filename=>fs.readFileSync(path.join(__dirname,'..',filename),'utf8');
const html=read('docs/my-grade.html'),script=read('docs/assets/my-grade.js');
const page=(hash='')=>{
  const el=Object.create(null);
  for(const id of ['open-card','direct','badge','message']) {
    const tag=html.split('id="'+id+'"')[1].split('>')[0];
    el[id]={href:/href="([^"]+)"/.exec(tag)?.[1]?.replaceAll('&amp;','&')};
  }
  vm.runInNewContext(script,{location:{hash},URL,document:{getElementById:id=>el[id]}});
  return el;
};
function verifyRoute(view,target) {
  const url=new URL(view['open-card'].href);
  assert.equal(url.origin,'https://github.com');
  assert.equal(url.pathname,'/login');
  assert.deepEqual([...url.searchParams],[['return_to',target]]);
  assert.equal(view.direct.href,'https://github.com'+target);
}
const listing='/search?type=repositories&q=user%3Awonk19%20is%3Aprivate%20surveying2-2026-2-grade%20in%3Aname';
test('Board links to a working login page without public requests or browser keys',()=>{
  assert.match(read('docs/board.html'),/href="my-grade.html(?:\?[^"]*)?">내 성적 확인/);
  assert.doesNotMatch(html,/학생 성적 미등록|교수용 성적표|grade-preview|아직 등록되지/);
  assert.match(html,/github\.com\/notifications/);
  assert.match(html,/Accept invitation/);
  assert.doesNotMatch(html+script,/[a-f0-9]{32}/);
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html+script,/issues\/new|create issue|polling|setInterval|sessionStorage|localStorage|fetch\(|nonce|raw\.githubusercontent|my-grade-core|PRIVATE_GRADE_DATA|[0-9]{8,}/i);
  verifyRoute(page(),listing);
});
test('personal notice stays on a pinned private file and survives reload',()=>{
  const code='b'.repeat(32),rev='c'.repeat(40),hash='#card='+code+'.'+rev;
  const dest='/wonk19/surveying2-2026-2-grade-'+code+'/blob/'+rev+'/README.md';
  for (let i=0;i<2;i++) verifyRoute(page(hash),dest);
  assert.match(page(hash)['open-card'].textContent,/내 성적표/);
});
test('no account override, arbitrary return URL, branch substitution or HTML from user input',()=>{
  for (const h of ['#card=//example.org','#card='+ 'a'.repeat(32), '#card='+ 'a'.repeat(32)+'.main','#card='+ 'a'.repeat(32)+'.'+'b'.repeat(40)+'?x=1','#card=../../','#github=wonk19','#card=<script>']) verifyRoute(page(h),listing);
});
test('no issue-based grade action remains active',()=>{
  for(const f of fs.readdirSync(path.join(__dirname,'..','.github','workflows'))) {
    if(/\.ya?ml$/.test(f)) assert.doesNotMatch(read('.github/workflows/'+f),/PRIVATE_GRADE_DATA|respond-private-grade|내 성적 조회/);
  }
});
