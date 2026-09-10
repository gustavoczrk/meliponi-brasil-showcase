-- =============================================================================
-- Meliponi Brasil v2 - baseline curado do estado remoto observado em D1/D1.1
-- =============================================================================
-- Este arquivo descreve somente objetos próprios da aplicação. Infraestrutura
-- gerenciada pelo Supabase (roles, extensões, ownerships, publicações e ACLs de
-- plataforma) foi deliberadamente excluída.
--
-- Requisito para D3: os defaults de colmeias.id e manejos.id dependem de
-- gen_random_uuid(). Nenhuma extensão é habilitada aqui; a disponibilidade e a
-- resolução dessa função no Supabase local deverão ser confirmadas na D3.
--
-- REPRODUZIDO INTENCIONALMENTE PARA CARACTERIZAÇÃO — correção prevista em D6:
-- policies e grants amplos, possibilidade de reinserção privilegiada de
-- profiles e manejos.colmeia_id com ON DELETE CASCADE.

-- =============================================================================
-- 1. Tabelas da aplicação
-- =============================================================================

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  role text DEFAULT 'produtor'::text NOT NULL,
  nome text NOT NULL,
  empresa_id uuid,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  email character varying(255) NOT NULL,
  CONSTRAINT profiles_role_check
    CHECK (role = ANY (ARRAY['admin'::text, 'empresa'::text, 'produtor'::text]))
);

CREATE TABLE public.colmeias (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  identificador text NOT NULL,
  empresa_dona_id uuid,
  status text DEFAULT 'ativa'::text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT colmeias_status_check
    CHECK (status = ANY (ARRAY['ativa'::text, 'inativa'::text, 'manutencao'::text]))
);

