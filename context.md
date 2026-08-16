# Project Context: BillingBuddy

Welcome to **BillingBuddy**, a full-stack billing and invoicing application. This file serves as a reference for AI agents and developers working on this codebase to ensure consistency in development, architectural patterns, and tool usage.

---

## ✨ Features

BillingBuddy is a GST-aware point-of-sale and billing system for small/medium
retail stores, inspired by traditional Tamil Nadu billing software (counter
sale screens with product search, MRP/rate/qty/discount entry, and instant
GST-split totals) but redesigned with a modern web UI.

- **Multi-user roles** — `ADMIN`, `MANAGER`, `CASHIER`. Each role sees a
  different nav/feature set (e.g. only ADMIN manages users & store settings;
  CASHIER can bill and view their own invoices but not edit master data).
- **Billing / New Bill (POS) screen** — live product search by name/SKU/barcode,
  editable **GST-inclusive** rate & quantity per line, a read-only **Wholesale**
  reference column beside Rate (biller edits Rate manually if applying it),
  GST reverse-split into CGST + SGST, round-off handling, keyboard shortcuts
  (`Ctrl+S` save, `Ctrl+N` clear), low-stock warnings inline in the cart.
- **Estimated bills vs tax invoices** — an **Estimated** checkbox (default ON)
  marks a bill as a non-tax "Estimated Bill": it gets its **own `EST-NNNNN`
  sequence** (kept separate from official `INV-NNNNN` tax invoices so deletions
  never leave gaps), prints an "ESTIMATED BILL" header, and is **deletable by
  ADMIN/MANAGER** (`DELETE /api/v1/invoices/{id}`; deleting leaves stock
  unchanged). Real tax invoices cannot be deleted.
- **GST-compliant tax invoices** — every bill is saved with a sequential
  number, full GST breakup, and a printable invoice view (`window.print()`
  with print-specific CSS).
- **Invoices list** — searchable by invoice # or customer, role-scoped
  (cashiers only see their own bills); ADMIN/MANAGER can delete estimated bills.
- **Product master** — CRUD with SKU/barcode/HSN code/GST rate/purchase rate/
  **selling rate (GST-inclusive)**/**wholesale rate (GST-inclusive)**/MRP/reorder
  level/current stock; low-stock rows are highlighted.
- **Customer master** — CRUD; a protected default "Walk-in Customer" record
  cannot be deleted.
- **GST / Sales reports** — date-range filter, GST-rate-wise breakup
  (taxable value, CGST, SGST, total tax), total sales & bill count.
- **Store settings** (ADMIN) — company name/address/GSTIN/phone, invoice
  number prefix & sequence, default GST rate for new products.
- **User management** (ADMIN) — create/edit/deactivate/delete staff accounts,
  assign roles; cannot deactivate or delete your own account.

### Current implementation status

The **frontend** (`/frontend`, Vite + React/JSX, plain CSS, `react-router-dom`)
is wired to the **real REST API** through `frontend/src/services/*.js`
(`apiFetch` → `/api/v1/...`, JWT stored in `localStorage`). Demo logins are seeded
by the backend on startup: `admin/admin123`, `manager/manager123`,
`cashier/cashier123`.

The **backend is substantially implemented** (older notes and `BACKEND_TODO.md`
predate this): JWT auth with role-based security, plus controllers/services for
products, customers, invoices (server-side GST math), reports, settings, and users
under `src/main/java/com/dakshin/billingbuddy/`. **Caveat:** the *live* PostgreSQL
database was populated by a data migration and is **broader than the JPA entities** —
see "Live Data Layer & Migrations" below before trusting the entity model.

### GST model — prices are GST-INCLUSIVE

Selling/wholesale/MRP are stored and entered **GST-inclusive** (the price already
contains the tax; MRP is inclusive by law). The line `rate` is the all-in price the
customer pays; taxable value and GST are **reverse-calculated out of it**, never added
on top:

```
taxable   = inclusive × 100 / (100 + gst%)      # e.g. 118 × 100/118 = 100
gstAmount = inclusive − taxable                 # e.g. 118 − 100      = 18
```

This logic is duplicated and **must stay in lockstep** between the backend
`GstCalculator.java` and the frontend `frontend/src/utils/gst.js` (the report
summary in `InvoiceService.getGstSummary` uses the same reverse formula). Upgrading
an existing pre-tax install is covered in **`MIGRATION.md`** (a one-time
`DataSeeder` migration multiplies old selling rates by `(1 + gst%)`, guarded by the
`store_settings.prices_migrated_to_inclusive` flag).

