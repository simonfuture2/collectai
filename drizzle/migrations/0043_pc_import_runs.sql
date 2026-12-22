CREATE TABLE public.pc_import_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','ok','failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  file_rows integer NOT NULL DEFAULT 0,
  saved_rows integer NOT NULL DEFAULT 0,
  skipped_rows integer NOT NULL DEFAULT 0,
  cards_refreshed jsonb,
  error text
);
CREATE INDEX pc_import_runs_category_started_idx ON public.pc_import_runs (category, started_at DESC);
GRANT SELECT ON public.pc_import_runs TO authenticated;
GRANT ALL ON public.pc_import_runs TO service_role;
ALTER TABLE public.pc_import_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view price import runs" ON public.pc_import_runs
  FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

-- One CSV line -> its fields (handles "quoted, fields" and doubled quotes).
CREATE OR REPLACE FUNCTION public.pc_csv_fields(line text)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT array_agg(
    CASE WHEN m[1] LIKE '"%' THEN replace(substr(m[1], 2, length(m[1]) - 2), '""', '"') ELSE m[1] END
    ORDER BY ord)
  FROM regexp_matches(line || ',', '("(?:[^"]|"")*"|[^,]*),', 'g') WITH ORDINALITY AS t(m, ord)
$$;

-- "$1,234.56" -> 123456 pennies; anything else -> null.
CREATE OR REPLACE FUNCTION public.pc_cents(v text)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN v ~ '^\$?[0-9,]{1,12}(\.[0-9]{1,4})?$'
    THEN round(translate(v, '$,', '')::numeric * 100)::integer END
$$;

CREATE OR REPLACE FUNCTION public.pc_date(v text)
RETURNS date LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN
  IF v IS NULL OR v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RETURN NULL; END IF;
  RETURN v::date;
EXCEPTION WHEN others THEN RETURN NULL;
END $$;

-- Reads a slice of PriceCharting's price file (whole lines) and saves every column the file carries.
CREATE OR REPLACE FUNCTION public.pc_import_chunk(p_run uuid, p_category text, p_header text, p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  hdr text[] := public.pc_csv_fields(lower(btrim(p_header, E' \r\n\uFEFF')));
  money text[] := ARRAY['loose-price','cib-price','new-price','graded-price','box-only-price','manual-only-price',
    'bgs-10-price','condition-17-price','condition-18-price',
    'condition-9-price','condition-10-price','condition-13-price','condition-14-price','condition-15-price','condition-16-price',
    'condition-19-price','condition-20-price','condition-21-price','condition-22-price',
    'retail-loose-buy','retail-loose-sell','retail-cib-buy','retail-cib-sell','retail-new-buy','retail-new-sell'];
  texts text[] := ARRAY['console-name','upc','asin','epid','genre'];
  cols text := ''; vals text := ''; sets text := ''; k text; c text;
  n_lines integer; n_saved integer;
BEGIN
  IF NOT (hdr @> ARRAY['id','product-name','loose-price']) THEN
    RAISE EXCEPTION 'Price file header not recognised';
  END IF;
  FOREACH k IN ARRAY money LOOP
    IF k = ANY(hdr) THEN
      c := replace(k, '-', '_');
      cols := cols || format(', %I', c);
      vals := vals || format(', public.pc_cents(j->>%L)', k);
      sets := sets || format(', %I = excluded.%I', c, c);
    END IF;
  END LOOP;
  FOREACH k IN ARRAY texts LOOP
    IF k = ANY(hdr) THEN
      c := replace(k, '-', '_');
      cols := cols || format(', %I', c);
      vals := vals || format(', nullif(j->>%L, '''')', k);
      sets := sets || format(', %I = excluded.%I', c, c);
    END IF;
  END LOOP;
  IF 'sales-volume' = ANY(hdr) THEN
    cols := cols || ', sales_volume';
    vals := vals || ', CASE WHEN j->>''sales-volume'' ~ ''^[0-9]{1,9}$'' THEN (j->>''sales-volume'')::integer END';
    sets := sets || ', sales_volume = excluded.sales_volume';
  END IF;
  IF 'release-date' = ANY(hdr) THEN
    cols := cols || ', release_date';
    vals := vals || ', public.pc_date(j->>''release-date'')';
    sets := sets || ', release_date = excluded.release_date';
  END IF;

  EXECUTE format($q$
    WITH lines AS (
      SELECT rtrim(l, E'\r') AS l FROM unnest(string_to_array($1, E'\n')) AS l WHERE btrim(l, E' \r') <> ''
    ), f AS (
      SELECT CASE WHEN position('"' in l) = 0 THEN string_to_array(l, ',') ELSE public.pc_csv_fields(l) END AS a FROM lines
    ), ok AS (
      SELECT jsonb_object($2, a) AS j FROM f WHERE array_length(a, 1) = $3
    ), good AS (
      SELECT DISTINCT ON ((j->>'id')::bigint) j FROM ok
      WHERE j->>'id' ~ '^[0-9]{1,18}$' AND nullif(j->>'product-name', '') IS NOT NULL
    ), ins AS (
      INSERT INTO public.pricecharting_catalog (id, product_name, category, last_synced_at, updated_at %s)
      SELECT (j->>'id')::bigint, j->>'product-name', $4, now(), now() %s FROM good
      ON CONFLICT (id) DO UPDATE SET product_name = excluded.product_name, category = excluded.category,
        last_synced_at = now(), updated_at = now() %s
      RETURNING 1
    )
    SELECT (SELECT count(*) FROM lines), (SELECT count(*) FROM ins)
  $q$, cols, vals, sets)
  INTO n_lines, n_saved
  USING p_body, hdr, array_length(hdr, 1), p_category;

  UPDATE public.pc_import_runs
    SET file_rows = file_rows + n_lines, saved_rows = saved_rows + n_saved, skipped_rows = skipped_rows + (n_lines - n_saved)
    WHERE id = p_run;
  RETURN jsonb_build_object('lines', n_lines, 'saved', n_saved, 'skipped', n_lines - n_saved);
END $$;

REVOKE ALL ON FUNCTION public.pc_import_chunk(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pc_import_chunk(uuid, text, text, text) TO service_role;