CREATE TABLE public.manejos (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  colmeia_id uuid NOT NULL,
  produtor_id uuid NOT NULL,
  saude text NOT NULL,
  alimento text NOT NULL,
  postura text NOT NULL,
  observacoes text,
  latitude double precision,
  longitude double precision,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- =============================================================================
-- 2. Constraints e índices
-- =============================================================================

ALTER TABLE ONLY public.colmeias
  ADD CONSTRAINT colmeias_identificador_key UNIQUE (identificador);

ALTER TABLE ONLY public.colmeias
  ADD CONSTRAINT colmeias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.manejos
  ADD CONSTRAINT manejos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.profiles
  ADD CONSTRAINT profiles_email_key UNIQUE (email);

ALTER TABLE ONLY public.profiles
  ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

CREATE INDEX colmeias_empresa_dona_id_idx
  ON public.colmeias USING btree (empresa_dona_id);

CREATE INDEX manejos_colmeia_id_idx
  ON public.manejos USING btree (colmeia_id);

CREATE INDEX manejos_created_at_idx
  ON public.manejos USING btree (created_at DESC);

CREATE INDEX manejos_produtor_id_idx
  ON public.manejos USING btree (produtor_id);

CREATE INDEX profiles_empresa_id_idx
  ON public.profiles USING btree (empresa_id)
  WHERE role = 'produtor'::text;

ALTER TABLE ONLY public.colmeias
  ADD CONSTRAINT colmeias_empresa_dona_id_fkey
  FOREIGN KEY (empresa_dona_id) REFERENCES public.profiles(id);

ALTER TABLE ONLY public.manejos
  ADD CONSTRAINT manejos_colmeia_id_fkey
  FOREIGN KEY (colmeia_id) REFERENCES public.colmeias(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.manejos
  ADD CONSTRAINT manejos_produtor_id_fkey
  FOREIGN KEY (produtor_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.profiles
  ADD CONSTRAINT profiles_id_fkey
  FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- O snapshot remoto não contém uma FK para public.profiles.empresa_id.

-- =============================================================================
-- 3. Funções auxiliares, RPCs e funções de trigger
-- =============================================================================

CREATE OR REPLACE FUNCTION public.auth_user_role()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
BEGIN
  PERFORM set_config('row_security', 'off', true);
  SELECT role INTO user_role FROM public.profiles WHERE id = auth.uid();
  RETURN user_role;
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.auth_user_role() = 'admin';
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_empresa()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.auth_user_role() = 'empresa';
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_produtor()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN public.auth_user_role() = 'produtor';
END;
$function$;

CREATE OR REPLACE FUNCTION public.profile_visible_to_empresa(target_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM set_config('row_security', 'off', true);

  IF EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = target_profile_id
      AND p.role = 'produtor'
      AND p.empresa_id = auth.uid()
  ) THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.manejos m
    INNER JOIN public.colmeias c ON c.id = m.colmeia_id
    WHERE m.produtor_id = target_profile_id
      AND c.empresa_dona_id = auth.uid()
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, role, nome, email)
  VALUES (
    NEW.id,
    'produtor',
    COALESCE(NEW.raw_user_meta_data->>'nome', 'Usuário do Sistema'),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  caller_role text;
BEGIN
  SELECT role INTO caller_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF caller_role = 'admin' THEN
    RETURN NEW;
  END IF;

  IF caller_role = 'empresa'
     AND OLD.role = 'produtor'
     AND (OLD.empresa_id = auth.uid() OR OLD.empresa_id IS NULL)
     AND NEW.role = 'produtor'
     AND NEW.empresa_id = auth.uid()
  THEN
    RETURN NEW;
  END IF;

  IF caller_role = 'empresa'
     AND OLD.role = 'produtor'
     AND OLD.empresa_id = auth.uid()
     AND NEW.role = 'produtor'
     AND NEW.empresa_id IS NULL
  THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Alteração de role não permitida. Contate o administrador.';
  END IF;

  IF NEW.empresa_id IS DISTINCT FROM OLD.empresa_id THEN
    RAISE EXCEPTION 'Alteração de empresa_id não permitida.';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_promover_empresa(
  p_user_id uuid,
  p_nome text,
  p_email text
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  result public.profiles;
BEGIN
  PERFORM set_config('row_security', 'off', true);

  IF public.auth_user_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Apenas admin pode promover contas para empresa';
  END IF;

  UPDATE public.profiles
  SET
    nome = p_nome,
    email = p_email,
    role = 'empresa',
    empresa_id = NULL
  WHERE id = p_user_id
  RETURNING * INTO result;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil não encontrado: %', p_user_id;
  END IF;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.vincular_produtor_empresa(
  p_user_id uuid,
  p_nome text,
  p_email text
)
RETURNS TABLE (
  id uuid,
  nome text,
  email text,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  caller_role text;
  updated public.profiles%ROWTYPE;
BEGIN
  PERFORM set_config('row_security', 'off', true);
  SELECT p.role INTO caller_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF caller_role IS DISTINCT FROM 'empresa' THEN
    RAISE EXCEPTION 'Apenas contas empresa podem vincular produtores';
  END IF;

  UPDATE public.profiles AS p
  SET
    nome = p_nome,
    email = p_email,
    role = 'produtor',
    empresa_id = auth.uid()
  WHERE p.id = p_user_id
    AND p.role = 'produtor'
    AND (p.empresa_id IS NULL OR p.empresa_id = auth.uid())
  RETURNING p.* INTO updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Perfil do produtor não encontrado ou já vinculado a outra empresa';
  END IF;

  RETURN QUERY
  SELECT
    updated.id,
    updated.nome::text,
    updated.email::text,
    updated.created_at;
END;
$function$;

CREATE OR REPLACE FUNCTION public.desvincular_produtor_empresa(p_produtor_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM set_config('row_security', 'off', true);

  IF public.auth_user_role() IS DISTINCT FROM 'empresa' THEN
    RAISE EXCEPTION 'Apenas contas empresa podem desvincular produtores';
  END IF;

  UPDATE public.profiles
  SET empresa_id = NULL
  WHERE id = p_produtor_id
    AND role = 'produtor'
    AND empresa_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produtor não encontrado ou não pertence à sua equipe';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_rastreio_publico(p_colmeia_id uuid)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  result json;
BEGIN
  PERFORM set_config('row_security', 'off', true);

  SELECT json_build_object(
    'colmeia', json_build_object(
      'id', c.id,
      'identificador', c.identificador,
      'status', c.status,
      'created_at', c.created_at
    ),
    'empresa', json_build_object('nome', e.nome),
    'ultimo_manejo', (
      SELECT json_build_object(
        'created_at', m.created_at,
        'saude', m.saude,
        'alimento', m.alimento,
        'postura', m.postura
      )
      FROM public.manejos m
      WHERE m.colmeia_id = c.id
      ORDER BY m.created_at DESC
      LIMIT 1
    ),
    'total_manejos', (
      SELECT count(*)::int
      FROM public.manejos m
      WHERE m.colmeia_id = c.id
    )
  )
  INTO result
  FROM public.colmeias c
  INNER JOIN public.profiles e ON e.id = c.empresa_dona_id
  WHERE c.id = p_colmeia_id;

  IF result IS NULL THEN
    RAISE EXCEPTION 'Colmeia não encontrada';
  END IF;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
RETURNS event_trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table', 'partitioned table')
  LOOP
    IF cmd.schema_name IS NOT NULL
       AND cmd.schema_name IN ('public')
       AND cmd.schema_name NOT IN ('pg_catalog', 'information_schema')
       AND cmd.schema_name NOT LIKE 'pg_toast%'
       AND cmd.schema_name NOT LIKE 'pg_temp%'
    THEN
      BEGIN
        EXECUTE format(
          'alter table if exists %s enable row level security',
          cmd.object_identity
        );
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
    ELSE
      RAISE LOG
        'rls_auto_enable: skip % (either system schema or not in enforced list: %.)',
        cmd.object_identity,
        cmd.schema_name;
    END IF;
  END LOOP;
END;
$function$;

-- =============================================================================
-- 4. Triggers de linha customizados
-- =============================================================================

CREATE TRIGGER trg_protect_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_columns();

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- 5. RLS e policies observadas
-- =============================================================================

ALTER TABLE public.colmeias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manejos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- profiles: 9 policies

CREATE POLICY "Admin atualiza perfis"
  ON public.profiles FOR UPDATE TO authenticated
  USING (public.auth_user_role() = 'admin'::text)
  WITH CHECK (public.auth_user_role() = 'admin'::text);

CREATE POLICY "Admin deleta perfis empresa"
  ON public.profiles FOR DELETE TO authenticated
  USING (public.auth_user_role() = 'admin'::text AND role = 'empresa'::text);

CREATE POLICY "Admin insere perfis"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (public.auth_user_role() = 'admin'::text);

CREATE POLICY "Admin le todos perfis"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.auth_user_role() = 'admin'::text);

CREATE POLICY "Empresa atualiza produtores da equipe"
  ON public.profiles FOR UPDATE TO authenticated
  USING (
    public.auth_user_role() = 'empresa'::text
    AND role = 'produtor'::text
    AND (empresa_id = auth.uid() OR empresa_id IS NULL)
  )
  WITH CHECK (
    public.auth_user_role() = 'empresa'::text
    AND role = 'produtor'::text
    AND empresa_id = auth.uid()
  );

CREATE POLICY "Empresa le perfis de produtores vinculados"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.profile_visible_to_empresa(id));

CREATE POLICY "Usuario atualiza proprio perfil"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Usuario insere proprio perfil"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Usuario le proprio perfil"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

-- colmeias: 8 policies

CREATE POLICY "Admin atualiza qualquer colmeia"
  ON public.colmeias FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin deleta qualquer colmeia"
  ON public.colmeias FOR DELETE TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin le todas colmeias"
  ON public.colmeias FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "Empresa atualiza suas colmeias"
  ON public.colmeias FOR UPDATE TO authenticated
  USING (auth.uid() = empresa_dona_id)
  WITH CHECK (auth.uid() = empresa_dona_id);

CREATE POLICY "Empresa deleta sua propria colmeia"
  ON public.colmeias FOR DELETE TO authenticated
  USING (auth.uid() = empresa_dona_id);

CREATE POLICY "Empresa insere colmeia atrelada ao seu proprio ID"
  ON public.colmeias FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = empresa_dona_id);

CREATE POLICY "Empresa le suas colmeias"
  ON public.colmeias FOR SELECT TO authenticated
  USING (empresa_dona_id = auth.uid());

CREATE POLICY "Produtor le colmeias da sua empresa"
  ON public.colmeias FOR SELECT TO authenticated
  USING (
    public.is_produtor()
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.empresa_id IS NOT NULL
        AND colmeias.empresa_dona_id = p.empresa_id
    )
  );

-- manejos: 6 policies

CREATE POLICY "Admin deleta qualquer manejo"
  ON public.manejos FOR DELETE TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin le todos manejos"
  ON public.manejos FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "Empresa deleta manejos das suas colmeias"
  ON public.manejos FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.colmeias
      WHERE colmeias.id = manejos.colmeia_id
        AND colmeias.empresa_dona_id = auth.uid()
    )
  );

