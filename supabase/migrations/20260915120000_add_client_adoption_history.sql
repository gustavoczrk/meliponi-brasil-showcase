CREATE FUNCTION public.validar_ocorrido_em_manejo(
  p_ocorrido_em timestamp with time zone
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  instante_validacao timestamp with time zone := clock_timestamp();
BEGIN
  IF p_ocorrido_em IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'MEL03',
      MESSAGE = 'ocorrido_em e obrigatorio para novos manejos.';
  END IF;

  IF p_ocorrido_em < instante_validacao - interval '24 hours' THEN
    RAISE EXCEPTION USING
      ERRCODE = 'MEL01',
      MESSAGE = 'Manejo fora da janela: ocorrido_em anterior ao limite permitido.';
  END IF;

  IF p_ocorrido_em > instante_validacao + interval '10 minutes' THEN
    RAISE EXCEPTION USING
      ERRCODE = 'MEL02',
      MESSAGE = 'Manejo fora da janela: ocorrido_em posterior ao limite permitido.';
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.validar_ocorrido_em_manejo(timestamp with time zone)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.validar_ocorrido_em_manejo(timestamp with time zone)
TO authenticated;

ALTER POLICY "Produtor insere manejo na colmeia da sua empresa"
  ON public.manejos
  WITH CHECK (
    auth.uid() = produtor_id
    AND public.validar_ocorrido_em_manejo(ocorrido_em)
    AND EXISTS (
      SELECT 1
      FROM public.colmeias AS c
      INNER JOIN public.profiles AS p ON p.id = auth.uid()
      WHERE c.id = manejos.colmeia_id
        AND p.role = 'produtor'::text
        AND p.empresa_id IS NOT NULL
        AND c.empresa_dona_id = p.empresa_id
    )
  );

CREATE FUNCTION public.get_historico_adocao(p_adocao_id uuid)
RETURNS TABLE (
  id uuid,
  ocorrido_em timestamp with time zone,
  saude text,
  alimento text,
  postura text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog'
SET row_security TO 'off'
AS $function$
  WITH adocao_autorizada AS MATERIALIZED (
    SELECT
      adocao.colmeia_id,
      adocao.inicio,
      adocao.fim,
      now() AS instante_consulta
    FROM public.adocoes AS adocao
    INNER JOIN public.clientes AS cliente
      ON cliente.id = adocao.cliente_id
    INNER JOIN public.profiles AS profile
      ON profile.id = auth.uid()
    WHERE auth.uid() IS NOT NULL
      AND profile.role = 'cliente'::text
      AND cliente.ativo
      AND adocao.id = p_adocao_id
      AND adocao.inicio <= now()
      AND EXISTS (
        SELECT 1
        FROM public.cliente_usuarios AS membership
        WHERE membership.profile_id = auth.uid()
          AND membership.cliente_id = adocao.cliente_id
      )
  )
  SELECT
    manejo.id,
    manejo.ocorrido_em,
    manejo.saude,
    manejo.alimento,
    manejo.postura
  FROM adocao_autorizada AS adocao
  INNER JOIN public.manejos AS manejo
    ON manejo.colmeia_id = adocao.colmeia_id
  WHERE manejo.ocorrido_em IS NOT NULL
    AND manejo.ocorrido_em >= adocao.inicio
    AND (adocao.fim IS NULL OR manejo.ocorrido_em < adocao.fim)
    AND manejo.ocorrido_em <= adocao.instante_consulta
  ORDER BY manejo.ocorrido_em DESC, manejo.id DESC;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.get_historico_adocao(uuid)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.get_historico_adocao(uuid)
TO authenticated;
