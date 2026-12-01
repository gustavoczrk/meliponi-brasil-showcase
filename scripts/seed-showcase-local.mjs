import fs from 'node:fs';import path from 'node:path';import {randomBytes} from 'node:crypto';import {createClient} from '@supabase/supabase-js';import {runtime,sql,root,project} from './local-backend.mjs';import {dataset} from '../fixtures/dataset.mjs';
const quote=value=>value==null?'NULL':typeof value==='boolean'?String(value):Array.isArray(value)?'ARRAY['+value.map(quote).join(',')+']':"'"+String(value).replaceAll("'","''")+"'";
const insert=(table,rows)=>rows.length?'INSERT INTO public.'+table+'('+Object.keys(rows[0]).join(',')+') VALUES '+rows.map(row=>'('+Object.values(row).map(quote).join(',')+')').join(',')+';':'';
export async function seed(){
 const state=runtime(),service=createClient(state.API_URL,state.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),file=path.join(root,'.runtime/actors.json');
 const d=dataset(new Date());const listed=await service.auth.admin.listUsers({perPage:100});if(listed.error)throw Error('Local Auth inventory failed');
 if(listed.data.users.length){if(!fs.existsSync(file))throw Error('Existing local actors without this runtime manifest; preserve and inspect');const cached=JSON.parse(fs.readFileSync(file));if(cached.project!==project||listed.data.users.length!==d.profiles.length||!listed.data.users.every(u=>d.profiles.some(p=>p.email===u.email)))throw Error('Foreign local dataset; do not reset');return {...cached,data:d,state};}
 if(Number(sql('SELECT count(*) FROM public.colmeias;'))!==0)throw Error('Local business data exists; preserve it');
 const password=randomBytes(24).toString('base64url'),mapping={};
 for(const p of d.profiles){const result=await service.auth.admin.createUser({id:p.id,email:p.email,password,email_confirm:true,user_metadata:{nome:p.nome}});if(result.error)throw Error('Local synthetic user creation failed');mapping[p.id]=result.data.user.id;}
 let encoded=JSON.stringify(d);for(const [from,to]of Object.entries(mapping))encoded=encoded.replaceAll(from,to);const data=JSON.parse(encoded);
 let setup='BEGIN;DELETE FROM public.profiles WHERE id IN ('+data.profiles.map(p=>quote(p.id)).join(',')+');';
 setup+=insert('profiles',data.profiles)+insert('contextos_operacionais',data.contextos_operacionais)+insert('clientes',data.clientes)+insert('cliente_usuarios',data.cliente_usuarios)+insert('propriedades',data.propriedades);
 setup+=insert('colmeias',data.colmeias.filter(x=>!x.mae_colmeia_id))+insert('manejos',data.manejos)+insert('colmeias',data.colmeias.filter(x=>x.mae_colmeia_id));
 setup+=insert('adocoes',data.adocoes)+insert('alocacoes',data.alocacoes)+insert('cliente_indicadores',data.cliente_indicadores)+'COMMIT;';sql(setup);
 const saved={project,password,mapping};fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(saved),{mode:0o600});return {...saved,data,state};
}
if(process.argv[1]?.endsWith('seed-showcase-local.mjs')){await seed();console.log('PASS local fixture:6 synthetic Auth/profiles,4 hives,3 managements,2 clients/properties. Local ephemeral access data only in ignored .runtime/.');}