CREATE POLICY "Empresa le manejos das suas colmeias"
  ON public.manejos FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.colmeias
      WHERE colmeias.id = manejos.colmeia_id
        AND colmeias.empresa_dona_id = auth.uid()
    )
  );

CREATE POLICY "Produtor insere manejo na colmeia da sua empresa"
  ON public.manejos FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = produtor_id
    AND EXISTS (
      SELECT 1
      FROM public.colmeias c
      INNER JOIN public.profiles p ON p.id = auth.uid()
      WHERE c.id = manejos.colmeia_id
        AND p.role = 'produtor'::text
        AND p.empresa_id IS NOT NULL
        AND c.empresa_dona_id = p.empresa_id
    )
  );

CREATE POLICY "Produtor le proprios manejos"
  ON public.manejos FOR SELECT TO authenticated
  USING (produtor_id = auth.uid());

-- =============================================================================
-- 6. ACLs observadas em objetos próprios do Meliponi
-- =============================================================================

GRANT ALL ON TABLE public.profiles TO anon;
GRANT ALL ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

GRANT ALL ON TABLE public.colmeias TO anon;
GRANT ALL ON TABLE public.colmeias TO authenticated;
GRANT ALL ON TABLE public.colmeias TO service_role;

GRANT ALL ON TABLE public.manejos TO anon;
GRANT ALL ON TABLE public.manejos TO authenticated;
GRANT ALL ON TABLE public.manejos TO service_role;