---

## 🛠️ Tech Stack & Requirements

### Backend (Spring Boot)
- **Java Version:** 21 (configured in `pom.xml` via `<java.version>21</java.version>`)
- **Framework:** Spring Boot `4.0.6` (using `spring-boot-starter-parent`)
- **Build Tool:** Maven (includes Maven Wrapper `./mvnw` and `mvnw.cmd`)
- **Key Dependencies:**
  - `spring-boot-starter-webmvc` (REST APIs & Web MVC)
  - `spring-boot-starter-data-jpa` (ORM / Database interactions)
  - `postgresql` (PostgreSQL JDBC Driver - runtime)
  - `lombok` (Boilerplate reduction - getter/setter/builder logging annotation processing)
  - `spring-boot-starter-data-jpa-test` & `spring-boot-starter-webmvc-test` (Testing utilities)

### Database
- **Database Engine:** PostgreSQL
- **Connection Configuration:** Set in [application.properties](file:///e:/Coding%20proj/java/BillingBuddy/src/main/resources/application.properties)

---

## 📂 Directory Structure

```text
BillingBuddy/
├── .mvn/                        # Maven wrapper configuration
├── src/                         # Backend Source Code (Java/Spring Boot) — substantially implemented (controllers/services/entities/security)
│   ├── main/
│   │   ├── java/
│   │   │   └── com/dakshin/billingbuddy/
│   │   │       ├── BillingBuddyApplication.java  # Main App Entrypoint
│   │   │       ├── controller/  # ProductController, login (REST controllers)
│   │   │       ├── entities/    # Product (JPA entity)
│   │   │       └── repository/  # ProductRepo
│   │   └── resources/
│   │       ├── static/          # Static assets (production frontend build gets copied here, see Step 12 of BACKEND_TODO.md)
│   │       ├── templates/       # HTML templates if rendering server-side
│   │       └── application.properties  # Spring Boot Configuration
│   └── test/
│       └── java/
│           └── com/dakshin/billingbuddy/
│               └── BillingBuddyApplicationTests.java
├── frontend/                     # Frontend SPA — Vite + React (JSX), fully built, see "Features" above
│   ├── src/
│   │   ├── components/          # Layout, Modal, ProtectedRoute
│   │   ├── context/              # AuthContext, ToastContext
│   │   ├── pages/                # Dashboard, Billing, Invoices, InvoiceView, Products, Customers, Users, Reports, Settings, Login
│   │   ├── services/             # Fetch-based REST API client (apiFetch → /api/v1/*, JWT in localStorage)
│   │   └── utils/                 # gst.js (GST math), format.js
│   ├── src-tauri/              # Tauri 2 desktop shell (Rust) — see "Desktop App (Tauri)"
│   ├── package.json
│   ├── vite.config.js
│   └── node_modules/
├── scripts/                     # VANIGAM MDB → Postgres migration tools (Python + SQL) — see "Live Data Layer"
├── BACKEND_TODO.md              # Step-by-step backend implementation plan + REST API contract
├── pom.xml                      # Maven Project Object Model (dependencies & plugins)
├── mvnw                         # Unix Maven Wrapper script
├── mvnw.cmd                     # Windows Maven Wrapper script
└── context.md                   # This Context reference file
```

---

## 🖥️ Frontend Architecture

The frontend already lives in `frontend/` (Vite + React/JSX), a dedicated subdirectory right next to `src/`. It runs on `npm run dev` (port 5173) independently of the Spring Boot backend (port 8080).

### Advantages of this structure:
1. **Separation of Concerns:** Keeps frontend dependencies (`package.json`, Node.js configurations, `node_modules`, framework files) completely isolated from backend Java files.
2. **Unified Version Control:** Both frontend and backend live in the same Git repository, making it easy to track API and UI changes in a single commit or branch.
3. **Independent Port Run & Proxying:** 
   - During development, run the Spring Boot backend on one port (e.g., `8080`) and the frontend on another (e.g., `5173` via Vite or `3000` via Next.js).
   - Use a dev-server proxy in the frontend framework configuration to route `/api/*` requests to the backend server.
4. **Simple Deployment Pipeline:** You can configure the `frontend-maven-plugin` in `pom.xml` to automatically build the frontend during Maven packaging and copy the production files into `src/main/resources/static` so that the backend JAR hosts the entire fullstack app.

### Running the Frontend
```powershell
cd frontend
npm install   # first time only
npm run dev   # starts Vite dev server on http://localhost:5173
```

---

## 🚀 Common Commands

### Backend Commands (from root folder)
* **Compile project:**
  ```powershell
  ./mvnw clean compile
  ```
* **Run application:**
  ```powershell
  ./mvnw spring-boot:run
  ```
* **Run tests:**
  ```powershell
  ./mvnw test
  ```
* **Package into a JAR file:**
  ```powershell
  ./mvnw clean package
  ```

---

## 📊 Live Data Layer & Migrations (VANIGAM)

The product/tax data was migrated from the shop's legacy Tamil POS, **VANIGAM**
(a password-protected MS Access `.mdb`; path + password are kept out of this file —
ask the owner). Anyone touching the DB must know:

- **The live PostgreSQL schema is broader than the JPA entities.** Actual tables in
  the `billingbuddy` DB: `account_ledger, audit_logs, company_profile, parties,
  product_categories, products, purchase_headers, purchase_lines, sales_headers,
  sales_lines, stock_ledger, tax_master, users`. **Treat the database as the source
  of truth.** Some entities (e.g. `Customer`, `Invoice`) do **not** correspond to the
  live tables (`parties`, `sales_headers`/`sales_lines`); reconciling the JPA layer
  with the imported schema is still outstanding.
- **`products`** holds **3226** rows. `sku_code` is `PRD-` + zero-padded-5 of the
  original VANIGAM product code (`1` → `PRD-00001`, `1001` → `PRD-01001`). To recover
  the legacy code: `regexp_replace(sku_code,'[^0-9]','','g')::int`.
- **`tax_master`** holds the shop's 5 real GST slabs (`hsn_sac_code` =
  `GST0/GST5/GST12/GST18/GST28`, rates 0/5/12/18/28%) **plus 15 pre-existing demo
  rows** (laptops/phones, HSN-keyed) that the shop's products don't use.
