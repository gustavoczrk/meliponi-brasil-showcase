CREATE FUNCTION public.preparar_usuario_cliente(
  p_profile_id uuid,
  p_cliente_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
SET row_security TO 'on'
AS $function$
DECLARE
  target_role text;
  target_empresa_id uuid;
  existing_cliente_id uuid;
BEGIN
  IF public.auth_user_role() IS DISTINCT FROM 'admin' THEN
    RAISE insufficient_privilege
      USING MESSAGE = 'Apenas admin pode preparar usuarios cliente.';
  END IF;

  IF p_profile_id IS NULL OR p_cliente_id IS NULL THEN
    RAISE invalid_parameter_value
      USING MESSAGE = 'Profile e organizacao cliente sao obrigatorios.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  PERFORM 1
  FROM public.clientes
  WHERE id = p_cliente_id;

  IF NOT FOUND THEN
    RAISE SQLSTATE 'PT404'
      USING MESSAGE = 'Organizacao cliente nao encontrada.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  SELECT role, empresa_id
  INTO target_role, target_empresa_id
  FROM public.profiles
  WHERE id = p_profile_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE SQLSTATE 'PT404'
      USING MESSAGE = 'Profile nao encontrado.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  SELECT cliente_id
  INTO existing_cliente_id
  FROM public.cliente_usuarios
  WHERE profile_id = p_profile_id;

  IF FOUND THEN
    IF existing_cliente_id IS DISTINCT FROM p_cliente_id THEN
      RAISE SQLSTATE 'PT409'
        USING MESSAGE = 'Profile ja associado a outra organizacao cliente.';
    END IF;

    IF target_role IS DISTINCT FROM 'cliente' THEN
      RAISE SQLSTATE 'PT409'
        USING MESSAGE = 'Membership existente possui role de profile inconsistente.';
    END IF;

    RETURN;
  END IF;

  IF target_role = 'cliente' THEN
    NULL;
  ELSIF target_role = 'produtor' AND target_empresa_id IS NULL THEN
    PERFORM set_config('row_security', 'on', true);

    UPDATE public.profiles
    SET role = 'cliente'
    WHERE id = p_profile_id;
  ELSE
    RAISE SQLSTATE 'PT409'
      USING MESSAGE = 'Estado atual do profile nao permite preparacao como cliente.';
  END IF;

  PERFORM set_config('row_security', 'on', true);

  INSERT INTO public.cliente_usuarios (cliente_id, profile_id)
  VALUES (p_cliente_id, p_profile_id);
END;
$function$;

REVOKE ALL
ON FUNCTION public.preparar_usuario_cliente(uuid, uuid)
FROM PUBLIC, anon, service_role;

GRANT EXECUTE
ON FUNCTION public.preparar_usuario_cliente(uuid, uuid)
TO authenticated;
