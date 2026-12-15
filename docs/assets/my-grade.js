// Optional direct notice links for future recipients. This page has no access to grades.
// A locator never grants access. GitHub checks the account on every repository request.
(function () {
  'use strict';
  const owner = 'wonk19';
  const prefix = 'surveying2-2026-2-grade-';
  // The commit pins the original notice. No credentials or grades pass through Pages.
  const match = /^#card=([a-f0-9]{32})\.([a-f0-9]{40})$/.exec(location.hash);
  if (!match) return;
  const path = '/' + owner + '/' + prefix + match[1] + '/blob/' + match[2] + '/README.md';
  const login = new URL('https://github.com/login');
  login.searchParams.set('return_to', path);
  const open = document.getElementById('open-card');
  open.href = login.href;
  open.textContent = 'GitHub로 내 성적표 열기 ↗';
  document.getElementById('direct').href = 'https://github.com' + path;
  document.getElementById('badge').textContent = '개인 전용';
  document.getElementById('message').textContent = '처음에는 수업에 등록한 계정으로 개인 성적표 초대를 수락하세요. 이후 같은 계정으로 바로 열 수 있습니다.';
})();
