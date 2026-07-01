# BillingBuddy — Setup & Deployment Guide

How to get BillingBuddy running on a fresh Windows machine, from the database up.

---

## What you're actually installing

BillingBuddy is **three pieces** that work together:

```
┌───────────────────────────────────────────────┐
│  Desktop App (the window you click)            │  ← what the cashier uses
│      │ talks to ▼ (http://localhost:8080)      │
│  Backend  (Java / Spring Boot)                 │  ← the brain: bills, GST, login
│      │ stores data in ▼                        │
│  PostgreSQL database  (named "billingbuddy")   │  ← where products/bills live
│      └─────────────────────────────────────────┘
```

So a new PC needs: **PostgreSQL**, a **Java runtime** (to run the backend), and the **app**.

---

## 🚀 Production Deployment (Quick Setup via Installer)

If you have built the `.msi` or `.exe` installer (which bundles its own Java runtime), installation is simple.

### Mode A: Standalone / Server PC (Runs Database + App)
Use this for a single shop PC, or on the main "Server" PC in a multi-counter setup.

1. **Install PostgreSQL 17:**
   - Download and run the installer from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/).
   - Remember the password you set for the `postgres` user.
2. **Create the Database:**
   - Open **pgAdmin** (installed with PostgreSQL) or the **SQL Shell (psql)**.
   - Run the SQL command:
     ```sql
     CREATE DATABASE billingbuddy;
     ```
3. **Run the Installer:**
   - Run the `BillingBuddy_*.msi` (or `.exe`) installer.
   - Launch **BillingBuddy** from the Start Menu.
4. **Configure the Database (First Launch Only):**
   - Click **⚙ Database setup** on the login screen.
   - Ensure the fields are set (Default: host `localhost`, port `5432`, database `billingbuddy`, user `postgres`).
   - Enter your `postgres` database password.
   - Click **Test Connection**, then click **Save**.
   - The app will automatically launch its backend sidecar, seed the demo data, and show the login screen.

---

### Mode B: Cashier / Client PC (LAN Thin-Client)
Use this for additional billing counters that connect to the main Server PC.

> [!NOTE]
> Cashier/Client PCs do **not** need Java or PostgreSQL installed! They only run the desktop app.

1. **Run the Installer:**
   - Run the `BillingBuddy_*.msi` (or `.exe`) installer on the cashier PC.
2. **Configure the Connection:**
   - Open **⚙ Database setup** on the login screen.
   - Set the **Backend API URL** to your Server PC's LAN IP (e.g., `http://192.168.1.10:8080`).
   - Leave the Database host/user/password fields alone.
   - Click **Save**. The app will detect it is in Client Mode and will connect directly to the Server's backend without running one locally.

---

## 🛠️ Developer Guide: Packaging the Installer (EXE / MSI)

Follow these steps on a development machine to build the production `.msi` or `.exe` installer.

### Prerequisites for Building
- **Java 21 JDK** — a *full* JDK (it provides `jlink`); a JRE alone cannot build the runtime.
- **Node.js 20.19+ or 22.12+** and **npm** — required by Vite 8 (verified on Node 24 LTS). Older Node (e.g. 20.17) fails the frontend build.
- **Rust** and **Cargo** installed (with Tauri dependencies).
- **WiX Toolset (v3)** installed (needed by Tauri to bundle MSI installers on Windows).

### Step 1: Package the Java Backend
Build the self-contained Spring Boot "fat JAR":
```powershell
# Run from the repository root
./mvnw clean package -DskipTests
```

### Step 2: Copy the JAR to Tauri Resources
Copy the compiled JAR to the Tauri resource directory where the bundler expects it:
```powershell
# Create the directory if it doesn't exist
New-Item -ItemType Directory -Force -Path frontend/src-tauri/backend
# Copy the JAR
Copy-Item target/BillingBuddy-*.jar frontend/src-tauri/backend/billingbuddy.jar -Force
```

### Step 3: Bundle a Trimmed Java Runtime (JRE)
So the end-user needs **no Java installed**, `jlink` a lightweight JRE into
`frontend/src-tauri/runtime/` (Tauri bundles it via `bundle.resources`). This folder is
**git-ignored**, so you must regenerate it on each build machine — and if it's missing,
`tauri build` fails at the build script with *"glob pattern runtime/\*\*/\* path not found"*.

> ⚠️ `jlink` is **not** on PATH via the Oracle "javapath" (which only exposes `java`/`javac`).
> Use the full JDK path (e.g. `C:\Program Files\Java\jdk-21\bin\jlink.exe`) or the helper
> script below, which auto-detects the JDK.

