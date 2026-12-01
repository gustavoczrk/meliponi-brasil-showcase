-- Preserve existing INSERT RLS, grants and event-time validation. This guard
-- serializes producer sends with hive inactivation and producer unlinking.
CREATE FUNCTION public.bloquear_envio_manejo_inativo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  actor_id uuid := auth.uid();
  actor_role text;
  actor_company uuid;
  hive_company uuid;
  hive_status text;
BEGIN
  -- Do not expose a foreign hive's status or replace identity/tenant RLS.
  IF actor_id IS NULL OR actor_id IS DISTINCT FROM NEW.produtor_id THEN
    RETURN NEW;
  END IF;

  SELECT p.role, p.empresa_id INTO actor_role, actor_company
  FROM public.profiles AS p
  WHERE p.id = actor_id
  FOR SHARE;

  IF actor_role IS DISTINCT FROM 'produtor' THEN
    RETURN NEW;
  END IF;

  IF actor_company IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'MEL05',
      MESSAGE = 'Produtor sem vinculo com empresa. Procure a empresa responsavel.';
  END IF;

  SELECT c.empresa_dona_id, c.status INTO hive_company, hive_status
  FROM public.colmeias AS c
  WHERE c.id = NEW.colmeia_id
    AND c.empresa_dona_id = actor_company
  FOR SHARE;

  IF hive_company IS DISTINCT FROM actor_company THEN
    RETURN NEW;
  END IF;

  -- Current status at send time governs even previously recorded offline events.
  IF hive_status = 'inativa' THEN
    RAISE EXCEPTION USING
      ERRCODE = 'MEL04',
      MESSAGE = 'Colmeia inativa nao aceita novos manejos. Procure a empresa responsavel.';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.bloquear_envio_manejo_inativo()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER bloquear_envio_manejo_inativo
BEFORE INSERT ON public.manejos
FOR EACH ROW EXECUTE FUNCTION public.bloquear_envio_manejo_inativo();
