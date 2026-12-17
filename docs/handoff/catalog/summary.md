# BioFitPro catalog extraction — summary

Source: 66 pages in `Resources/CATÁLOGO BIOFITPRO/`. **108 products** on pages 2–64; pages 1 (cover), 65 (FAQ) and 66 (contact) are recorded in `nonProductPages` with their copy.

Files: `products.json` (data), `sku-scheme.md` (SKU rules and category codes), `images/<handle>.webp` (cut-out, transparent, ≤1200 px), `images/raw/<handle>.png` (raw crop), `review.html` (open in a browser to check every product), `catalog-palette.md`.

## Products per category

| # | Category | Products | Combos |
|---|---|---|---|
| 1 | Proteínas | 4 | 0 |
| 2 | Colágeno con Proteína | 1 | 0 |
| 3 | Creatinas | 2 | 0 |
| 4 | Fibras | 3 | 0 |
| 5 | Pérdida de Peso | 12 | 4 |
| 6 | Volumen y Curvas | 10 | 4 |
| 7 | Suplementos y Vitaminas | 45 | 0 |
| 8 | Desparasitantes | 2 | 0 |
| 9 | Jarabes | 8 | 0 |
| 10 | Vitaminas para Niños | 5 | 0 |
| 11 | Gomitas | 2 | 0 |
| 12 | Cuidado Femenino | 9 | 0 |
| 13 | Potencia Masculina | 5 | 0 |

Confidence: high 73, medium 34, low 1. Prices are all read as printed; none were ambiguous to read.

## Decisions (2026-12-16)

- **Prices** stay as printed: Seven Lax $1.00, Peptonas en polvo $17, Uro Jarabe $10, Colágenos Hidrolizados $15 for each of the 4 variants.
- **Duplicate titles**: the visible titles may repeat; the products keep their separate handles (`combo-chupapanza-con-bloom`, `combo-gluteos-con-obsequio`, `ovarina-natures-garden`, `vitamina-c-jarabe`, `multivitaminico-kids`).
- **Missing benefits**: Amebamac and Paico stay without benefits.
- **SKUs** are assigned now and are permanent; see `sku-scheme.md`.
- Price, title and missing-benefit review flags are closed. Catalog discrepancies are kept in the new `reviewNote` field (internal only).

## SKUs

Every product has `sku` (`BFP-<CAT>-<NNN>`) and `variantSkus` (one per flavor or variant, `<product SKU>-<CODE>`): 108 product SKUs and 24 flavor/variant SKUs. Each product also has `catalogPage` (same as `sourcePage`).

| Code | Category | Products | SKUs |
|---|---|---|---|
| PRO | Proteínas | 4 | BFP-PRO-001…004 |
| COL | Colágeno con Proteína | 1 | BFP-COL-001 |
| CRE | Creatinas | 2 | BFP-CRE-001…002 |
| FIB | Fibras | 3 | BFP-FIB-001…003 |
| PES | Pérdida de Peso | 12 | BFP-PES-001…012 |
| VOL | Volumen y Curvas | 10 | BFP-VOL-001…010 |
| SUP | Suplementos y Vitaminas | 45 | BFP-SUP-001…045 |
| DES | Desparasitantes | 2 | BFP-DES-001…002 |
| JAR | Jarabes | 8 | BFP-JAR-001…008 |
| KID | Vitaminas para Niños | 5 | BFP-KID-001…005 |
| GOM | Gomitas | 2 | BFP-GOM-001…002 |
| FEM | Cuidado Femenino | 9 | BFP-FEM-001…009 |
| MAS | Potencia Masculina | 5 | BFP-MAS-001…005 |

## Catalog discrepancies (`reviewNote`, 13 products)

