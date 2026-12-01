// Injetado somente pelo servidor local de demonstração; nunca pelo build normal.
(()=>{
 const NativeDate=Date,fixed=NativeDate.parse('2026-11-27T15:00:00Z'),started=NativeDate.now();
 window.Date=class extends NativeDate { constructor(...args){super(...(args.length?args:[fixed+NativeDate.now()-started]));} static now(){return fixed+NativeDate.now()-started;} };
 const data=window.__SHOWCASE_DATA__,uid=window.__SHOWCASE_UID__;
 const role=location.pathname.startsWith('/cliente')?'cliente':location.pathname.startsWith('/empresa')?'empresa':location.pathname.startsWith('/produtor')?'produtor':'admin';
 const user=data.profiles.find(x=>x.role===role),token=btoa('{}')+'.'+btoa(JSON.stringify({sub:user.id,exp:4102444800}))+'.synthetic';
 localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:token,refresh_token:'synthetic',expires_at:4102444800,user:{...user,aud:'authenticated',role:'authenticated'}}));
 localStorage.setItem('meliponi-admin-context:'+user.id,data.contextos_operacionais[0].id);
 delete Navigator.prototype.serviceWorker;
 window.addEventListener('beforeinstallprompt',event=>event.stopImmediatePropagation(),true);
 const mode=new URLSearchParams(location.search).get('state');
 window.__demo={writes:[],calls:[],cameraTracks:[],role};
 navigator.geolocation.getCurrentPosition=ok=>ok({coords:{latitude:-15.7,longitude:-47.8}});
 if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=640;c.height=480;const ctx=c.getContext('2d');ctx.fillStyle='#F0F6ED';ctx.fillRect(0,0,640,480);ctx.fillStyle='#265902';ctx.font='24px sans-serif';ctx.fillText('Câmera simulada',210,230);const stream=c.captureStream(5);window.__demo.cameraTracks.push(...stream.getTracks());return stream;};
 window.BarcodeDetector=class{static async getSupportedFormats(){return ['qr_code']}async detect(){return new URLSearchParams(location.search).has('scan')?[{rawValue:location.origin+'/rastreio/'+uid(30),format:'qr_code',boundingBox:{width:200,height:200},cornerPoints:[]}]:[]}};
 // Recibos sintéticos no IndexedDB exclusivo deste origin; nenhuma limpeza global.
 window.__demoReady=new Promise(resolve=>{const request=indexedDB.open('manejosConfirmados',2);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('keyvaluepairs'))request.result.createObjectStore('keyvaluepairs')};request.onerror=()=>resolve();request.onsuccess=()=>{const db=request.result;const tx=db.transaction('keyvaluepairs','readwrite');for(const m of data.manejos)tx.objectStore('keyvaluepairs').put({manejo_id:m.id,produtor_id:uid(3),filha:m.dividiu?data.colmeias[1]:null},m.id);tx.oncomplete=()=>{db.close();resolve()};};});
 const native=window.fetch;
 window.fetch=async(input,init={})=>{
  const u=new URL(typeof input==='string'?input:input.url,location.href);if(u.origin===location.origin)return native(input,init);
  if(u.hostname!=='127.0.0.1'||u.port!=='57321')throw Error('Demo bloqueou rede externa');
  const table=u.pathname.split('/').at(-1),method=init.method||'GET',readRpc=['admin_operacao_snapshot','ler_indicadores_cliente','get_historico_adocao','get_rastreio_publico'];window.__demo.calls.push(table);
  if(!['GET','HEAD'].includes(method)&&!readRpc.includes(table)){window.__demo.writes.push(table);return new Response(JSON.stringify({message:'Demonstração: escrita não executada.'}),{status:409,headers:{'Content-Type':'application/json'}});}
  let rows=structuredClone(data[table]||[]);
  if(table==='admin_operacao_snapshot')rows={contexto:data.contextos_operacionais[0],colmeias:data.colmeias.filter(x=>x.empresa_dona_id===uid(2)),equipe:data.profiles.filter(x=>x.empresa_id===uid(2)),disponiveis:[]};
  else if(table==='ler_indicadores_cliente')rows=data.cliente_indicadores;
  else if(table==='get_historico_adocao'){const body=JSON.parse(init.body||'{}'),a=data.adocoes.find(x=>x.id===body.p_adocao_id&&x.cliente_id===uid(50));rows=a?data.manejos.filter(m=>m.colmeia_id===a.colmeia_id&&m.ocorrido_em>=a.inicio&&(!a.fim||m.ocorrido_em<a.fim)).map(({id,ocorrido_em,saude,alimento,postura})=>({id,ocorrido_em,saude,alimento,postura})):[];}
  else if(table==='get_rastreio_publico'){const body=JSON.parse(init.body||'{}'),h=data.colmeias.find(x=>x.id===body.p_colmeia_id),ms=data.manejos.filter(m=>m.colmeia_id===h?.id);rows=h?{colmeia:{id:h.id,identificador:h.identificador,status:h.status,created_at:h.created_at},empresa:{nome:data.profiles.find(p=>p.id===h.empresa_dona_id)?.nome},ultimo_manejo:ms[0]?(({created_at,saude,alimento,postura})=>({created_at,saude,alimento,postura}))(ms[0]):null,total_manejos:ms.length}:null;}
  else if(table==='profiles'&&u.searchParams.has('id'))rows=[user];
  if(Array.isArray(rows)){
   for(const [key,value] of u.searchParams)if(value.startsWith('eq.')&&key!=='select')rows=rows.filter(x=>String(x[key])===value.slice(3));
   if(role==='cliente'&&table==='adocoes')rows=rows.filter(x=>x.cliente_id===uid(50));
   if(table==='manejos')rows=rows.map(m=>({...m,profiles:{nome:data.profiles.find(p=>p.id===m.produtor_id)?.nome}}));
   if(table==='colmeias')rows=rows.map(h=>({...h,profiles:{nome:data.profiles.find(p=>p.id===h.empresa_dona_id)?.nome},manejos:data.manejos.filter(m=>m.colmeia_id===h.id)}));
   if(mode==='empty'&&!['profiles','clientes','cliente_usuarios','contextos_operacionais'].includes(table))rows=[];
  }
  if(mode==='error'&&table==='ler_indicadores_cliente')return new Response(JSON.stringify({message:'Falha simulada'}),{status:500,headers:{'Content-Type':'application/json'}});
  const count=Array.isArray(rows)?rows.length:1,accept=new Headers(init.headers||{}).get('Accept')||'';
  if(accept.includes('object')&&Array.isArray(rows))rows=rows[0]??null;
  return new Response(method==='HEAD'?null:JSON.stringify(rows),{status:200,headers:{'Content-Type':'application/json','Content-Range':'0-'+Math.max(0,count-1)+'/'+count}});
 };
})();