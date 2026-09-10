REVOKE INSERT ON TABLE public.profiles FROM anon, authenticated;

DROP POLICY IF EXISTS "Admin insere perfis"
  ON public.profiles;

DROP POLICY IF EXISTS "Usuario insere proprio perfil"
  ON public.profiles;
