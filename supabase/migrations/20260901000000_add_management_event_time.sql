ALTER TABLE public.manejos
  ADD COLUMN ocorrido_em timestamp with time zone;

CREATE INDEX manejos_colmeia_ocorrido_em_idx
  ON public.manejos (colmeia_id, ocorrido_em)
  WHERE ocorrido_em IS NOT NULL;

REVOKE INSERT
ON TABLE public.manejos
FROM authenticated;

GRANT INSERT (
  id,
  colmeia_id,
  produtor_id,
  saude,
  alimento,
  postura,
  observacoes,
  latitude,
  longitude,
  ocorrido_em
)
ON TABLE public.manejos
TO authenticated;

ALTER POLICY "Produtor insere manejo na colmeia da sua empresa"
  ON public.manejos
  WITH CHECK (
    auth.uid() = produtor_id
    AND ocorrido_em IS NOT NULL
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
