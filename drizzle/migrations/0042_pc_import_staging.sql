CREATE TABLE public.pc_import_staging (
  id bigint PRIMARY KEY,
  console_name text, product_name text,
  loose_price integer, cib_price integer, new_price integer, graded_price integer, box_only_price integer,
  manual_only_price integer, bgs_10_price integer, condition_17_price integer, condition_18_price integer,
  retail_loose_buy integer, retail_loose_sell integer, retail_cib_buy integer, retail_cib_sell integer,
  retail_new_buy integer, retail_new_sell integer,
  upc text, sales_volume integer, genre text, asin text, epid text, release_date date
);
ALTER TABLE public.pc_import_staging ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.pc_import_staging IS 'Import staging for PriceCharting price files. No app access.';