CREATE FUNCTION public.iniciar_adocao(
  p_colmeia_id uuid,
  p_cliente_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  cliente_ativo boolean;
  nova_adocao_id uuid;
  instante_inicio timestamp with time zone;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Somente admin pode iniciar adocao.';
  END IF;

  -- auth_user_role() desliga RLS localmente no legado; a RPC invoker restaura
  -- o comportamento normal antes de cada nova instrucao protegida por RLS.
  PERFORM set_config('row_security', 'on', true);

  PERFORM 1
  FROM public.colmeias AS colmeia
  WHERE colmeia.id = p_colmeia_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Colmeia inexistente.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  SELECT cliente.ativo
  INTO cliente_ativo
  FROM public.clientes AS cliente
  WHERE cliente.id = p_cliente_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cliente inexistente.';
  END IF;

  IF NOT cliente_ativo THEN
    RAISE EXCEPTION 'Cliente deve estar ativo.';
  END IF;

  instante_inicio := clock_timestamp();

  PERFORM set_config('row_security', 'on', true);

  INSERT INTO public.adocoes (colmeia_id, cliente_id, inicio, fim)
  VALUES (p_colmeia_id, p_cliente_id, instante_inicio, NULL)
  RETURNING id INTO nova_adocao_id;

  RETURN nova_adocao_id;
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.iniciar_adocao(uuid, uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.iniciar_adocao(uuid, uuid)
TO authenticated;

CREATE FUNCTION public.encerrar_adocao(p_adocao_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  adocao_inicio timestamp with time zone;
  adocao_fim timestamp with time zone;
  instante_fim timestamp with time zone;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Somente admin pode encerrar adocao.';
  END IF;

  -- Captura e bloqueia a linha antes de obter o instante efetivo. Assim, uma
  -- segunda chamada concorrente observa o encerramento confirmado pela primeira.
  PERFORM set_config('row_security', 'on', true);

  SELECT adocao.inicio, adocao.fim
  INTO adocao_inicio, adocao_fim
  FROM public.adocoes AS adocao
  WHERE adocao.id = p_adocao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Adocao inexistente.';
  END IF;

  instante_fim := clock_timestamp();

  IF adocao_inicio > instante_fim THEN
    RAISE EXCEPTION 'Adocao futura nao pode ser encerrada.';
  END IF;

  IF adocao_fim IS NOT NULL AND adocao_fim <= instante_fim THEN
    RAISE EXCEPTION 'Adocao ja esta encerrada.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  UPDATE public.adocoes
  SET fim = instante_fim
  WHERE id = p_adocao_id;

  RETURN p_adocao_id;
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.encerrar_adocao(uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.encerrar_adocao(uuid)
TO authenticated;

CREATE FUNCTION public.transferir_adocao_confirmada(
  p_adocao_id uuid,
  p_novo_cliente_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
DECLARE
  adocao_colmeia_id uuid;
  adocao_inicio timestamp with time zone;
  adocao_fim timestamp with time zone;
  instante_transferencia timestamp with time zone;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Somente admin pode transferir adocao.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  SELECT adocao.colmeia_id, adocao.inicio, adocao.fim
  INTO adocao_colmeia_id, adocao_inicio, adocao_fim
  FROM public.adocoes AS adocao
  WHERE adocao.id = p_adocao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da adocao foi alterado; atualize os dados e tente novamente.';
  END IF;

  instante_transferencia := clock_timestamp();

  IF adocao_inicio > instante_transferencia
    OR (adocao_fim IS NOT NULL AND instante_transferencia >= adocao_fim)
  THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da adocao foi alterado; atualize os dados e tente novamente.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  RETURN public.transferir_adocao(
    adocao_colmeia_id,
    p_novo_cliente_id,
    instante_transferencia
  );
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.transferir_adocao_confirmada(uuid, uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.transferir_adocao_confirmada(uuid, uuid)
TO authenticated;
