-- Manual organization-level indicators. No relationship to operational ownership or hive formulas.
CREATE TABLE public.cliente_indicadores (
  cliente_id uuid PRIMARY KEY REFERENCES public.clientes(id) ON DELETE RESTRICT,
  colmeias_total integer CHECK (colmeias_total >= 0),
  individuos_protegidos integer CHECK (individuos_protegidos >= 0),
  colmeias_multiplicadas integer CHECK (colmeias_multiplicadas >= 0),
  renda_parceiro numeric CHECK (renda_parceiro >= 0 AND renda_parceiro < 'Infinity'::numeric AND scale(renda_parceiro) <= 2),
  familias_impactadas integer CHECK (familias_impactadas >= 0),
  alunos_impactados integer CHECK (alunos_impactados >= 0),
  data_referencia date NOT NULL CHECK (isfinite(data_referencia)),
  observacao text CHECK (char_length(observacao) <= 2000),
  atualizado_em timestamptz NOT NULL,
  atualizado_por uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT
);
ALTER TABLE public.cliente_indicadores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cliente_indicadores FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.cliente_indicadores TO authenticated;

CREATE POLICY indicadores_admin_leitura ON public.cliente_indicadores
FOR SELECT TO authenticated USING (public.auth_user_role() = 'admin');
CREATE POLICY indicadores_cliente_leitura ON public.cliente_indicadores
FOR SELECT TO authenticated USING (
  public.auth_user_role() = 'cliente'
  AND EXISTS (
    SELECT 1 FROM public.cliente_usuarios cu
    JOIN public.clientes c ON c.id = cu.cliente_id
    WHERE cu.profile_id = auth.uid() AND cu.cliente_id = cliente_indicadores.cliente_id AND c.ativo
  )
);

-- Invoker deliberately preserves RLS. Text keeps monetary precision across JSON/JavaScript.
CREATE FUNCTION public.ler_indicadores_cliente(p_cliente_id uuid)
RETURNS TABLE (
  cliente_id uuid, colmeias_total integer, individuos_protegidos integer,
  colmeias_multiplicadas integer, renda_parceiro text,
  familias_impactadas integer, alunos_impactados integer,
  data_referencia date, observacao text, atualizado_em timestamptz, atualizado_por uuid
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $function$
  SELECT i.cliente_id, i.colmeias_total, i.individuos_protegidos,
    i.colmeias_multiplicadas, i.renda_parceiro::text,
    i.familias_impactadas, i.alunos_impactados,
    i.data_referencia, i.observacao, i.atualizado_em, i.atualizado_por
  FROM public.cliente_indicadores i WHERE i.cliente_id = p_cliente_id;
$function$;
REVOKE ALL ON FUNCTION public.ler_indicadores_cliente(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ler_indicadores_cliente(uuid) TO authenticated;

CREATE FUNCTION public.admin_salvar_indicadores_cliente(
  p_cliente_id uuid, p_valores jsonb, p_atualizado_em timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
SET lock_timeout = '3s'
AS $function$
DECLARE
  v_caller uuid := auth.uid();
  v_key text;
  v_text text;
  v_date date;
  v_existing timestamptz;
  v_counts jsonb := '{}'::jsonb;
  v_renda numeric;
  v_note text;
  v_result jsonb;
BEGIN
  IF v_caller IS NULL OR public.auth_user_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Apenas administradores podem editar indicadores.';
  END IF;
  PERFORM id FROM public.profiles WHERE id=v_caller AND role='admin' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Administrador indisponível.'; END IF;
  IF p_valores IS NULL OR jsonb_typeof(p_valores)<>'object'
    OR (SELECT count(*) FROM jsonb_object_keys(p_valores))<>8
    OR NOT p_valores ?& ARRAY['colmeias_total','individuos_protegidos','colmeias_multiplicadas','renda_parceiro','familias_impactadas','alunos_impactados','data_referencia','observacao'] THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Informe os seis indicadores, data e observação.';
  END IF;
  FOREACH v_key IN ARRAY ARRAY['colmeias_total','individuos_protegidos','colmeias_multiplicadas','familias_impactadas','alunos_impactados'] LOOP
    v_text := p_valores->>v_key;
    IF v_text IS NOT NULL AND (jsonb_typeof(p_valores->v_key) NOT IN ('number','string') OR v_text !~ '^[0-9]+$') THEN
      RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Contagens devem ser inteiros não negativos ou sem informação.';
    END IF;
    v_counts := v_counts || jsonb_build_object(v_key, v_text::integer);
  END LOOP;
  v_text := p_valores->>'renda_parceiro';
  IF v_text IS NOT NULL AND (jsonb_typeof(p_valores->'renda_parceiro') NOT IN ('number','string') OR v_text !~ '^[0-9]+([.][0-9]{1,2})?$') THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Renda deve ser não negativa, com até duas casas decimais.';
  END IF;
  v_renda := v_text::numeric;
  IF jsonb_typeof(p_valores->'data_referencia') IS DISTINCT FROM 'string'
    OR (p_valores->>'data_referencia') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Informe uma data de referência válida.';
  END IF;
  v_date := (p_valores->>'data_referencia')::date;
  IF p_valores->>'observacao' IS NOT NULL AND jsonb_typeof(p_valores->'observacao')<>'string' THEN
    RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Observação deve ser texto.';
  END IF;
  v_note := nullif(btrim(p_valores->>'observacao'),'');
  IF char_length(v_note)>2000 THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Observação permite até 2000 caracteres.'; END IF;

  -- Organization lock serializes first save and subsequent edits, including changes to its active state.
  PERFORM id FROM public.clientes WHERE id=p_cliente_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='PT404', MESSAGE='Organização não encontrada.'; END IF;
  SELECT atualizado_em INTO v_existing FROM public.cliente_indicadores WHERE cliente_id=p_cliente_id FOR UPDATE;
  IF v_existing IS DISTINCT FROM p_atualizado_em THEN
    RAISE EXCEPTION USING ERRCODE='PT409', MESSAGE='Os indicadores foram atualizados. Recarregue os dados antes de salvar.';
  END IF;
  INSERT INTO public.cliente_indicadores AS i (
    cliente_id,colmeias_total,individuos_protegidos,colmeias_multiplicadas,renda_parceiro,
    familias_impactadas,alunos_impactados,data_referencia,observacao,atualizado_em,atualizado_por
  ) VALUES (
    p_cliente_id,(v_counts->>'colmeias_total')::integer,(v_counts->>'individuos_protegidos')::integer,
    (v_counts->>'colmeias_multiplicadas')::integer,v_renda,(v_counts->>'familias_impactadas')::integer,
    (v_counts->>'alunos_impactados')::integer,v_date,v_note,clock_timestamp(),v_caller
  ) ON CONFLICT (cliente_id) DO UPDATE SET
    colmeias_total=excluded.colmeias_total,individuos_protegidos=excluded.individuos_protegidos,
    colmeias_multiplicadas=excluded.colmeias_multiplicadas,renda_parceiro=excluded.renda_parceiro,
    familias_impactadas=excluded.familias_impactadas,alunos_impactados=excluded.alunos_impactados,
    data_referencia=excluded.data_referencia,observacao=excluded.observacao,
    atualizado_em=excluded.atualizado_em,atualizado_por=excluded.atualizado_por;
  SELECT to_jsonb(r) INTO v_result FROM public.ler_indicadores_cliente(p_cliente_id) r;
  RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_salvar_indicadores_cliente(uuid,jsonb,timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_salvar_indicadores_cliente(uuid,jsonb,timestamptz) TO authenticated;