- **Tax linkage (done):** every product's `tax_id` + `gst_rate` was set from the
  VANIGAM `Tax_Code` (sales tax). Distribution — 0%: 1138, 5%: 1754, 12%: 37,
  18%: 293, 28%: 4.
- **Migration record:** `scripts/link_tax.sql` is the applied Access-to-PostgreSQL
  tax-link migration. The one-time Python discovery/generation helpers were removed
  after the migration was verified. Gotcha: imported rows have explicit ids, so
  **reset id sequences before inserting**:
  `setval(pg_get_serial_sequence('<table>','id'), max(id))`.

---

## 🌐 StockViewer Web Storefront Integration

**StockViewer** (separate repo, React + Vite + **Supabase**, at
`E:\Coding proj\web\StockViewer`) is a public read-only storefront. BillingBuddy is
the **product master**; since it runs locally and the web is public, **Supabase is the
bridge**:

- **"Publish to Web"** (ADMIN only) — `POST /api/v1/catalog/publish` →
  `CatalogPublishService` upserts active products into the Supabase `products` table
  the storefront reads (button on the Products page). Config: `supabase.*` in
  `application.properties`; the **secret/service_role** key is read from env var
  `SUPABASE_SERVICE_KEY` (never the publishable key, never committed).
- Column map: `sku_code`(numeric part)→`product_code`, `name`→`product_name`,
  `local_name`→`tamil_name`, `mrp`→`mrp`, `selling_rate`→`selling_price`,
  `current_stock`→`stock`.
- ⚠️ **Known bug:** the publish parses `sku_code` as a plain integer, which fails for
  the `PRD-…` format — it needs the same digit-extraction as the tax migration before
  it will actually publish anything.

---

## 💻 Desktop App (Tauri)

BillingBuddy is being packaged as a **Tauri 2** desktop app (Windows). The Tauri
project lives in **`frontend/src-tauri/`** (bundle identifier
`com.dakshin.billingbuddy`).

- **Phase 1 (done):** Tauri wraps the Vite frontend. `cd frontend && npm run tauri dev`
  opens a native window; the Vite `/api` proxy routes to Spring Boot on `:8080`, so the
  Java backend + Postgres run separately (dev).