REVOKE ALL ON FUNCTION public.admin_promover_empresa(uuid, text, text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_promover_empresa(uuid, text, text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_promover_empresa(uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.auth_user_role() FROM PUBLIC;
GRANT ALL ON FUNCTION public.auth_user_role() TO authenticated;
GRANT ALL ON FUNCTION public.auth_user_role() TO service_role;

REVOKE ALL ON FUNCTION public.desvincular_produtor_empresa(uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.desvincular_produtor_empresa(uuid) TO authenticated;
GRANT ALL ON FUNCTION public.desvincular_produtor_empresa(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.get_rastreio_publico(uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_rastreio_publico(uuid) TO anon;
GRANT ALL ON FUNCTION public.get_rastreio_publico(uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_rastreio_publico(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_admin() TO authenticated;
GRANT ALL ON FUNCTION public.is_admin() TO service_role;

REVOKE ALL ON FUNCTION public.is_empresa() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_empresa() TO authenticated;
GRANT ALL ON FUNCTION public.is_empresa() TO service_role;

REVOKE ALL ON FUNCTION public.is_produtor() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_produtor() TO authenticated;
GRANT ALL ON FUNCTION public.is_produtor() TO service_role;

REVOKE ALL ON FUNCTION public.profile_visible_to_empresa(uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.profile_visible_to_empresa(uuid) TO authenticated;
GRANT ALL ON FUNCTION public.profile_visible_to_empresa(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.protect_profile_privileged_columns() FROM PUBLIC;
GRANT ALL ON FUNCTION public.protect_profile_privileged_columns() TO service_role;

GRANT ALL ON FUNCTION public.rls_auto_enable() TO anon;
GRANT ALL ON FUNCTION public.rls_auto_enable() TO authenticated;
GRANT ALL ON FUNCTION public.rls_auto_enable() TO service_role;

REVOKE ALL ON FUNCTION public.vincular_produtor_empresa(uuid, text, text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.vincular_produtor_empresa(uuid, text, text) TO authenticated;
GRANT ALL ON FUNCTION public.vincular_produtor_empresa(uuid, text, text) TO service_role;

-- =============================================================================
-- 7. Event trigger para operações futuras
-- =============================================================================
-- Criado somente depois da configuração inicial das tabelas public do baseline,
-- evitando que interfira na própria construção inicial.

CREATE EVENT TRIGGER ensure_rls
  ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION public.rls_auto_enable();
