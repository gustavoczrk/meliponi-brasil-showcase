CREATE TABLE public.clientes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  nome text NOT NULL,
  ativo boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT clientes_pkey PRIMARY KEY (id),
  CONSTRAINT clientes_nome_not_blank_check CHECK (btrim(nome) <> '')
);

CREATE TABLE public.cliente_usuarios (
  cliente_id uuid NOT NULL,
  profile_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT cliente_usuarios_pkey PRIMARY KEY (cliente_id, profile_id),
  CONSTRAINT cliente_usuarios_profile_id_key UNIQUE (profile_id),
  CONSTRAINT cliente_usuarios_cliente_id_fkey
    FOREIGN KEY (cliente_id)
    REFERENCES public.clientes(id)
    ON DELETE RESTRICT,
  CONSTRAINT cliente_usuarios_profile_id_fkey
    FOREIGN KEY (profile_id)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE
);

ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cliente_usuarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin le clientes"
  ON public.clientes FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin insere clientes"
  ON public.clientes FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin atualiza clientes"
  ON public.clientes FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin le associacoes de clientes"
  ON public.cliente_usuarios FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin insere associacoes de clientes"
  ON public.cliente_usuarios FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin remove associacoes de clientes"
  ON public.cliente_usuarios FOR DELETE TO authenticated
  USING (public.is_admin());

REVOKE ALL PRIVILEGES
ON TABLE public.clientes, public.cliente_usuarios
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT
ON TABLE public.clientes
TO authenticated;

GRANT INSERT (nome, ativo), UPDATE (nome, ativo)
ON TABLE public.clientes
TO authenticated;

GRANT SELECT, DELETE
ON TABLE public.cliente_usuarios
TO authenticated;

GRANT INSERT (cliente_id, profile_id)
ON TABLE public.cliente_usuarios
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.clientes, public.cliente_usuarios
TO service_role;
