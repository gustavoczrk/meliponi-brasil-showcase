-- P2 additive, no backfill: unknown legacy information remains NULL.
ALTER TABLE public.colmeias ADD COLUMN tipo_caixa text
 CHECK (tipo_caixa IN ('INPA 10x10','INPA 12x12','INPA 18x18','INPA 20x20','INPA 22x22','baú'));

ALTER TABLE public.manejos
 ADD COLUMN form_version smallint,
 ADD COLUMN dividiu boolean,
 ADD COLUMN metodo_divisao text,
 ADD COLUMN manejo_propolis boolean,
 ADD COLUMN propolis_gramas numeric,
 ADD COLUMN manejo_mel boolean,
 ADD COLUMN mel_gramas numeric,
 ADD COLUMN forneceu_alimento boolean,
 ADD COLUMN alimentos_fornecidos text[],
 ADD COLUMN adicionou_modulo boolean,
 ADD COLUMN peso_kg numeric,
 ADD CONSTRAINT manejos_formulario_check CHECK (
  (form_version IS NULL AND dividiu IS NULL AND metodo_divisao IS NULL
   AND manejo_propolis IS NULL AND propolis_gramas IS NULL AND manejo_mel IS NULL AND mel_gramas IS NULL
   AND forneceu_alimento IS NULL AND alimentos_fornecidos IS NULL AND adicionou_modulo IS NULL AND peso_kg IS NULL)
  OR (form_version IS NOT NULL AND form_version = 2 AND dividiu IS NOT NULL AND manejo_propolis IS NOT NULL AND manejo_mel IS NOT NULL
   AND forneceu_alimento IS NOT NULL AND adicionou_modulo IS NOT NULL
   AND ((dividiu AND metodo_divisao IS NOT NULL AND metodo_divisao IN ('Disco','Módulo')) OR (NOT dividiu AND metodo_divisao IS NULL))
   AND ((manejo_propolis AND propolis_gramas IS NOT NULL AND propolis_gramas > 0 AND propolis_gramas::text NOT IN ('NaN','Infinity','-Infinity')) OR (NOT manejo_propolis AND propolis_gramas IS NULL))
   AND ((manejo_mel AND mel_gramas IS NOT NULL AND mel_gramas > 0 AND mel_gramas::text NOT IN ('NaN','Infinity','-Infinity')) OR (NOT manejo_mel AND mel_gramas IS NULL))
   AND ((forneceu_alimento AND alimentos_fornecidos IS NOT NULL AND cardinality(alimentos_fornecidos)>0
    AND array_position(alimentos_fornecidos,NULL) IS NULL AND alimentos_fornecidos <@ ARRAY['Xarope de açúcar','pólen','cera']::text[])
    OR (NOT forneceu_alimento AND alimentos_fornecidos IS NULL))
   AND (peso_kg IS NULL OR (peso_kg>=0 AND peso_kg::text NOT IN ('NaN','Infinity','-Infinity'))))
 );

-- Existing broad UPDATE rights do not grant a company the new administrative field.
CREATE FUNCTION public.proteger_tipo_caixa() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
 IF NEW.tipo_caixa IS DISTINCT FROM OLD.tipo_caixa AND public.is_admin() IS DISTINCT FROM true THEN
  RAISE insufficient_privilege USING MESSAGE='Tipo de caixa deve ser informado pela administracao.';
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.proteger_tipo_caixa() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER proteger_tipo_caixa BEFORE UPDATE OF tipo_caixa ON public.colmeias
 FOR EACH ROW EXECUTE FUNCTION public.proteger_tipo_caixa();

DROP FUNCTION public.admin_cadastrar_colmeia(uuid,uuid,text);
CREATE FUNCTION public.admin_cadastrar_colmeia(p_contexto uuid,p_id uuid,p_identificador text,p_tipo_caixa text)
 RETURNS public.colmeias LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE owner_id uuid; result public.colmeias; identifier text:=btrim(p_identificador);
BEGIN
 owner_id:=public.admin_contexto_owner(p_contexto);
 IF p_id IS NULL OR identifier IS NULL OR length(identifier) NOT BETWEEN 1 AND 120
 OR p_tipo_caixa IS NULL OR p_tipo_caixa NOT IN ('INPA 10x10','INPA 12x12','INPA 18x18','INPA 20x20','INPA 22x22','baú') THEN
  RAISE invalid_parameter_value USING MESSAGE='Identificador, ID e tipo de caixa validos sao obrigatorios.';
 END IF;
 INSERT INTO public.colmeias(id,identificador,empresa_dona_id,tipo_caixa)
 VALUES(p_id,identifier,owner_id,p_tipo_caixa) ON CONFLICT(id) DO NOTHING;
 SELECT * INTO result FROM public.colmeias WHERE id=p_id;
 IF result.empresa_dona_id IS DISTINCT FROM owner_id OR result.identificador IS DISTINCT FROM identifier OR result.tipo_caixa IS DISTINCT FROM p_tipo_caixa THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='ID ja utilizado com outros dados.';
 END IF;
 RETURN result;