- `BFP-VOL-001` **Vibazina** (p17): benefits in the catalog are a copy of Seven Lax's; title says cápsulas, box says tabletas; it is a Pfizer medicine (buclizine), not a supplement: check it may be sold online.
- `BFP-VOL-006` **Combo Atributos** and `BFP-VOL-007` **Combo Atributos 2**: both include Vibazina.
- `BFP-VOL-008` **Combo Glúteos** (p20): the photo shows Aguaje Hinojo, which is not in its list of contents.
- `BFP-DES-001` **Amebamac** and `BFP-DES-002` **Paico** (p45): no benefits in the catalog.
- `BFP-FIB-002` **Fibra Chupa** (p9): catalog says 400 g, label appears to show 300 g.
- `BFP-FEM-003` **Gomitas Uro** (p57): first benefit cut off in the catalog; completed from Uro Cápsulas.
- Renamed duplicates (same visible title in the catalog):
  - `BFP-PES-010` `combo-chupapanza-con-bloom`: p15 'Combo Chupapanza' ($30, with Bloom); the other is p16 ($25).
  - `BFP-VOL-010` `combo-gluteos-con-obsequio`: p21 'Combo Glúteos' ($45, Aguaje Hinojo gift); the other is p20.
  - `BFP-FEM-007` `ovarina-natures-garden`: p59 'OVARINA' (Nature's Garden box, $14); the other is p61 (Natural Medix bottle, $9).
  - `BFP-JAR-007` `vitamina-c-jarabe`: p50 'Vitamina C' (syrup); the other is the tablets on p26.
  - `BFP-KID-005` `multivitaminico-kids`: p54 'MULTIVITAMINICO'; the other is p43 (Monverd).
- **Typos fixed** (title as printed → used): ADELGANZANTE VERDE → Adelgazante Verde; FWNOGRECO → Fenogreco; ASHWAGANDA → Ashwagandha; GINKO → Ginkgo; accents added (Proteína, Células).

## Still open (flagged ⚑ in review.html, 33 products)

Brand, size, flavor and photo items read from small or unclear labels. Confirm against the real product when you can.

- **Brand not legible or uncertain**: `BFP-PES-001` adelgazante-natural-gold, `BFP-PES-002` adelgazante-blanco-escultor, `BFP-PES-003` adelgazante-verde, `BFP-PES-007` gel-chupapanza ('Artrin'?), `BFP-SUP-006` resveratrol-nad-nac ('Universy Natural'?), `BFP-SUP-030` silimarina-b3-alcachofa, `BFP-JAR-001` rinomon, `BFP-JAR-002` zarzaparrilla-ortiga-sangre-de-drago, `BFP-JAR-003` glucosamina-y-curcuma, `BFP-JAR-004` una-de-gato, `BFP-KID-001` opti-vitality-plus ('Madval Health'?), `BFP-KID-003` l-arginina-hierro-kids, `BFP-KID-004` gomitas-l-arginina, `BFP-FEM-002` uro-jarabe (assumed same as Uro Cápsulas), `BFP-MAS-001` prosta-macho, `BFP-MAS-003` maca-negra ('Natura Mix'?).
- **Size / servings from small labels**: `BFP-CRE-002` creatina-monohidratada (454 g, 90 servings), `BFP-FIB-002` fibra-chupa (400 vs 300 g), `BFP-PES-008` seven-lax (sachet, inferred), `BFP-SUP-012` citrato-de-magnesio-polvo (300 g), `BFP-SUP-014` citrato-de-potasio-polvo (200 g), `BFP-JAR-003` glucosamina-y-curcuma, `BFP-JAR-005` zarzaparrilla (500 ml?), `BFP-GOM-001` gomitas-acido-hialuronico-colageno (count unclear), `BFP-VOL-001` vibazina (cápsulas vs tabletas).
- **Flavors / variants**: `BFP-SUP-041` multivitaminico (vainilla, small label), `BFP-GOM-001` gomitas-acido-hialuronico-colageno (cereza inferred from image), `BFP-SUP-042` colagenos-hidrolizados (variant names read from tubs).
- **Contents / other**: `BFP-VOL-008` combo-gluteos and `BFP-VOL-010` combo-gluteos-con-obsequio (includes), `BFP-VOL-001` vibazina (benefits, category), `BFP-FEM-003` gomitas-uro (completed benefit).
- **Photos**: see below; flagged when quality is not "ok".

## Photos

All 108 have a cut-out. Background removal: rembg `isnet-general-use`, plus a colour-key and hole fill on plain page backgrounds; a few white/light products used a convex outline. Each was checked against its raw crop.

- **Poor**: `multivitaminico` (white tub on white page — background could not be separated; the webp is the opaque raw crop), `prosta-macho` and `adelgazante-blanco-escultor` (small, low-res source photos).
- **Check**: `gastriul` (faint shadow at base), `collagen-peptides` (approximated edges), `gomitas-l-arginina` (licensed Smurfs characters on jar), combos Adelgazante/Adelgazante y Drenaje (the small 'choose verde/blanco' bottles are not in the crop).
- All photos are catalog-resolution (most crops 300–700 px tall), so they are fine for cards but soft for large product pages; better supplier photos would help the main sellers.
