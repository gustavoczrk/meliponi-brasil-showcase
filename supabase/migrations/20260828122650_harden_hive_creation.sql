ALTER POLICY "Empresa insere colmeia atrelada ao seu proprio ID"
ON public.colmeias
WITH CHECK (
  auth.uid() = empresa_dona_id
  AND public.is_empresa()
);
