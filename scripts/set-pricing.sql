CREATE OR REPLACE FUNCTION public.eonni_refresh_set_prices() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog AS $fn$
DECLARE
  box record;
  full_uah numeric;
  gift_uah numeric;
  unit_count integer;
  current_net numeric;
  new_net numeric;
  new_rate numeric;
BEGIN
  -- Each recipe is one of each SKU, including the standalone sheet mask.
  -- Prices here exclude personal discounts. Fixed-price sets keep the amount due.
  FOR box IN SELECT * FROM (VALUES
         ('15dc6bd3-d891-4d63-b042-d58a9ef0c16a', ARRAY['medicube-red-foam-cleanser-пінка-для-вми-63', 'medicube-red-succinic-acid-peeling-pad-п-70', 'medicube-red-succinic-acid-serum-сироват-57', 'medicube-red-erasing-cream-захисний-крем-13', 'medicube-red-centella-mask-заспокійлива--90']::text[], 'medicube-red-centella-mask-заспокійлива--90', 5),
         ('fc8dea72-1b64-42fb-8151-47dd71d0c890', ARRAY['medicube-pdrn-pink-niacinamide-whip-clea-1', 'medicube-pdrn-pink-niacinamide-milky-ton-2', 'medicube-hyaluronic-multi-peptide-serum--18', 'medicube-hyaluronic-moisturizing-capsule-30', 'c4c01cd1-cff1-49dc-b98d-01fea1f5d274']::text[], 'c4c01cd1-cff1-49dc-b98d-01fea1f5d274', 10),
         ('2fe3463d-4ee4-4c28-8945-a7e5239828af', ARRAY['medicube-kojic-acid-turmeric-toning-clea-88', 'medicube-deep-vita-c-pad-тонер-пади-з-ві-53', 'medicube-deep-vita-c-capsule-serum-капсу-14', 'medicube-kojic-acid-turmeric-vita-capsul-84', 'medicube-deep-vita-c-glutathione-brighte-85']::text[], 'medicube-deep-vita-c-glutathione-brighte-85', 10),
         ('7200c410-6a8f-4031-8700-fe1e6ec5cff2', ARRAY['medicube-zero-foam-cleanser-пінка-для-гл-28', 'medicube-zero-pore-toner-тонер-з-aha-bha-35', 'medicube-zero-pore-serum-2-0-сироватка-д-54', 'medicube-zero-pore-cream-2-0-зволожуючий-68', 'medicube-zero-pore-cooling-mask-зеро-пор-19']::text[], 'medicube-zero-pore-cooling-mask-зеро-пор-19', 10),
         ('f23f0ef0-d677-462c-b87e-ccc504c7dfdb', ARRAY['torriden-dive-in-low-molecular-hyaluroni-119', 'torriden-dive-in-low-molecular-hyaluroni-121', 'torriden-dive-in-low-molecular-hyaluroni-120']::text[], '', 10),
         ('907da5d6-7d50-4ae7-97ea-18dc3a2706f8', ARRAY['medicube-rosemary-pdrn-cooling-thickenin-95', 'medicube-rosemary-pdrn-hair-scalp-condit-96', 'medicube-rosemary-pdrn-scalp-serum-сиров-97']::text[], '', 10),
         ('medicube-pdrn-pink-collagen-bubble-serum-148', ARRAY['medicube-pdrn-pink-collagen-bubble-serum-73', 'medicube-pdrn-pink-collagen-toning-gel-t-6']::text[], '', 15)
    ) AS sets(set_id, components, mask_id, target_percent)
    WHERE NEW.id = ANY(sets.components) ORDER BY sets.set_id
  LOOP
    SELECT sale_price::numeric INTO current_net
      FROM public.products WHERE id = box.set_id FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    SELECT sum(sale_price::numeric), coalesce(sum(sale_price::numeric) FILTER (WHERE id=box.mask_id),0), count(*)
      INTO full_uah,gift_uah,unit_count
      FROM public.products WHERE id = ANY(box.components) AND sale_price>0;
    IF unit_count <> cardinality(box.components) THEN CONTINUE; END IF;
    IF box.target_percent = 0 THEN
      new_net := current_net;
    ELSE
      -- An included gift must remain free even if it gets more expensive.
      new_net := least(round(full_uah*(100-box.target_percent)/100),full_uah-gift_uah);
    END IF;
    IF new_net IS NULL OR new_net<=0 THEN CONTINUE; END IF;
    new_rate := nullif(greatest(0,round(100*(full_uah-new_net)/full_uah)),0);
    UPDATE public.products
       SET original_price=CASE WHEN full_uah>new_net THEN full_uah ELSE NULL END,
           sale_price=new_net, discount_amount=new_rate,
           updated_at=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
     WHERE id=box.set_id;
  END LOOP;
  RETURN NEW;
END
$fn$;

CREATE OR REPLACE TRIGGER eonni_reprice_on_component_change
AFTER UPDATE OF sale_price ON public.products FOR EACH ROW
WHEN (OLD.sale_price IS DISTINCT FROM NEW.sale_price AND NEW.id IN (
  'medicube-red-foam-cleanser-пінка-для-вми-63',
  'medicube-red-succinic-acid-peeling-pad-п-70',
  'medicube-red-succinic-acid-serum-сироват-57',
  'medicube-red-erasing-cream-захисний-крем-13',
  'medicube-red-centella-mask-заспокійлива--90',
  'medicube-pdrn-pink-niacinamide-whip-clea-1',
  'medicube-pdrn-pink-niacinamide-milky-ton-2',
  'medicube-hyaluronic-multi-peptide-serum--18',
  'medicube-hyaluronic-moisturizing-capsule-30',
  'c4c01cd1-cff1-49dc-b98d-01fea1f5d274',
  'medicube-kojic-acid-turmeric-toning-clea-88',
  'medicube-deep-vita-c-pad-тонер-пади-з-ві-53',
  'medicube-deep-vita-c-capsule-serum-капсу-14',
  'medicube-kojic-acid-turmeric-vita-capsul-84',
  'medicube-deep-vita-c-glutathione-brighte-85',
  'medicube-zero-foam-cleanser-пінка-для-гл-28',
  'medicube-zero-pore-toner-тонер-з-aha-bha-35',
  'medicube-zero-pore-serum-2-0-сироватка-д-54',
  'medicube-zero-pore-cream-2-0-зволожуючий-68',
  'medicube-zero-pore-cooling-mask-зеро-пор-19',
  'torriden-dive-in-low-molecular-hyaluroni-119',
  'torriden-dive-in-low-molecular-hyaluroni-121',
  'torriden-dive-in-low-molecular-hyaluroni-120',
  'medicube-rosemary-pdrn-cooling-thickenin-95',
  'medicube-rosemary-pdrn-hair-scalp-condit-96',
  'medicube-rosemary-pdrn-scalp-serum-сиров-97',
  'medicube-pdrn-pink-collagen-bubble-serum-73',
  'medicube-pdrn-pink-collagen-toning-gel-t-6'
))
EXECUTE FUNCTION public.eonni_refresh_set_prices();
