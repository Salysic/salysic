const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');

// 静态资源目录中可能出现 node_modules 路径，部署平台会拒绝；统一改为 vendor
const nmDir = path.join(dist, 'assets', 'node_modules');
const vendorDir = path.join(dist, 'assets', 'vendor');
if (fs.existsSync(nmDir)) {
  fs.mkdirSync(vendorDir, { recursive: true });
  for (const ent of fs.readdirSync(nmDir)) {
    fs.renameSync(path.join(nmDir, ent), path.join(vendorDir, ent));
  }
  fs.rmSync(nmDir, { recursive: true, force: true });
}
function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(js|json|html|css)$/.test(ent.name)) out.push(p);
  }
  return out;
}
for (const file of walk(dist)) {
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes('assets/node_modules') || src.includes('assets\\\\node_modules')) {
    fs.writeFileSync(file, src.replace(/assets[\\/]+node_modules/g, 'assets/vendor'));
  }
}
const index = path.join(dist, 'index.html');
let html = fs.readFileSync(index, 'utf8');
const extra = `
    <meta name="description" content="智护方舟社区急救互助平台：长按呼救、就近调度、AED 导航与急救指导。青心守护，让每一次呼救都有人回应。" />
    <meta name="theme-color" content="#C8102E" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="智护方舟" />
    <link rel="manifest" href="./manifest.json" />
    <link rel="apple-touch-icon" href="./icon.png" />
    <style>html,body{background:#F5F6F8;overscroll-behavior-y:none}</style>
    <script>
      if ('serviceWorker' in navigator && location.protocol === 'https:') {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('./sw.js').catch(function () {});
        });
      }
    </script>
`;
html = html.replace('<html lang="en">', '<html lang="zh-CN">').replace('</head>', extra + '</head>');
fs.writeFileSync(index, html);
for (const f of ['manifest.json', 'sw.js', 'icon.png']) {
  fs.copyFileSync(path.join(__dirname, '..', 'public', f), path.join(dist, f));
}
console.log('postbuild-web: index.html branded, PWA assets copied');
