REVOKE ALL PRIVILEGES
ON TABLE public.profiles, public.colmeias, public.manejos
FROM anon;

REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON TABLE public.profiles, public.colmeias, public.manejos
FROM authenticated;

REVOKE UPDATE
ON TABLE public.manejos
FROM authenticated;

REVOKE EXECUTE
ON FUNCTION public.rls_auto_enable()
FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated;
