CREATE TABLE public.propriedades (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  nome text NOT NULL,
  ativo boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT propriedades_pkey PRIMARY KEY (id)
);

CREATE TABLE public.alocacoes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  colmeia_id uuid NOT NULL,
  propriedade_id uuid NOT NULL,
  inicio timestamp with time zone NOT NULL,
  fim timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT alocacoes_pkey PRIMARY KEY (id),
  CONSTRAINT alocacoes_intervalo_valido_check CHECK (fim IS NULL OR fim > inicio),
  CONSTRAINT alocacoes_colmeia_id_fkey
    FOREIGN KEY (colmeia_id)
    REFERENCES public.colmeias(id)
    ON DELETE RESTRICT,
  CONSTRAINT alocacoes_propriedade_id_fkey
    FOREIGN KEY (propriedade_id)
    REFERENCES public.propriedades(id)
    ON DELETE RESTRICT,
  CONSTRAINT alocacoes_colmeia_intervalo_excl
    EXCLUDE USING gist (
      colmeia_id extensions.gist_uuid_ops WITH =,
      tstzrange(inicio, fim, '[)') WITH &&
    )
);

CREATE INDEX alocacoes_colmeia_inicio_idx
  ON public.alocacoes (colmeia_id, inicio DESC);

CREATE INDEX alocacoes_propriedade_inicio_idx
  ON public.alocacoes (propriedade_id, inicio DESC);

ALTER TABLE public.propriedades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alocacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin le propriedades"
  ON public.propriedades FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin insere propriedades"
  ON public.propriedades FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin atualiza propriedades"
  ON public.propriedades FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin le alocacoes"
  ON public.alocacoes FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL PRIVILEGES
ON TABLE public.propriedades, public.alocacoes
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT
ON TABLE public.propriedades, public.alocacoes
TO authenticated;

GRANT INSERT (nome, ativo), UPDATE (nome, ativo)
ON TABLE public.propriedades
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.propriedades, public.alocacoes
TO service_role;
