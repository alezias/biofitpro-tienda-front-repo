# BioFitPro SKU scheme

SKUs are **permanent**. Once a SKU is assigned it never changes, even if the product's title, category, price or catalog position changes, and a number is never reused after a product is removed.

## Format

- **Product:** `BFP-<CAT>-<NNN>`, for example `BFP-PRO-001`.
  - `BFP` = BioFitPro.
  - `<CAT>` = the 3-letter category code from the table below.
  - `<NNN>` = a 3-digit, zero-padded number, counted separately in each category. The first assignment (2026-12-16) numbered products in catalog page order, then in their order on the page.
- **Variant or flavor:** `<product SKU>-<CODE>`, for example `BFP-PRO-001-CHO`. `<CODE>` is 2–4 capital letters, unique within the product (see the option codes below).
- **Combos** get their own product SKU, like any other product, in the category they are listed in.
- Every flavor and every variant gets a SKU, also when a product has only one flavor.

## Category codes

| Code | Category handle | Category |
|---|---|---|
| PRO | proteinas | Proteínas |
| COL | colageno-con-proteina | Colágeno con Proteína |
| CRE | creatinas | Creatinas |
| FIB | fibras | Fibras |
| PES | perdida-de-peso | Pérdida de Peso |
| VOL | volumen-y-curvas | Volumen y Curvas |
| SUP | suplementos-y-vitaminas | Suplementos y Vitaminas |
| DES | desparasitantes | Desparasitantes |
| JAR | jarabes | Jarabes |
| KID | vitaminas-para-ninos | Vitaminas para Niños |
| GOM | gomitas | Gomitas |
| FEM | cuidado-femenino | Cuidado Femenino |
| MAS | potencia-masculina | Potencia Masculina |

A new category gets a new 3-letter code; add it to this table and to `CAT_CODES` in `_work/skus.py`. Do not reuse or change a code.

## Option codes

| Code | Flavor / variant |
|---|---|
| CHO | Chocolate |
| ORE | Oreo |
| VAI | Vainilla |
| FRE | Fresa |
| LMO | Lemon-Orange |
| SS | Sin sabor |
| MEN | Menta |
| LIM | Limón |
| CER | Cereza |
| HID | Colágeno Hidrolizado |
| MAR | Colágeno Americano Marino |
| TIB | Colágeno Cartílago de Tiburón |
| GLU | Colágeno Hidrolizado Glucosamina |

A new option name not in this table gets a code made from its initials (or the first letters of a single word), up to 4 letters; if that code is taken in the product, a letter is added. Add common ones to `OPT_CODES` in `_work/skus.py`.

## Where SKUs live

- `products.json`: `sku` on each product; `variantSkus` on each product, a list of `{type: "flavor"|"variant", name, sku}` that matches `flavors` and `variants`.
- `_work/sku_registry.json`: the record of every SKU ever assigned (handle → SKU, option name → SKU) and the next free number per category. **This file is the source of truth; do not delete it.**

## Adding products

1. Add the product to `products.json` (or to the `_work/data_*.py` files and rebuild with `build_json.py`).
2. Run `python skus.py` in `_work/`. It keeps every SKU already in the registry and gives each new product the next free number in its category, and each new flavor or variant a new code.
3. Run `python review.py` to rebuild `review.html`.

A product is identified by its `handle`. If a handle is changed, change the key in `sku_registry.json` too, or the product gets a new SKU.
