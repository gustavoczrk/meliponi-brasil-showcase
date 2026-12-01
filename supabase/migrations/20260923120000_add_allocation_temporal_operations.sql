CREATE FUNCTION public.iniciar_alocacao(
  p_colmeia_id uuid,
  p_propriedade_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog'
SET row_security TO 'off'
AS $function$
DECLARE
  propriedade_ativa boolean;
  instante_inicio timestamp with time zone;
  nova_alocacao_id uuid;
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() IS DISTINCT FROM true THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Somente admin pode iniciar alocacao.';
  END IF;

  IF p_colmeia_id IS NULL OR p_propriedade_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Colmeia e propriedade sao obrigatorias.';
  END IF;

  -- A linha da colmeia e o lock comum a todas as operacoes F5B. Ele tambem
  -- serializa duas primeiras alocacoes quando ainda nao existe linha filha.
  PERFORM 1
  FROM public.colmeias AS colmeia
  WHERE colmeia.id = p_colmeia_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT404',
      MESSAGE = 'Colmeia inexistente.';
  END IF;

  -- FOR SHARE impede que ativo mude entre a validacao e o INSERT.
  SELECT propriedade.ativo
  INTO propriedade_ativa
  FROM public.propriedades AS propriedade
  WHERE propriedade.id = p_propriedade_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT404',
      MESSAGE = 'Propriedade inexistente.';
  END IF;

  IF NOT propriedade_ativa THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Propriedade inativa nao pode receber alocacao.';
  END IF;

  instante_inicio := pg_catalog.clock_timestamp();

  -- Uma alocacao aberta agora conflitaria tanto com uma vigente quanto com
  -- qualquer intervalo futuro ja registrado para a mesma colmeia.
  PERFORM 1
  FROM public.alocacoes AS alocacao
  WHERE alocacao.colmeia_id = p_colmeia_id
    AND pg_catalog.tstzrange(alocacao.inicio, alocacao.fim, '[)')
      && pg_catalog.tstzrange(
        instante_inicio,
        NULL::timestamp with time zone,
        '[)'
      )
  FOR UPDATE;

  IF FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Colmeia ja possui alocacao vigente ou futura.';
  END IF;

  BEGIN
    INSERT INTO public.alocacoes (
      colmeia_id,
      propriedade_id,
      inicio,
      fim
    )
    VALUES (
      p_colmeia_id,
      p_propriedade_id,
      instante_inicio,
      NULL
    )
    RETURNING id INTO nova_alocacao_id;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION USING
        ERRCODE = 'PT409',
        MESSAGE = 'Conflito temporal ao iniciar alocacao.';
  END;

  RETURN nova_alocacao_id;
END;
$function$;

ALTER FUNCTION public.iniciar_alocacao(uuid, uuid) OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.iniciar_alocacao(uuid, uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.iniciar_alocacao(uuid, uuid)
TO authenticated;

CREATE FUNCTION public.transferir_alocacao_confirmada(
  p_alocacao_id uuid,
  p_nova_propriedade_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog'
SET row_security TO 'off'
AS $function$
DECLARE
  alocacao_colmeia_id uuid;
  alocacao_propriedade_id uuid;
  alocacao_inicio timestamp with time zone;
  alocacao_fim timestamp with time zone;
  nova_propriedade_ativa boolean;
  instante_validacao timestamp with time zone;
  instante_transferencia timestamp with time zone;
  nova_alocacao_id uuid;
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() IS DISTINCT FROM true THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Somente admin pode transferir alocacao.';
  END IF;

  IF p_alocacao_id IS NULL OR p_nova_propriedade_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Alocacao de origem e nova propriedade sao obrigatorias.';
  END IF;

  -- Esta leitura apenas descobre a chave do lock pai. Nenhuma decisao de
  -- estado usa seus dados antes da releitura bloqueada abaixo.
  SELECT alocacao.colmeia_id
  INTO alocacao_colmeia_id
  FROM public.alocacoes AS alocacao
  WHERE alocacao.id = p_alocacao_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  PERFORM 1
  FROM public.colmeias AS colmeia
  WHERE colmeia.id = alocacao_colmeia_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  SELECT
    alocacao.colmeia_id,
    alocacao.propriedade_id,
    alocacao.inicio,
    alocacao.fim
  INTO
    alocacao_colmeia_id,
    alocacao_propriedade_id,
    alocacao_inicio,
    alocacao_fim
  FROM public.alocacoes AS alocacao
  WHERE alocacao.id = p_alocacao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  instante_validacao := pg_catalog.clock_timestamp();

  IF alocacao_inicio > instante_validacao
    OR (alocacao_fim IS NOT NULL AND instante_validacao >= alocacao_fim)
  THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  IF alocacao_propriedade_id = p_nova_propriedade_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'A nova propriedade deve ser diferente da propriedade atual.';
  END IF;

  -- O lock compartilhado e mantido ate o fim da transacao e impede que a
  -- propriedade seja desativada durante a transferencia.
  SELECT propriedade.ativo
  INTO nova_propriedade_ativa
  FROM public.propriedades AS propriedade
  WHERE propriedade.id = p_nova_propriedade_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT404',
      MESSAGE = 'Propriedade inexistente.';
  END IF;

  IF NOT nova_propriedade_ativa THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Propriedade inativa nao pode receber alocacao.';
  END IF;

  -- O instante efetivo e obtido somente depois de todos os locks relevantes.
  instante_transferencia := pg_catalog.clock_timestamp();

  IF alocacao_inicio >= instante_transferencia
    OR (alocacao_fim IS NOT NULL AND instante_transferencia >= alocacao_fim)
  THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  BEGIN
    UPDATE public.alocacoes
    SET fim = instante_transferencia
    WHERE id = p_alocacao_id;

    INSERT INTO public.alocacoes (
      colmeia_id,
      propriedade_id,
      inicio,
      fim
    )
    VALUES (
      alocacao_colmeia_id,
      p_nova_propriedade_id,
      instante_transferencia,
      NULL
    )
    RETURNING id INTO nova_alocacao_id;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION USING
        ERRCODE = 'PT409',
        MESSAGE = 'Conflito temporal ao transferir alocacao.';
  END;

  RETURN nova_alocacao_id;
END;
$function$;

ALTER FUNCTION public.transferir_alocacao_confirmada(uuid, uuid) OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.transferir_alocacao_confirmada(uuid, uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.transferir_alocacao_confirmada(uuid, uuid)
TO authenticated;

CREATE FUNCTION public.encerrar_alocacao_confirmada(p_alocacao_id uuid)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'pg_catalog'
SET row_security TO 'off'
AS $function$
DECLARE
  alocacao_colmeia_id uuid;
  alocacao_inicio timestamp with time zone;
  alocacao_fim timestamp with time zone;
  instante_fim timestamp with time zone;
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() IS DISTINCT FROM true THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Somente admin pode encerrar alocacao.';
  END IF;

  IF p_alocacao_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'Alocacao de origem e obrigatoria.';
  END IF;

  SELECT alocacao.colmeia_id
  INTO alocacao_colmeia_id
  FROM public.alocacoes AS alocacao
  WHERE alocacao.id = p_alocacao_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  PERFORM 1
  FROM public.colmeias AS colmeia
  WHERE colmeia.id = alocacao_colmeia_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  SELECT alocacao.inicio, alocacao.fim
  INTO alocacao_inicio, alocacao_fim
  FROM public.alocacoes AS alocacao
  WHERE alocacao.id = p_alocacao_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  instante_fim := pg_catalog.clock_timestamp();

  IF alocacao_inicio >= instante_fim
    OR (alocacao_fim IS NOT NULL AND instante_fim >= alocacao_fim)
  THEN
    RAISE EXCEPTION USING
      ERRCODE = 'PT409',
      MESSAGE = 'Estado da alocacao foi alterado; atualize os dados e tente novamente.';
  END IF;

  UPDATE public.alocacoes
  SET fim = instante_fim
  WHERE id = p_alocacao_id;

  RETURN p_alocacao_id;
END;
$function$;

ALTER FUNCTION public.encerrar_alocacao_confirmada(uuid) OWNER TO postgres;

REVOKE ALL PRIVILEGES
ON FUNCTION public.encerrar_alocacao_confirmada(uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.encerrar_alocacao_confirmada(uuid)
TO authenticated;
