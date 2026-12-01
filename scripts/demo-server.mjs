import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import {fileURLToPath} from 'node:url';import {dataset,uid} from '../fixtures/dataset.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),site=path.join(root,'dist');
export async function serve(port=59739){
 if(!fs.existsSync(site+'/index.html'))throw Error('Execute npm run build antes da demo');
 const fixture=fs.readFileSync(root+'/scripts/demo-browser.js','utf8');
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');
  res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; form-action 'self'");
  if(u.pathname.startsWith('/__tiles/')){res.setHeader('Content-Type','image/svg+xml');res.end('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e4eddf"/><path d="M0 128H256M128 0V256" stroke="#cddcc5"/><text x="16" y="245" font-size="11" fill="#52634b">Base ilustrativa · dados sintéticos</text></svg>');return;}
  const target=path.resolve(site,'.'+decodeURIComponent(u.pathname));if(target!==site&&!target.startsWith(site+path.sep)){res.writeHead(403);res.end();return;}
  const f=fs.existsSync(target)&&fs.statSync(target).isFile()?target:site+'/index.html';res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'})[path.extname(f)]||'text/html');
  let content=fs.readFileSync(f);if(f.endsWith('index.html')){const init='window.__SHOWCASE_DATA__='+JSON.stringify(dataset())+';window.__SHOWCASE_UID__='+uid.toString()+';';content=content.toString().replace('<head>','<head><script>'+init+fixture+'</script>');}
  else if(f.endsWith('.js'))content=content.toString().replaceAll('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png','/__tiles/{z}/{x}/{y}.svg');
  res.end(content);
 });await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));return server;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){await serve();console.log('Demo simulada: http://127.0.0.1:59739/admin — sem backend, sem envio real.');}