**Easiest — use the helper script** ([`build-runtime.ps1`](frontend/src-tauri/build-runtime.ps1)):
```powershell
cd frontend/src-tauri
./build-runtime.ps1     # finds the JDK, rebuilds runtime/, prints size + java -version
cd ../..
```

**Or run jlink directly:**
```powershell
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue frontend/src-tauri/runtime
& "C:\Program Files\Java\jdk-21\bin\jlink.exe" --add-modules java.se,jdk.unsupported,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.localedata,jdk.charsets --strip-debug --no-man-pages --no-header-files --compress=zip-6 --output frontend/src-tauri/runtime
```
(~60 MB. `java.se` aggregates all Java SE modules — robust for a Spring Boot classpath app;
the `jdk.*` extras cover `sun.misc.Unsafe`, TLS elliptic curves, zip FS, locales & charsets.)

### Step 4: Build the Installer
Run the Tauri build process to build the frontend assets, compile the Rust runner, and package them:
```powershell
cd frontend
npm install
npm run tauri build
```
Once complete, **two installers** are generated (each ~100 MB — they bundle the JRE + JAR):
- `frontend/src-tauri/target/release/bundle/msi/BillingBuddy_0.1.0_x64_en-US.msi`
- `frontend/src-tauri/target/release/bundle/nsis/BillingBuddy_0.1.0_x64-setup.exe`

---

## 💻 Developer Guide: Manual Setup (No Installer)

If you are running the app in development or setting it up manually from source.

