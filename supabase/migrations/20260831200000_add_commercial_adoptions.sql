CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

CREATE TABLE public.adocoes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  colmeia_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  inicio timestamp with time zone NOT NULL,
  fim timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT adocoes_pkey PRIMARY KEY (id),
  CONSTRAINT adocoes_intervalo_valido_check CHECK (fim IS NULL OR fim > inicio),
  CONSTRAINT adocoes_colmeia_id_fkey
    FOREIGN KEY (colmeia_id)
    REFERENCES public.colmeias(id)
    ON DELETE RESTRICT,
  CONSTRAINT adocoes_cliente_id_fkey
    FOREIGN KEY (cliente_id)
    REFERENCES public.clientes(id)
    ON DELETE RESTRICT,
  CONSTRAINT adocoes_colmeia_intervalo_excl
    EXCLUDE USING gist (
      colmeia_id extensions.gist_uuid_ops WITH =,
      tstzrange(inicio, fim, '[)') WITH &&
    )
);

CREATE INDEX adocoes_cliente_id_idx
  ON public.adocoes (cliente_id);

ALTER TABLE public.adocoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin le adocoes"
  ON public.adocoes FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin cria adocoes para clientes ativos"
  ON public.adocoes FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    AND EXISTS (
      SELECT 1
      FROM public.clientes AS cliente
      WHERE cliente.id = adocoes.cliente_id
        AND cliente.ativo
    )
  );

CREATE POLICY "Admin encerra adocoes"
  ON public.adocoes FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Cliente le proprias adocoes iniciadas"
  ON public.adocoes FOR SELECT TO authenticated
  USING (
    public.auth_user_role() = 'cliente'
    AND inicio <= now()
    AND EXISTS (
      SELECT 1
      FROM public.cliente_usuarios AS membership
      JOIN public.clientes AS cliente
        ON cliente.id = membership.cliente_id
      WHERE membership.profile_id = auth.uid()
        AND membership.cliente_id = adocoes.cliente_id
        AND cliente.ativo
    )
  );

REVOKE ALL PRIVILEGES
ON TABLE public.adocoes
FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT
ON TABLE public.adocoes
TO authenticated;

GRANT INSERT (colmeia_id, cliente_id, inicio, fim), UPDATE (fim)
ON TABLE public.adocoes
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.adocoes
TO service_role;

CREATE FUNCTION public.transferir_adocao(
  p_colmeia_id uuid,
  p_novo_cliente_id uuid,
  p_instante timestamp with time zone DEFAULT now()
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  origem_id uuid;
  origem_cliente_id uuid;
  origem_inicio timestamp with time zone;
  destino_ativo boolean;
  nova_adocao_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Somente admin pode transferir adocao.';
  END IF;

  -- auth_user_role() desliga RLS localmente no legado; a RPC invoker restaura
  -- o comportamento normal antes de cada nova instrucao protegida por RLS.
  PERFORM set_config('row_security', 'on', true);

  IF p_instante IS NULL THEN
    RAISE EXCEPTION 'O instante da transferencia e obrigatorio.';
  END IF;

  SELECT cliente.ativo
  INTO destino_ativo
  FROM public.clientes AS cliente
  WHERE cliente.id = p_novo_cliente_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente destino inexistente.';
  END IF;

  IF NOT destino_ativo THEN
    RAISE EXCEPTION 'Cliente destino deve estar ativo.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  SELECT adocao.id, adocao.cliente_id, adocao.inicio
  INTO origem_id, origem_cliente_id, origem_inicio
  FROM public.adocoes AS adocao
  WHERE adocao.colmeia_id = p_colmeia_id
    AND adocao.inicio <= p_instante
    AND (adocao.fim IS NULL OR p_instante < adocao.fim)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nao existe adocao vigente no instante informado.';
  END IF;

  IF origem_cliente_id = p_novo_cliente_id THEN
    RAISE EXCEPTION 'A adocao ja pertence ao cliente destino.';
  END IF;

  IF p_instante <= origem_inicio THEN
    RAISE EXCEPTION 'A transferencia deve ocorrer depois do inicio da adocao vigente.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  UPDATE public.adocoes
  SET fim = p_instante
  WHERE id = origem_id;

  PERFORM set_config('row_security', 'on', true);

  INSERT INTO public.adocoes (colmeia_id, cliente_id, inicio, fim)
  VALUES (p_colmeia_id, p_novo_cliente_id, p_instante, NULL)
  RETURNING id INTO nova_adocao_id;

  RETURN nova_adocao_id;
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.transferir_adocao(uuid, uuid, timestamp with time zone)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.transferir_adocao(uuid, uuid, timestamp with time zone)
TO authenticated;