END; $$;
CREATE FUNCTION public.admin_definir_tipo_caixa(p_contexto uuid,p_colmeia uuid,p_tipo_caixa text)
 RETURNS public.colmeias LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE owner_id uuid; result public.colmeias;
BEGIN
 owner_id:=public.admin_contexto_owner(p_contexto);
 IF p_tipo_caixa IS NULL OR p_tipo_caixa NOT IN ('INPA 10x10','INPA 12x12','INPA 18x18','INPA 20x20','INPA 22x22','baú') THEN
  RAISE invalid_parameter_value USING MESSAGE='Informe um tipo de caixa valido.';
 END IF;
 UPDATE public.colmeias SET tipo_caixa=p_tipo_caixa WHERE id=p_colmeia AND empresa_dona_id=owner_id RETURNING * INTO result;
 IF NOT FOUND THEN RAISE SQLSTATE 'PT404' USING MESSAGE='Colmeia indisponivel neste contexto.'; END IF;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.admin_cadastrar_colmeia(uuid,uuid,text,text),public.admin_definir_tipo_caixa(uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_cadastrar_colmeia(uuid,uuid,text,text),public.admin_definir_tipo_caixa(uuid,uuid,text) TO authenticated;

-- Private shared path for legacy queue payloads and form v2. No generic new-column INSERT.
CREATE FUNCTION public.registrar_manejo_validado(p_payload jsonb) RETURNS public.manejos
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE incoming public.manejos; existing public.manejos; actor public.profiles; hive public.colmeias;
BEGIN
 IF p_payload IS NULL OR jsonb_typeof(p_payload)<>'object' OR EXISTS (
  SELECT 1 FROM jsonb_object_keys(p_payload) k WHERE k NOT IN
  ('id','colmeia_id','produtor_id','saude','alimento','postura','observacoes','latitude','longitude','ocorrido_em',
   'form_version','dividiu','metodo_divisao','manejo_propolis','propolis_gramas','manejo_mel','mel_gramas',
   'forneceu_alimento','alimentos_fornecidos','adicionou_modulo','peso_kg')
 ) THEN RAISE invalid_parameter_value USING MESSAGE='Payload de manejo invalido.'; END IF;
 incoming:=jsonb_populate_record(NULL::public.manejos,p_payload);
 IF incoming.id IS NULL OR incoming.colmeia_id IS NULL OR incoming.produtor_id IS DISTINCT FROM auth.uid() THEN
  RAISE insufficient_privilege USING MESSAGE='Identidade de manejo invalida.';
 END IF;
 SELECT * INTO actor FROM public.profiles WHERE id=auth.uid() FOR SHARE;
 IF actor.role IS DISTINCT FROM 'produtor' THEN RAISE insufficient_privilege USING MESSAGE='Acesso de produtor necessario.'; END IF;
 IF actor.empresa_id IS NULL THEN RAISE SQLSTATE 'MEL05' USING MESSAGE='Produtor sem vinculo com empresa.'; END IF;
 SELECT * INTO hive FROM public.colmeias WHERE id=incoming.colmeia_id AND empresa_dona_id=actor.empresa_id FOR UPDATE;
 IF NOT FOUND THEN RAISE insufficient_privilege USING MESSAGE='Colmeia indisponivel para este produtor.'; END IF;
 IF hive.status='inativa' THEN RAISE SQLSTATE 'MEL04' USING MESSAGE='Colmeia inativa nao aceita novos manejos.'; END IF;
 SELECT * INTO existing FROM public.manejos WHERE id=incoming.id;
 IF FOUND THEN
  IF to_jsonb(existing)-'created_at' IS DISTINCT FROM to_jsonb(incoming)-'created_at' THEN
   RAISE SQLSTATE 'PT409' USING MESSAGE='ID de manejo ja utilizado com outros dados.';
  END IF;
  RETURN existing;
 END IF;
 PERFORM public.validar_ocorrido_em_manejo(incoming.ocorrido_em);
 incoming.created_at:=clock_timestamp();
 INSERT INTO public.manejos SELECT (incoming).*;
 RETURN incoming;
END; $$;
REVOKE ALL ON FUNCTION public.registrar_manejo_validado(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.registrar_manejo(p_payload jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE result public.manejos;
BEGIN
 IF p_payload->>'dividiu'='true' THEN
  RAISE SQLSTATE 'MEL06' USING MESSAGE='Divisao ainda nao disponivel. Nenhuma filha ou manejo foi confirmado.';
 END IF;
 result:=public.registrar_manejo_validado(p_payload);
 RETURN jsonb_build_object('manejo_id',result.id,'filha',NULL);
END; $$;
REVOKE ALL ON FUNCTION public.registrar_manejo(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.registrar_manejo(jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
