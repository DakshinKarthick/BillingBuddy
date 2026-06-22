"""Read the VANIGAM MDB and emit an idempotent SQL migration that:
  1. upserts the shop's real GST slabs (from vTax) into Postgres tax_master,
  2. links every products row to its slab via products.tax_id (+ sets gst_rate),
     joining on the numeric code embedded in sku_code (PRD-00001 -> 1).

Prints diagnostics (tax-code distribution, unmatched) so we can sanity-check
BEFORE running the SQL. Writes scripts/link_tax.sql.
"""
import pyodbc

MDB = r"C:\Users\leden\Downloads\vanigam-20260319T053846Z-1-001\vanigam\NEWVANIGAM\VANIGAM - Copy.mdb"
OUT = r"E:\Coding proj\java\BillingBuddy\scripts\link_tax.sql"
DRIVER = "{Microsoft Access Driver (*.mdb, *.accdb)}"

conn = pyodbc.connect(f"DRIVER={DRIVER};DBQ={MDB};PWD=0;", autocommit=True)
cur = conn.cursor()

# --- vTax: tax code -> (rate, name) ---------------------------------------
slabs = {}          # normalized Tcode -> (rate, name)
rates_seen = {}     # rate -> name (for tax_master rows)
for r in cur.execute("SELECT TNo, TName, TPercent FROM vTax").fetchall():
    code = (r.TNo or "").strip().upper()
    rate = float(r.TPercent or 0)
    name = (r.TName or "").strip()
    if code:
        slabs[code] = (rate, name)
        rates_seen.setdefault(rate, name)


def slab_code(rate):
    return f"GST{int(round(rate))}"


# --- Product_Information: product_code -> tax_code -------------------------
rows = cur.execute("SELECT PRODUCT_CODE, Tax_Code FROM Product_Information").fetchall()

mapped = []          # (product_code:int, rate, slab_code)
non_numeric = 0
tax_dist = {}        # normalized tax code -> count
unmatched_codes = {} # tax code with no vTax slab -> count

for r in rows:
    raw_code = (r.PRODUCT_CODE or "").strip()
    if not raw_code.isdigit():
        non_numeric += 1
        continue
    tcode = (r.Tax_Code or "").strip().upper()
    tax_dist[tcode] = tax_dist.get(tcode, 0) + 1
    if tcode not in slabs:
        unmatched_codes[tcode] = unmatched_codes.get(tcode, 0) + 1
        continue
    rate, _ = slabs[tcode]
    mapped.append((int(raw_code), rate, slab_code(rate)))

# --- diagnostics ----------------------------------------------------------
print(f"vTax slabs: {sorted((c, slabs[c][0]) for c in slabs)}")
print(f"Product_Information rows: {len(rows)}")
print(f"  non-numeric PRODUCT_CODE (skipped): {non_numeric}")
print(f"  mappable to a slab: {len(mapped)}")
print(f"Tax_Code distribution: {dict(sorted(tax_dist.items()))}")
if unmatched_codes:
    print(f"  !! tax codes with NO vTax slab (left unlinked): {unmatched_codes}")
else:
    print("  all product tax codes resolve to a vTax slab.")


# --- emit SQL -------------------------------------------------------------
def sql_str(s):
    return "'" + s.replace("'", "''") + "'"


lines = []
lines.append("-- Auto-generated from VANIGAM 'VANIGAM - Copy.mdb' (vTax + Product_Information).")
lines.append("-- Links products.tax_id -> tax_master using the shop's real GST slabs.")
lines.append("BEGIN;")
lines.append("")
lines.append("-- 0) Demo rows were imported with explicit ids, so the id sequence is behind.")
lines.append("--    Advance it past the current max so new inserts don't collide on the PK.")
lines.append(
    "SELECT setval(pg_get_serial_sequence('tax_master','id'), "
    "COALESCE((SELECT max(id) FROM tax_master), 1));"
)
lines.append("")
lines.append("-- 1) Real GST slabs from vTax (idempotent on hsn_sac_code).")
vals = []
for rate, name in sorted(rates_seen.items()):
    half = round(rate / 2, 2)
    vals.append(
        f"  ({sql_str(slab_code(rate))}, {sql_str(name)}, {half}, {half}, {rate}, 0, DATE '2017-07-01', true)"
    )
lines.append(
    "INSERT INTO tax_master (hsn_sac_code, description, cgst_rate, sgst_rate, igst_rate, cess_rate, effective_date, is_active) VALUES"
)
lines.append(",\n".join(vals))
lines.append(
    "ON CONFLICT (hsn_sac_code) DO UPDATE SET description=EXCLUDED.description, "
    "cgst_rate=EXCLUDED.cgst_rate, sgst_rate=EXCLUDED.sgst_rate, igst_rate=EXCLUDED.igst_rate, "
    "cess_rate=EXCLUDED.cess_rate, is_active=true;"
)
lines.append("")
lines.append("-- 2) Staging: product_code -> gst_rate + slab_code (from the MDB).")
lines.append(
    "CREATE TEMP TABLE vanigam_tax_map (product_code int PRIMARY KEY, gst_rate numeric(5,2), slab_code varchar(10)) ON COMMIT DROP;"
)
CHUNK = 500
for i in range(0, len(mapped), CHUNK):
    chunk = mapped[i:i + CHUNK]
    tuples = ",".join(f"({c},{rate},{sql_str(sc)})" for c, rate, sc in chunk)
    lines.append(f"INSERT INTO vanigam_tax_map (product_code, gst_rate, slab_code) VALUES {tuples};")
lines.append("")
lines.append("-- 3) Link every matching product (numeric part of sku_code = product_code).")
lines.append(
    "UPDATE products p SET tax_id = tm.id, gst_rate = m.gst_rate\n"
    "FROM vanigam_tax_map m JOIN tax_master tm ON tm.hsn_sac_code = m.slab_code\n"
    "WHERE regexp_replace(p.sku_code, '[^0-9]', '', 'g') <> ''\n"
    "  AND (regexp_replace(p.sku_code, '[^0-9]', '', 'g'))::int = m.product_code;"
)
lines.append("")
lines.append("-- 4) Report.")
lines.append(r"\echo '--- products linked vs total ---'")
lines.append("SELECT count(tax_id) AS linked, count(*) AS total FROM products;")
lines.append(r"\echo '--- breakdown by slab ---'")
lines.append(
    "SELECT tm.hsn_sac_code, tm.description, tm.igst_rate AS gst_pct, count(p.id) AS products "
    "FROM tax_master tm LEFT JOIN products p ON p.tax_id = tm.id "
    "WHERE tm.hsn_sac_code LIKE 'GST%' GROUP BY 1,2,3 ORDER BY 3;"
)
lines.append(r"\echo '--- products still unlinked ---'")
lines.append("SELECT count(*) AS still_null FROM products WHERE tax_id IS NULL;")
lines.append("")
lines.append("COMMIT;")

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")
print(f"\nWrote {OUT}  ({len(mapped)} product links, {len(rates_seen)} slabs)")
