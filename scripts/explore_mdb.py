"""Introspect the VANIGAM Access DB: find the tax + product tables and dump
their schema/sample rows so we can map taxmaster -> products.tax_id.

Writes findings to scripts/mdb_schema.txt (UTF-8) to avoid console encoding issues
with Tamil text.
"""
import sys
import pyodbc

MDB = r"C:\Users\leden\Downloads\vanigam-20260319T053846Z-1-001\vanigam\NEWVANIGAM\VANIGAM - Copy.mdb"
OUT = r"E:\Coding proj\java\BillingBuddy\scripts\mdb_schema.txt"
KEYWORDS = ("tax", "vat", "gst", "prod", "item", "stock", "master", "mast")

DRIVER = "{Microsoft Access Driver (*.mdb, *.accdb)}"
ATTEMPTS = []
for pwd in ("0", "5000", ""):
    ATTEMPTS.append(f"DRIVER={DRIVER};DBQ={MDB};PWD={pwd};")
    ATTEMPTS.append(f"DRIVER={DRIVER};DBQ={MDB};Uid=Admin;Pwd={pwd};")


def connect():
    last = None
    for cs in ATTEMPTS:
        try:
            c = pyodbc.connect(cs, autocommit=True)
            shown = cs.split("PWD=")[-1].split("Pwd=")[-1].rstrip(";")
            return c, f"PWD='{shown}'"
        except Exception as e:  # noqa: BLE001
            last = e
    raise SystemExit(f"Could not open MDB. Last error: {last}")


def main():
    conn, how = connect()
    out = []
    out.append(f"Connected with {how}\n")
    cur = conn.cursor()
    tables = sorted(
        r.table_name for r in cur.tables(tableType="TABLE")
        if not r.table_name.startswith("MSys")
    )
    out.append(f"=== {len(tables)} user tables ===")
    out.append(", ".join(tables))
    out.append("")

    interesting = [t for t in tables if any(k in t.lower() for k in KEYWORDS)]
    out.append(f"=== {len(interesting)} tables matching {KEYWORDS} ===\n")

    for t in interesting:
        out.append(f"----- TABLE: {t} -----")
        cols = list(cur.columns(table=t))
        for c in cols:
            out.append(f"  {c.column_name:<28} {c.type_name}({c.column_size})")
        try:
            n = cur.execute(f"SELECT COUNT(*) FROM [{t}]").fetchval()
            out.append(f"  rows: {n}")
        except Exception as e:  # noqa: BLE001
            out.append(f"  rows: <count failed: {e}>")
        try:
            colnames = [c.column_name for c in cols]
            rows = cur.execute(f"SELECT TOP 5 * FROM [{t}]").fetchall()
            out.append("  sample:")
            for r in rows:
                vals = {k: r[i] for i, k in enumerate(colnames)}
                out.append("    " + repr(vals))
        except Exception as e:  # noqa: BLE001
            out.append(f"  sample: <failed: {e}>")
        out.append("")

    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(out))
    print(f"Wrote {OUT}")
    print(out[0])
    print(f"{len(tables)} tables, {len(interesting)} interesting")


if __name__ == "__main__":
    sys.exit(main())
