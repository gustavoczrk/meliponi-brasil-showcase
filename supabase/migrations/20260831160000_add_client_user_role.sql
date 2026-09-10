ALTER TABLE public.profiles
  DROP CONSTRAINT profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin', 'empresa', 'produtor', 'cliente'));

CREATE POLICY "Cliente le propria associacao"
  ON public.cliente_usuarios FOR SELECT TO authenticated
  USING (
    public.auth_user_role() = 'cliente'
    AND profile_id = auth.uid()
  );

CREATE POLICY "Cliente le propria organizacao"
  ON public.clientes FOR SELECT TO authenticated
  USING (
    public.auth_user_role() = 'cliente'
    AND EXISTS (
      SELECT 1
      FROM public.cliente_usuarios AS membership
      WHERE membership.profile_id = auth.uid()
        AND membership.cliente_id = clientes.id
    )
  );
