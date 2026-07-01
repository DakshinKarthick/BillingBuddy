# Migration Guide — GST-Inclusive Pricing, Wholesale Rate & Estimated Bills

This release changes how prices and GST work, adds a wholesale price, and adds deletable
"Estimated Bills". Follow this guide to upgrade an **existing** install (one that already has
data in PostgreSQL). Fresh installs need none of this — they work out of the box.

> ⚠️ **Back up your database first.** Use `scripts/export-database.ps1` (or `pg_dump`) before
> upgrading. The price conversion below runs **once** and is not auto-reversible.

---

## 1. What changed

| Area | Before | After |
|------|--------|-------|
| **GST** | Exclusive — `rate` was pre-tax, GST added on top (`100` → pay `118`) | **Inclusive** — `rate` already contains GST; taxable + GST are reverse-calculated out of it |
| **Selling/MRP/Wholesale** | `selling_rate` pre-tax | All selling prices are **GST-inclusive** (MRP already is, by law) |
| **Wholesale price** | — | New `wholesale_rate` column, shown as a **reference** column on the billing screen |
| **Estimated bills** | — | Default-on checkbox; own `EST-` numbering; prints "ESTIMATED BILL"; deletable by ADMIN/MANAGER |

**The GST math (the important bit).** To pull GST *out* of a GST-inclusive price you must
**reverse** it — you cannot multiply the inclusive price by the GST %:

```
taxable   = inclusive × 100 / (100 + gst%)     e.g. 118 × 100 / 118 = 100
gstAmount = inclusive − taxable                 e.g. 118 − 100      = 18
```

---

## 2. New database columns

`spring.jpa.hibernate.ddl-auto=update` (the default in `application.properties`) **adds these
columns automatically** on first boot — you normally do **not** need to run DDL by hand.

If you run with `ddl-auto=validate`/`none`, or want explicit control, apply them manually:

```sql
ALTER TABLE products       ADD COLUMN IF NOT EXISTS wholesale_rate               numeric(38,2);
ALTER TABLE invoices       ADD COLUMN IF NOT EXISTS estimated                    boolean;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS estimate_prefix              varchar(255);
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS next_estimate_seq            integer;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS prices_migrated_to_inclusive boolean;
```

---

## 3. Data migration — pick ONE path

The price conversion is guarded by the `store_settings.prices_migrated_to_inclusive` flag, so it
can never run twice. **Choose one** of the two paths below.

### Path A — Automatic (recommended)

Just deploy the new JAR and start it. On first boot, `DataSeeder`:

1. lets Hibernate add the new columns,
2. converts every `selling_rate` to GST-inclusive: `selling_rate × (1 + gst_rate/100)`,
3. seeds `wholesale_rate = selling_rate` where empty,
4. backfills `estimate_prefix='EST'`, `next_estimate_seq=1`,
5. sets `prices_migrated_to_inclusive = TRUE` so it never reconverts.

**Do not run the UPDATE SQL below if you use this path.** Old invoices keep `estimated = NULL`,
which is treated as *not* estimated (a real tax invoice) — so they cannot be deleted.

### Path B — Manual SQL

If you prefer to migrate by hand, run this **after** the columns exist and **before** starting the
new JAR. Ending with `prices_migrated_to_inclusive = TRUE` makes the app skip its own conversion,
preventing any double-conversion.

```sql
BEGIN;

-- 1) Convert pre-tax selling rates to GST-inclusive (customer-paid price stays the same)
UPDATE products
SET    selling_rate = ROUND(selling_rate * (100 + COALESCE(gst_rate, 0)) / 100, 2)
WHERE  selling_rate IS NOT NULL;

-- 2) Seed wholesale = selling (inclusive) where not set; adjust per-product later in the UI
UPDATE products
SET    wholesale_rate = selling_rate
WHERE  wholesale_rate IS NULL;

-- 3) Mark existing bills as real tax invoices (not estimated, so not deletable)
UPDATE invoices SET estimated = FALSE WHERE estimated IS NULL;

-- 4) Initialise the separate estimate numbering
UPDATE store_settings SET estimate_prefix   = 'EST' WHERE estimate_prefix   IS NULL;
UPDATE store_settings SET next_estimate_seq = 1     WHERE next_estimate_seq IS NULL;

-- 5) Tell the app the price conversion is already done (prevents a second conversion on boot)
UPDATE store_settings SET prices_migrated_to_inclusive = TRUE;

COMMIT;
```

**Verify:**

```sql
SELECT sku_code, gst_rate, selling_rate, wholesale_rate, mrp FROM products ORDER BY sku_code;
SELECT prices_migrated_to_inclusive, estimate_prefix, next_estimate_seq FROM store_settings;
```

---

## 4. ⚠️ Caveat — historical invoices re-render under the new model

Invoice **header totals** (`grand_total`, `taxable_total`, `gst_total`, …) are stored in the DB
and are **not** changed by this upgrade — a reprinted old bill shows the same grand total.

However, the **per-line Amount** column and the **rate-wise GST summary table** on the printed
invoice are *recomputed* from each line's stored `rate`, which the app now interprets as
GST-inclusive. For bills created **before** the upgrade (whose lines were stored under the old
exclusive model) those two sections may differ from the originally printed copy. If you need exact
historical reprints, keep a PDF/paper archive of pre-upgrade bills. New bills are fully consistent.

---

## 5. Rebuild & redeploy

```powershell
# Backend JAR
.\mvnw.cmd clean package -DskipTests
Copy-Item .\target\BillingBuddy-0.0.1-SNAPSHOT.jar .\frontend\src-tauri\backend\billingbuddy.jar -Force

# Frontend (requires Node.js 20.19+ / 22.12+ — this repo is verified on Node 24 LTS)
cd frontend
npm run build          # web/dev build
npm run tauri build    # desktop bundle (or: npm run tauri dev)
```

After deploying, set each product's **Wholesale Rate** in Products → Edit (it defaults to the
selling price until you change it).
