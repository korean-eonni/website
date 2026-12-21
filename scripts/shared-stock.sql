-- Run schema first, then register recipes and return the verified old holds
-- together in one transaction. Only real products are written by orders.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS kit_recipe jsonb,
  ADD COLUMN IF NOT EXISTS pack_size integer NOT NULL DEFAULT 1 CHECK(pack_size>0),
  ADD COLUMN IF NOT EXISTS open_units integer NOT NULL DEFAULT 0 CHECK(open_units>=0);
-- next
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS kit_units jsonb,
  ADD COLUMN IF NOT EXISTS kit_splits jsonb;
-- next
CREATE OR REPLACE FUNCTION public.eonni_kit_stock() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $f$
DECLARE qty integer;
BEGIN
  IF NEW.kit_recipe IS NULL THEN RETURN NEW; END IF;
  SELECT COALESCE(MIN(CASE WHEN p.is_active=1 AND
    (coalesce(p.coming_soon,0)=0 OR (p.stock_quantity=0 AND p.open_units>0))
    THEN (greatest(0,p.stock_quantity)::int*p.pack_size+p.open_units)/c.value::int ELSE 0 END),0)
    INTO qty
    FROM jsonb_each_text(NEW.kit_recipe) c LEFT JOIN public.products p ON p.id=c.key;
  NEW.stock_quantity := qty;
  NEW.coming_soon := CASE WHEN qty>0 THEN 0 ELSE 1 END;
  RETURN NEW;
END $f$;
-- next
CREATE OR REPLACE TRIGGER eonni_kit_projection
 BEFORE UPDATE OF kit_recipe,stock_quantity,coming_soon ON public.products
 FOR EACH ROW WHEN (NEW.kit_recipe IS NOT NULL) EXECUTE FUNCTION public.eonni_kit_stock();
-- next
CREATE OR REPLACE FUNCTION public.eonni_part_stock() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $f$
DECLARE target text;
BEGIN
  FOR target IN SELECT id FROM public.products WHERE kit_recipe ? NEW.id ORDER BY id FOR UPDATE
  LOOP
    UPDATE public.products SET kit_recipe=kit_recipe,updated_at=now() WHERE id=target;
  END LOOP;
  RETURN NEW;
END $f$;
-- next
CREATE OR REPLACE TRIGGER eonni_refresh_kit_stock
 AFTER UPDATE OF stock_quantity,open_units,coming_soon,is_active,pack_size ON public.products
 FOR EACH ROW WHEN (NEW.kit_recipe IS NULL AND
   (OLD.stock_quantity,OLD.open_units,OLD.coming_soon,OLD.is_active,OLD.pack_size)
   IS DISTINCT FROM (NEW.stock_quantity,NEW.open_units,NEW.coming_soon,NEW.is_active,NEW.pack_size))
 EXECUTE FUNCTION public.eonni_part_stock();