### Prerequisites
| Software | Why | Where |
|---|---|---|
| **PostgreSQL 17** | the database | [postgresql.org/download/windows](https://www.postgresql.org/download/windows/) |
| **Java 21 (JDK or JRE)** | runs the backend `.jar` | [adoptium.net](https://adoptium.net) (Temurin 21) |

During PostgreSQL setup, **remember the password** you set for the `postgres` user.

### Part A — Set up the database
1. Open **pgAdmin** or the **SQL Shell (psql)**.
2. Create the database:
   ```sql
   CREATE DATABASE billingbuddy;
   ```
   BillingBuddy creates its own tables automatically on first run.

### Part B — Run the backend
The backend ships as a self-contained file: **`BillingBuddy-0.0.1-SNAPSHOT.jar`** (built with `mvnw package`).
1. Copy the `.jar` to the PC (e.g. `C:\BillingBuddy\billingbuddy.jar`).
2. Open **PowerShell** in that folder and run:
   ```powershell
   java -jar billingbuddy.jar
   ```
3. Wait for `Started BillingBuddyApplication`. The backend is now running at **http://localhost:8080**.

### Part C — Open the desktop app (Development)
```powershell
cd frontend
npm install        # first time only
npm run tauri dev  # opens the BillingBuddy window
```

### Part D — Configure the database connection
Pick ONE:
- **Option 1 (App UI):** On the login screen, click **⚙ Database setup**, enter host/port/database/user/password, click **Test connection**, and then **Save**. This writes to `%APPDATA%\com.dakshin.billingbuddy\app-config.json` (used by the packaged app to launch its backend).
- **Option 2 (Environment variables):** In PowerShell:
  ```powershell
  $env:SPRING_DATASOURCE_URL      = "jdbc:postgresql://localhost:5432/billingbuddy"
  $env:SPRING_DATASOURCE_USERNAME = "postgres"
  $env:SPRING_DATASOURCE_PASSWORD = "your_postgres_password"
  java -jar billingbuddy.jar
  ```
- **Option 3 (Edit properties):** Edit `src/main/resources/application.properties` directly.

---

## Part E — First login & initial settings

1. **Log in** with a demo account:
   - `admin / admin123` (full access)
   - `manager / manager123`
   - `cashier / cashier123`
   - **Change these passwords** in *Users* before real use.
2. Go to **Settings** (admin) and set:
   - Company name, address, **GSTIN**, phone — these print on every bill.
   - **Invoice prefix** (e.g. `INV`) and **default GST rate**.
   - **Invoice footer** (terms / thank-you text).
   - **Auto-print** — tick to print each saved bill automatically.
3. Add your products in **Products** (or import them).

> **Pricing is GST-inclusive.** Enter **Selling / Wholesale / MRP** as the final price the
> customer pays (tax already included) — the app reverse-calculates CGST/SGST for the invoice.
> Each product also has a **Wholesale Rate**, shown as a reference column on the billing screen.
>
> **Estimated Bill** is ticked **by default** on the billing screen: such bills use a separate
> `EST-` number, print an "ESTIMATED BILL" header, and can be deleted by ADMIN/MANAGER (from the
> Dashboard or Invoices list). Untick it to issue a formal `INV-` tax invoice (not deletable).
>
> **Upgrading an existing (pre-tax) install?** Back up the DB first and follow **[MIGRATION.md](MIGRATION.md)**
> — selling rates are converted to GST-inclusive once, automatically, on first launch.

---

## Part F — Printing

The desktop app prints **silently to the Windows default printer** (no dialog each time).

1. **Windows Settings → Bluetooth & devices → Printers & scanners** → pick your bill printer → **Set as default**.
2. In BillingBuddy **Settings**, enable **Auto-print**.
3. Now: save a bill → it prints to that printer automatically.

To print to a different printer, change the Windows default.

---

## Part G — (Optional) Publish products to the web storefront

If you use the StockViewer web catalog, BillingBuddy can push products to it.

1. Get your **Supabase secret key** (Dashboard → Project Settings → API keys → `service_role` / `sb_secret_…`).
2. Set it before launching the backend:
   ```powershell
   $env:SUPABASE_SERVICE_KEY = "sb_secret_xxxxxxxx"
   java -jar billingbuddy.jar
   ```
3. In the app: **Products → ⤴ Publish to Web** (admin only).

---

## Part H — Multiple cashier PCs (one shared server)

For a store with several billing PCs, **don't** put a database on each one. Use **one server PC** + **thin-client** cashier PCs, all on the same router:

```
   Cashier PC 1 ─┐
   Cashier PC 2 ─┼──(LAN)──► SERVER PC : PostgreSQL + backend (:8080)
   Cashier PC 3 ─┘            ← the single source of truth
```

Every cashier talks to the same backend + database, so bills stay consistent. Cashier PCs run **no Java and no Postgres** — ideal for old machines.

### On the SERVER PC (your strongest machine)
1. Do Standalone setup above (Postgres + backend run here).
2. Find its LAN address: run `ipconfig`, note the **IPv4 Address** (e.g. `192.168.1.10`). On your router, **reserve/fix that IP** so it never changes.
3. Open the firewall for the backend:
   ```powershell
   New-NetFirewallRule -DisplayName "BillingBuddy 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow
   ```
4. Keep the backend running (ideally auto-start it — see note).

### On each CASHIER PC
1. Install the app only (no Postgres, no separate Java).
2. Open **⚙ Database setup** → set **Backend API URL** = `http://192.168.1.10:8080` (your server's IP). Leave the DB fields alone — this PC won't run a database.
3. Save, launch, log in.

### Verify the link
On a cashier PC, browse to `http://192.168.1.10:8080/api/v1/products`.
**401 Unauthorized = reachable** (good; 401 just means "log in"). Timeout / "can't reach" → check the IP, the firewall rule, and that both PCs are on the same router.

> **Auto-start + backups:** register the backend as a Windows service (e.g. NSSM) or a Task Scheduler "at logon" task so billing survives a reboot. And **back up the server's database** (Appendix) — it now holds every PC's bills.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Backend prints `Port 8080 ... in use` | Another copy is running. Close it, or find it: `netstat -ano \| findstr :8080`. |
| `Connection refused` / login fails | The backend isn't running, or the DB details are wrong (Part D). Start the backend first. |
| Backend won't start, `password authentication failed` | Wrong Postgres password — fix `SPRING_DATASOURCE_PASSWORD` or saved DB settings. |
| `'java' is not recognized` | Java 21 isn't installed or not on PATH (Prerequisites). *Not applicable if using the bundled JRE installer.* |
| App window opens but everything errors | Backend not up yet — wait for `Started BillingBuddyApplication`, then retry. |
| Bills don't print | Set a **default printer** in Windows (Part F). |

---

## Appendix — Good to know

- **Demo logins:** admin/admin123, manager/manager123, cashier/cashier123 (change them).
- **Ports:** backend `8080`, database `5432`, (dev only) frontend `5173`.
- **Infrastructure Config File:** DB connections are stored in `%APPDATA%\com.dakshin.billingbuddy\app-config.json` which persists across reinstallations and updates.
- **Backups:** back up the PostgreSQL `billingbuddy` database regularly (`pg_dump -U postgres billingbuddy > backup.sql`). All your data lives there.
- **Data location:** everything (products, bills, settings) is in PostgreSQL, not in the app folder — so reinstalling the app doesn't lose data.
