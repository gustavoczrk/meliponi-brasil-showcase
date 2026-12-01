-- P1: explicit operational context. No production owner, account or data seeded.
-- Existing owners/IDs/history remain unchanged. Provision contexts only via a
-- separately reviewed privileged operation after confirming legitimate identity.
CREATE TABLE public.contextos_operacionais (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nome text NOT NULL CHECK (length(btrim(nome)) BETWEEN 1 AND 120),
 owner_profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
 ativo boolean NOT NULL DEFAULT true
);
ALTER TABLE public.contextos_operacionais ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contextos_operacionais FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.contextos_operacionais TO authenticated;
CREATE POLICY "Admin consulta contextos" ON public.contextos_operacionais
 FOR SELECT TO authenticated USING (public.is_admin());

-- Internal helper; locks serialize context deactivation/role change and writes.
CREATE FUNCTION public.admin_contexto_owner(p_contexto uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE actor_role text; owner_id uuid; owner_role text;
BEGIN
 SELECT p.role INTO actor_role FROM public.profiles p WHERE p.id=auth.uid() FOR SHARE;
 IF actor_role IS DISTINCT FROM 'admin' THEN
  RAISE insufficient_privilege USING MESSAGE='Acesso administrativo necessario.';
 END IF;
 SELECT c.owner_profile_id INTO owner_id FROM public.contextos_operacionais c
 WHERE c.id=p_contexto AND c.ativo FOR SHARE;
 IF owner_id IS NULL THEN
  RAISE SQLSTATE 'PT404' USING MESSAGE='Contexto operacional indisponivel.';
 END IF;
 SELECT p.role INTO owner_role FROM public.profiles p WHERE p.id=owner_id FOR SHARE;
 IF owner_role IS DISTINCT FROM 'empresa' THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Referencia proprietaria invalida.';
 END IF;
 RETURN owner_id;
END; $$;
REVOKE ALL ON FUNCTION public.admin_contexto_owner(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.admin_operacao_snapshot(p_contexto uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE owner_id uuid;
BEGIN
 owner_id := public.admin_contexto_owner(p_contexto);
 RETURN jsonb_build_object(
  'contexto',(SELECT jsonb_build_object('id',c.id,'nome',c.nome,'owner_profile_id',owner_id) FROM public.contextos_operacionais c WHERE c.id=p_contexto),
  'colmeias',COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at DESC,c.id) FROM public.colmeias c WHERE c.empresa_dona_id=owner_id),'[]'::jsonb),
  'equipe',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome) ORDER BY p.nome,p.id) FROM public.profiles p WHERE p.role='produtor' AND p.empresa_id=owner_id),'[]'::jsonb),
  'disponiveis',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome) ORDER BY p.nome,p.id) FROM public.profiles p WHERE p.role='produtor' AND p.empresa_id IS NULL AND NOT EXISTS(SELECT 1 FROM public.cliente_usuarios cu WHERE cu.profile_id=p.id)),'[]'::jsonb)
 );
END; $$;

CREATE FUNCTION public.admin_cadastrar_colmeia(p_contexto uuid, p_id uuid, p_identificador text)
RETURNS public.colmeias LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE owner_id uuid; result public.colmeias; identifier text := btrim(p_identificador);
BEGIN
 owner_id := public.admin_contexto_owner(p_contexto);
 IF p_id IS NULL OR identifier IS NULL OR length(identifier) NOT BETWEEN 1 AND 120 THEN
  RAISE invalid_parameter_value USING MESSAGE='Identificador e ID validos sao obrigatorios.';
 END IF;
 INSERT INTO public.colmeias(id,identificador,empresa_dona_id)
 VALUES(p_id,identifier,owner_id) ON CONFLICT(id) DO NOTHING;
 SELECT * INTO result FROM public.colmeias c WHERE c.id=p_id;
 IF result.empresa_dona_id IS DISTINCT FROM owner_id OR result.identificador IS DISTINCT FROM identifier THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='ID ja utilizado com outros dados.';
 END IF;
 RETURN result;
END; $$;

CREATE FUNCTION public.admin_vincular_produtor(p_contexto uuid, p_produtor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE owner_id uuid; target public.profiles;
BEGIN
 owner_id := public.admin_contexto_owner(p_contexto);
 SELECT * INTO target FROM public.profiles p WHERE p.id=p_produtor FOR UPDATE;
 IF NOT FOUND OR target.role <> 'produtor' OR (target.empresa_id IS NOT NULL AND target.empresa_id <> owner_id)
 OR EXISTS(SELECT 1 FROM public.cliente_usuarios cu WHERE cu.profile_id=p_produtor) THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Produtor indisponivel ou vinculado a outra equipe.';
 END IF;
 UPDATE public.profiles SET empresa_id=owner_id WHERE id=p_produtor;
END; $$;

CREATE FUNCTION public.admin_desvincular_produtor(p_contexto uuid, p_produtor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $$
DECLARE owner_id uuid; target public.profiles;
BEGIN
 owner_id := public.admin_contexto_owner(p_contexto);
 SELECT * INTO target FROM public.profiles p WHERE p.id=p_produtor FOR UPDATE;
 IF NOT FOUND OR target.role <> 'produtor' OR target.empresa_id IS DISTINCT FROM owner_id THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE='Equipe alterada. Atualize os dados antes de continuar.';
 END IF;
 UPDATE public.profiles SET empresa_id=NULL WHERE id=p_produtor;
END; $$;

REVOKE ALL ON FUNCTION public.admin_operacao_snapshot(uuid), public.admin_cadastrar_colmeia(uuid,uuid,text),
 public.admin_vincular_produtor(uuid,uuid), public.admin_desvincular_produtor(uuid,uuid)
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_operacao_snapshot(uuid), public.admin_cadastrar_colmeia(uuid,uuid,text),
 public.admin_vincular_produtor(uuid,uuid), public.admin_desvincular_produtor(uuid,uuid) TO authenticated;

-- Initial hive registration belongs exclusively to the controlled admin RPC.
-- No change to SELECT/UPDATE/DELETE, management INSERT or historical relations.
REVOKE INSERT ON public.colmeias FROM authenticated;
DROP POLICY "Empresa insere colmeia atrelada ao seu proprio ID" ON public.colmeias;
