-- P3: immutable birth lineage, one daughter per management operation. No backfill.
ALTER TABLE public.colmeias
 ADD COLUMN mae_colmeia_id uuid REFERENCES public.colmeias(id) ON DELETE RESTRICT,
 ADD COLUMN divisao_manejo_id uuid UNIQUE REFERENCES public.manejos(id) ON DELETE RESTRICT,
 ADD COLUMN tipo_caixa_nascimento text,
 ADD CONSTRAINT colmeias_linhagem_check CHECK (
  (mae_colmeia_id IS NULL AND divisao_manejo_id IS NULL AND tipo_caixa_nascimento IS NULL)
  OR (mae_colmeia_id IS NOT NULL AND mae_colmeia_id<>id AND divisao_manejo_id IS NOT NULL
   AND tipo_caixa_nascimento IS NOT NULL
   AND tipo_caixa_nascimento IN ('INPA 10x10','INPA 12x12','INPA 18x18','INPA 20x20','INPA 22x22','baú'))
 );
CREATE INDEX colmeias_mae_idx ON public.colmeias(mae_colmeia_id) WHERE mae_colmeia_id IS NOT NULL;

CREATE FUNCTION public.proteger_linhagem_colmeia() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
BEGIN
 IF NEW.mae_colmeia_id IS DISTINCT FROM OLD.mae_colmeia_id
 OR NEW.divisao_manejo_id IS DISTINCT FROM OLD.divisao_manejo_id
 OR NEW.tipo_caixa_nascimento IS DISTINCT FROM OLD.tipo_caixa_nascimento THEN
  RAISE insufficient_privilege USING MESSAGE='Linhagem e tipo de nascimento sao permanentes.';
 END IF;
 IF NEW.empresa_dona_id IS DISTINCT FROM OLD.empresa_dona_id
 AND (OLD.mae_colmeia_id IS NOT NULL OR EXISTS(SELECT 1 FROM public.colmeias WHERE mae_colmeia_id=OLD.id)) THEN
  RAISE insufficient_privilege USING MESSAGE='Proprietario da familia de colmeias deve ser preservado.';
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.proteger_linhagem_colmeia() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER proteger_linhagem_colmeia BEFORE UPDATE OF mae_colmeia_id,divisao_manejo_id,tipo_caixa_nascimento,empresa_dona_id ON public.colmeias
 FOR EACH ROW EXECUTE FUNCTION public.proteger_linhagem_colmeia();

-- Same P2 authorization/locks/content comparison. A confirmed operation can be
-- acknowledged after inactivation without a new INSERT or temporal rewrite.
CREATE OR REPLACE FUNCTION public.registrar_manejo_validado(p_payload jsonb) RETURNS public.manejos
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
 SELECT * INTO existing FROM public.manejos WHERE id=incoming.id;
 IF FOUND THEN
  IF to_jsonb(existing)-'created_at' IS DISTINCT FROM to_jsonb(incoming)-'created_at' THEN
   RAISE SQLSTATE 'PT409' USING MESSAGE='ID de manejo ja utilizado com outros dados.';
  END IF;
  RETURN existing;
 END IF;
 IF hive.status='inativa' THEN RAISE SQLSTATE 'MEL04' USING MESSAGE='Colmeia inativa nao aceita novos manejos.'; END IF;
 PERFORM public.validar_ocorrido_em_manejo(incoming.ocorrido_em);
 incoming.created_at:=clock_timestamp();
 INSERT INTO public.manejos SELECT (incoming).*;
 RETURN incoming;
END; $$;
REVOKE ALL ON FUNCTION public.registrar_manejo_validado(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.registrar_manejo(p_payload jsonb) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE result public.manejos; child public.colmeias; child_id uuid; birth_type text;
BEGIN
 IF p_payload->>'dividiu'='true' THEN
  child_id:=(p_payload->>'filha_id')::uuid;
  birth_type:=p_payload->>'filha_tipo_caixa';
  IF child_id IS NULL OR child_id=(p_payload->>'colmeia_id')::uuid
  OR birth_type IS NULL OR birth_type NOT IN ('INPA 10x10','INPA 12x12','INPA 18x18','INPA 20x20','INPA 22x22','baú') THEN
   RAISE invalid_parameter_value USING MESSAGE='Informe identidade propria e tipo de caixa da filha.';
  END IF;
  result:=public.registrar_manejo_validado(p_payload-'filha_id'-'filha_tipo_caixa');
  SELECT * INTO child FROM public.colmeias WHERE divisao_manejo_id=result.id;
  IF FOUND THEN
   IF child.id IS DISTINCT FROM child_id OR child.tipo_caixa_nascimento IS DISTINCT FROM birth_type
   OR child.mae_colmeia_id IS DISTINCT FROM result.colmeia_id THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE='Operacao ja confirmada com outra identidade ou caixa de nascimento.';
   END IF;
  ELSE
   INSERT INTO public.colmeias(id,identificador,empresa_dona_id,tipo_caixa,mae_colmeia_id,divisao_manejo_id,tipo_caixa_nascimento)
   SELECT child_id,'DIV-'||child_id::text,c.empresa_dona_id,birth_type,c.id,result.id,birth_type
   FROM public.colmeias c WHERE c.id=result.colmeia_id RETURNING * INTO child;
  END IF;
  RETURN jsonb_build_object('manejo_id',result.id,'filha',to_jsonb(child));
 END IF;
 -- Child parameters never turn a common/legacy management into a division.
 result:=public.registrar_manejo_validado(p_payload);
 RETURN jsonb_build_object('manejo_id',result.id,'filha',NULL);
END; $$;
REVOKE ALL ON FUNCTION public.registrar_manejo(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.registrar_manejo(jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
