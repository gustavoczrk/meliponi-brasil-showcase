import {build} from 'vite';
await build({envDir:false,define:{'import.meta.env.VITE_SUPABASE_URL':JSON.stringify('http://127.0.0.1:57321'),'import.meta.env.VITE_SUPABASE_ANON_KEY':JSON.stringify('showcase-local-placeholder')}});