- **Phase 2 — sidecar (implemented; final packaging is a local step):** in a
  **bundled/release** build, `src-tauri/src/lib.rs` spawns the Spring Boot **fat JAR** on
  startup (passing the saved DB config as `SPRING_DATASOURCE_*` env vars) and kills it on
  exit. Wiring already in place:
  - JAR: `mvnw package -DskipTests` → copy `target/BillingBuddy-*.jar` to
    `frontend/src-tauri/backend/billingbuddy.jar` (bundled via `bundle.resources`;
    git-ignored). Note: use `package` (not `clean package`) if the IDE's build daemon
    locks `target/`.
  - **Both `backend/` and `runtime/` are `bundle.resources` globs** in `tauri.conf.json`.
    They're git-ignored, so a fresh checkout has neither — and a missing `runtime/` makes
    `tauri build` fail at the build script with *"glob pattern runtime/**/* path not found"*.
    Generate both before building.
  - **CORS** enabled in `SecurityConfig` for the `tauri.localhost` origin; the frontend
    uses a configurable API base (`window.__API_BASE__`, set in `main.jsx` from
    `get_app_config` in prod) so the bundled webview reaches `:8080`.
  - Dev (`cfg!(debug_assertions)`) does NOT spawn the sidecar — run the backend yourself.
  - **⚠️ Known bug (fixed):** Tauri's `resource_dir()` on Windows returns paths with the
    `\\?\` extended-length path prefix. Java's `-jar` argument loader does **not**
    understand this prefix and silently fails (the java process spawns but exits
    immediately without binding port 8080). The fix in `lib.rs` strips this prefix before
    constructing the JAR and java.exe paths. Backend stdout/stderr are now redirected to
    `%APPDATA%\com.dakshin.billingbuddy\backend.log` for diagnostics.
  - **Startup UX:** Spring Boot takes ~8 seconds to initialize. The Login page now polls
    `GET /api/v1/auth/health` and shows a spinner while the backend starts up, then
    auto-submits credentials once ready.
  - **Embedded JRE (done):** a trimmed Java 21 runtime (~60 MB) is `jlink`ed into
    `src-tauri/runtime/` so end-user PCs need **no Java** (the launcher prefers
    `runtime/bin/java.exe`, else falls back to `java` on PATH). Regenerate with
    **`frontend/src-tauri/build-runtime.ps1`** (module set `java.se` + `jdk.unsupported,
    jdk.crypto.ec, jdk.crypto.cryptoki, jdk.zipfs, jdk.localedata, jdk.charsets`).
    ⚠️ Gotcha: `jlink` is **not** on PATH via the Oracle "javapath" (which only exposes
    `java`/`javac`) — use the full JDK bin (`C:\Program Files\Java\jdk-21\bin\jlink.exe`)
    or the script, which auto-detects the JDK.
  - **`npm run tauri build` (verified):** produces both installers in
    `target/release/bundle/` — `BillingBuddy_0.1.0_x64_en-US.msi` (~101 MB) and
    `BillingBuddy_0.1.0_x64-setup.exe` (~96 MB). The size includes the bundled JRE + JAR.
    Needs the **WiX Toolset v3** (MSI) installed. Postgres still installs separately.
- **No Docker** — desktop apps ship as native installers (`.msi`/`.exe`).

### Printing
The desktop window enables WebView2 **kiosk printing** (`--kiosk-printing` in
`additionalBrowserArgs`), so `window.print()` prints **silently to the Windows default
printer** (no dialog). After a bill is saved the app navigates to the invoice and
auto-prints when the **`auto_print`** store setting is on, then returns to billing. To
change the printer, set the Windows default. Thermal/ESC-POS receipt printing would still
need a native path.

### Store settings (`store_settings`, in-DB, ADMIN)
Beyond company/GST fields, three were added: **`invoice_footer`** (printed at the bottom of
every bill), **`default_reorder_level`**, and **`auto_print`** (above). Edited on the
Settings page. The estimated-bills feature adds **`estimate_prefix`** + **`next_estimate_seq`**
(the separate `EST-` counter) and **`prices_migrated_to_inclusive`** (one-time price-migration
guard). Separate from the **infra** config (DB connection) which lives in the Tauri-owned
`app-config.json` — see "Live Data Layer".

---

## 🤖 Guidelines for AI Agents
- **Java Features:** Utilize modern Java 21 features where applicable (e.g., Record classes, Pattern matching, Text blocks, Sequenced collections, Virtual Threads).
- **Lombok Usage:** Leverage Lombok annotations (`@Data`, `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`, `@Slf4j`) to keep model classes clean. Make sure any IDE plugin/annotation processing is enabled.
- **API Design:** Build RESTful APIs under `/api/v1/` paths so they do not conflict with static resource routing. Always use proper HTTP status codes.
- **Error Handling:** Implement a global exception handler (`@ControllerAdvice` or `@RestControllerAdvice`) to return clean JSON error responses.
- **Database Mapping:** Ensure JPA entity mappings follow proper relationships and naming conventions (e.g., snake_case in Database columns, camelCase in Java variables).
