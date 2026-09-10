ALTER TABLE ONLY public.manejos
  DROP CONSTRAINT manejos_colmeia_id_fkey,
  ADD CONSTRAINT manejos_colmeia_id_fkey
    FOREIGN KEY (colmeia_id)
    REFERENCES public.colmeias(id)
    ON UPDATE NO ACTION
    ON DELETE RESTRICT
    NOT DEFERRABLE;
