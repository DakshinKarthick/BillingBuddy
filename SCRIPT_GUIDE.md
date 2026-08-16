# BillingBuddy Build, Script, and Packaging Guide

This document explains what each project script does, how the React frontend and Spring
Boot backend become one executable JAR, how Tauri turns the same application into a
desktop installer, and what is required to produce a working Ubuntu `.deb` or AppImage.

The descriptions below are based on the current repository code. Sections marked
**current limitation** describe behavior that is not yet implemented or verified.

## 1. Current build status

| Distribution | Current status | Runtime requirements |
|---|---|---|
| React development server | Ready | Node.js, separate Spring Boot backend, PostgreSQL |
| Web JAR on Windows | Ready and packaging verified | Java 21 and PostgreSQL |
| Web JAR on Ubuntu | Ready; the JAR is platform-independent | Java 21 and PostgreSQL |
| Windows Tauri desktop app | Ready and previously built as MSI and NSIS installers | PostgreSQL on a server-mode PC; Java is bundled |
| Ubuntu Tauri `.deb`/AppImage | Build design exists, but is not yet self-contained or verified | Requires the Linux changes in section 8 |

If the requirement is simply “run BillingBuddy on Ubuntu without Tauri,” use the web
JAR described in sections 5 and 6. That is the shortest working path.

## 2. Architecture in one picture

BillingBuddy has one React frontend, one Spring Boot backend, and two ways to distribute
them.

### Web-JAR distribution

```text
Browser
  |
  | GET /, /assets/* and /api/v1/* on port 8080
  v
Spring Boot executable JAR
  |-- React HTML/CSS/JavaScript
  |-- REST controllers and business logic
  |-- Spring Security and JWT authentication
  `-- PostgreSQL JDBC driver
              |
              v
         PostgreSQL
```

The frontend and API have the same origin. The browser downloads the React files from
Spring Boot, and React calls relative URLs such as `/api/v1/products` back to the same
Spring Boot process.

### Tauri desktop distribution

```text
Tauri native window
  |
  |-- system WebView displays the bundled React frontend
  |-- JavaScript invokes three Rust configuration commands
  |
  v
Rust/Tauri core process
  |-- reads app-config.json
  |-- decides server mode or client mode
  |-- starts and later stops the Java backend in server mode
  `-- writes backend stdout/stderr to backend.log
              |
              | HTTP http://localhost:8080/api/v1/*
              v
       Spring Boot JAR child process
              |
              v
         PostgreSQL
```

Tauri uses the operating system's WebView instead of shipping a complete Chromium
browser. The Rust program supplies the native window and operating-system integration;
React still supplies the user interface.

## 3. Is `schema.sql` used at startup?

[`src/main/resources/schema.sql`](src/main/resources/schema.sql) is a legacy database
design reference, not the source of the current runtime schema.

The conclusion comes from the current configuration and entity model:

1. No Java class or build script executes `schema.sql` directly.
2. The application uses PostgreSQL and does not set `spring.sql.init.mode=always`.
   Spring Boot's basic SQL initializer therefore does not execute the file with this
   configuration.
3. [`application.properties`](src/main/resources/application.properties) sets
   `spring.jpa.hibernate.ddl-auto=update`, so Hibernate compares the JPA entities with
   the database and creates or adds missing tables/columns.
4. The SQL file contains older names such as `app_users`, `parties`, and
   `sales_headers`. Current entities map to `users`, `customers`, `invoices`,
   `invoice_items`, `products`, and `store_settings`.

Maven still copies `schema.sql` into `target/classes` and then into the JAR because it is
under `src/main/resources`. Packaging a resource is not the same as executing it.

Interview answer:

> `schema.sql` is retained as a legacy design reference. The running PostgreSQL schema
> is currently evolved from JPA entities by Hibernate's `ddl-auto=update`; Spring's
> script initializer is not enabled for this external database.

## 4. Development and browser launch scripts

### `Launch_Web_App.bat`

Purpose: start only the React/Vite development frontend.

What it does:

1. Uses `where npm.cmd` to fail clearly when Node.js/npm is unavailable.
2. Confirms that `frontend/package.json` exists beside the launcher.
3. Changes to `frontend` using the launcher's own path, not the caller's current folder.
4. Runs `npm run dev -- --open`.
5. Vite listens on `http://localhost:5173` and opens the default browser.

```bat
Launch_Web_App.bat
```

The backend is not started by this file. Start Spring Boot separately on port 8080.
During development, [`frontend/vite.config.js`](frontend/vite.config.js) proxies requests
beginning with `/api` from port 5173 to `http://localhost:8080`.

### `launch_chrome.bat`

Purpose: open an already-running BillingBuddy web server.

```bat
launch_chrome.bat
launch_chrome.bat http://192.168.1.10:8080
```

The optional first argument is the server URL. With no argument it opens
`http://localhost:8080`. The script searches for Chrome in PATH, both Program Files
locations, and the current user's local application folder. If Chrome is unavailable,
Windows opens the URL with the default browser.

This is useful for a cashier PC that only needs a browser and connects to a BillingBuddy
server elsewhere on the LAN.

## 5. How one JAR contains both frontend and backend

The important file is [`scripts/build-web-jar.ps1`](scripts/build-web-jar.ps1). It has
three build stages.

### Stage 1: Vite compiles React into static files

```text
frontend/src/**/*.jsx + CSS + dependencies
                   |
                   | npm run build
                   v
frontend/dist/index.html
frontend/dist/assets/index-<hash>.js
frontend/dist/assets/index-<hash>.css
```

Vite converts JSX into browser JavaScript, bundles dependencies, minifies the result,
and adds content hashes to asset filenames for browser caching. Node.js is needed at
build time only; it is not needed to run the finished JAR.

### Stage 2: The static build is copied into Spring Boot resources

The script removes the old `src/main/resources/static` directory, recreates it, and
copies everything from `frontend/dist` into it.

Spring Boot treats classpath locations such as `static/` as web content. During Maven's
resource phase these files move again:

```text
frontend/dist/*
    -> src/main/resources/static/*
    -> target/classes/static/*
    -> BOOT-INF/classes/static/* inside the executable JAR
```

[`FrontendController.java`](src/main/java/com/dakshin/billingbuddy/controller/FrontendController.java)
forwards the listed React routes to `/index.html`. React Router then selects the correct
page in the browser. API routes remain under `/api/v1/**` and are handled by REST
controllers instead of the frontend controller.

### Stage 3: Maven builds and repackages the executable JAR

The script runs:

```powershell
.\mvnw.cmd package -DskipTests
```

The normal Maven JAR is produced first. The `spring-boot-maven-plugin` from
[`pom.xml`](pom.xml) then repackages it into this structure:

```text
BillingBuddy-0.0.1-SNAPSHOT.jar
|-- META-INF/MANIFEST.MF
|-- org/springframework/boot/loader/...        Spring Boot launcher
`-- BOOT-INF/
    |-- classes/
    |   |-- com/dakshin/billingbuddy/...       compiled backend classes
    |   |-- application.properties
    |   `-- static/...                         compiled React frontend
    `-- lib/
        |-- Spring Boot libraries
        |-- Spring Security libraries
        |-- Hibernate/JPA libraries
        |-- PostgreSQL JDBC driver
        `-- other Maven dependencies
```

The generated manifest identifies:

```text
Main-Class: org.springframework.boot.loader.launch.JarLauncher
Start-Class: com.dakshin.billingbuddy.BillingBuddyApplication
```

Therefore `java -jar` first runs Spring Boot's `JarLauncher`. That launcher builds a
classpath from `BOOT-INF/classes` and every nested JAR in `BOOT-INF/lib`, then calls
`BillingBuddyApplication.main()`.

### Why the browser UI and API work from one process

When Spring Boot starts on port 8080:

- `GET /` is forwarded to the packaged `static/index.html`.
- `GET /assets/...` returns packaged Vite JavaScript and CSS.
- `GET` or `POST /api/v1/...` reaches Spring MVC REST controllers.
- In ordinary browser production mode, [`api.js`](frontend/src/services/api.js) leaves
  the API base empty, so `fetch('/api/v1/...')` uses the same host and port.

There is no separate Vite server in production and no second frontend process.

### Build the web JAR on Windows

Prerequisites are a Java 21 JDK and Node.js 20.19+ or 22.12+. Install the frontend
dependencies once, then run the builder from the repository root:

```powershell
Push-Location .\frontend
npm ci
Pop-Location

powershell -File .\scripts\build-web-jar.ps1
```

Output:

```text
target/BillingBuddy-0.0.1-SNAPSHOT.jar
```

### What the JAR includes and does not include

| Included | Not included |
|---|---|
| React production files | PostgreSQL server or database contents |
| Backend classes | A Java runtime/JRE |
| Embedded Tomcat server | Node.js or the Vite development server |
| PostgreSQL JDBC driver | Tauri/Rust desktop shell |
| All regular Maven runtime dependencies | Operating-system service configuration |

Interview answer:

> Vite first converts React into plain static HTML, JavaScript, and CSS. The build script
> copies those files into Spring Boot's classpath `static` directory. Maven compiles the
> Java backend, and the Spring Boot plugin repackages backend classes, frontend resources,
> and dependency JARs into one executable archive. Embedded Tomcat serves both `/` and
> `/api/v1`, so one `java -jar` process is enough.

## 6. Run the combined JAR on Ubuntu without Tauri

The executable JAR contains Java bytecode and browser files, not Windows machine code.
It can be built on Windows and copied to Ubuntu, or built directly on Ubuntu.

### Option A: copy an already-built JAR

Install Java 21 and confirm it is active:

```bash
sudo apt update
sudo apt install openjdk-21-jre-headless
java -version
```

Copy `target/BillingBuddy-0.0.1-SNAPSHOT.jar` to the Ubuntu machine, for example to
`/opt/billingbuddy/billingbuddy.jar`.

Create the PostgreSQL database separately. The JAR contains the JDBC client driver, not
the PostgreSQL database server.

Set the connection for the current terminal and start the application:

```bash
export SPRING_DATASOURCE_URL='jdbc:postgresql://localhost:5432/billingbuddy'
export SPRING_DATASOURCE_USERNAME='postgres'
export SPRING_DATASOURCE_PASSWORD='replace-with-the-real-password'
export SERVER_ADDRESS='0.0.0.0'
export SERVER_PORT='8080'

java -jar /opt/billingbuddy/billingbuddy.jar
```

Then open:

```text
http://localhost:8080
```

From another LAN computer, use the Ubuntu server's IP, for example:

```text
http://192.168.1.10:8080
```

`SERVER_ADDRESS=0.0.0.0` makes the backend listen on all network interfaces. The Ubuntu
firewall must allow the chosen port if other computers need access.

For a real deployment, keep database credentials in a protected environment file or
service configuration rather than in shell history.

### Option B: build the combined JAR directly on Ubuntu

Install a Java 21 JDK and Node.js 20.19+ or 22.12+, as required by the current Vite
version. Then run these commands from the repository root:

```bash
cd frontend
npm ci
npm run build
cd ..

rm -rf src/main/resources/static
mkdir -p src/main/resources/static
cp -a frontend/dist/. src/main/resources/static/

chmod +x mvnw
./mvnw package -DskipTests
```

The result is again:

```text
target/BillingBuddy-0.0.1-SNAPSHOT.jar
```

The PowerShell helper is not required on Ubuntu; the commands above are its Linux
equivalent.

## 7. How Tauri is used in this project

Tauri is not replacing React or Spring Boot. It is the native desktop shell and process
coordinator around them.

The repository uses Tauri 2: the Rust crate is currently `2.11.3`, the npm CLI dependency
is `^2.11.1`, and the Rust crate declares a minimum Rust version of `1.77.2`.

### What each Tauri file owns

| File | Responsibility |
|---|---|
| [`frontend/src-tauri/tauri.conf.json`](frontend/src-tauri/tauri.conf.json) | Window size, frontend build hooks, frontend output path, icons, installer targets, and bundled resources |
| [`frontend/src-tauri/Cargo.toml`](frontend/src-tauri/Cargo.toml) | Rust crate metadata and Tauri/Rust dependencies |
| [`frontend/src-tauri/src/lib.rs`](frontend/src-tauri/src/lib.rs) | App lifecycle, backend child process, server/client decision, logging, and shutdown |
| [`frontend/src-tauri/src/config.rs`](frontend/src-tauri/src/config.rs) | Persistent backend/DB configuration and three JavaScript-to-Rust commands |
| [`frontend/src-tauri/capabilities/default.json`](frontend/src-tauri/capabilities/default.json) | Grants the main window Tauri's default core permissions |
| [`frontend/src-tauri/build-runtime.ps1`](frontend/src-tauri/build-runtime.ps1) | Creates the Windows Java runtime bundled with the installer |

### What `tauri.conf.json` means here

The build section connects Tauri to Vite:

- `beforeDevCommand: "npm run dev"` starts Vite for `tauri dev`.
- `devUrl: "http://localhost:5173"` tells the development WebView where to load React.
- `beforeBuildCommand: "npm run build"` makes a production React build before Tauri
  compiles the release app.
- `frontendDist: "../dist"` tells Tauri which static frontend directory to bundle.

The resource section adds files that are not frontend assets:

```json
"resources": [
  "backend/billingbuddy.jar",
  "runtime/**/*"
]
```

That produces this conceptual installed application:

```text
BillingBuddy desktop installation
|-- native BillingBuddy executable       compiled Rust/Tauri shell
|-- bundled frontend                     Vite dist files
`-- resources/
    |-- backend/billingbuddy.jar          Spring Boot backend
    `-- runtime/                           trimmed Java runtime
        `-- bin/java.exe                  Windows build
```

### Important terminology: resource-backed child, not `externalBin`

The code calls the Java backend a sidecar because it is a companion child process.
Technically, this project does not configure Tauri's `bundle.externalBin` sidecar feature.
It lists the JAR and JRE under `bundle.resources` and starts Java directly with Rust's
`std::process::Command`.

That choice means BillingBuddy controls the exact Java command, environment variables,
log files, and shutdown behavior itself. It also means platform-specific Java paths must
be handled manually.

### Development-mode startup

Run:

```powershell
cd frontend
npm run tauri dev
```

Sequence:

1. Tauri runs `beforeDevCommand`, which starts Vite on port 5173.
2. The native window loads `http://localhost:5173`.
3. Rust detects a debug build with `cfg!(debug_assertions)` and does not start the JAR.
4. The developer starts Spring Boot separately on port 8080.
5. Vite proxies `/api` from port 5173 to port 8080.

This keeps frontend hot reload fast and avoids restarting Java every time React changes.

### Release-mode startup in server mode

Server mode is selected when `api_base_url` contains `localhost` or `127.0.0.1`.

Sequence:

1. Tauri resolves the installed resource directory.
2. Rust finds `backend/billingbuddy.jar`.
3. Rust prefers `runtime/bin/java.exe`; if it is absent, it tries `java` from PATH.
4. Rust reads `app-config.json`.
5. It starts this logical command:

   ```text
   <bundled-java> -jar <resource-dir>/backend/billingbuddy.jar
   ```

6. It passes database values as `SPRING_DATASOURCE_URL`,
   `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD`.
7. It forces `SERVER_PORT=8080` and `SERVER_ADDRESS=0.0.0.0`.
8. Backend stdout and stderr are appended to `backend.log` in the per-user app config
   directory.
9. React loads the configured API URL into `window.__API_BASE__` and calls the backend.
10. If login happens before Spring Boot finishes starting, the Login page waits 1.5
    seconds and polls `/api/v1/auth/health` every 2 seconds until it responds.
11. When the Tauri window exits, Rust kills the stored Java child process.

### Release-mode startup in client mode

If `api_base_url` points to a LAN server such as `http://192.168.1.10:8080`, Rust skips
the local Java process entirely.

The cashier PC then needs only the Tauri desktop app. It does not need a local PostgreSQL
server and does not use its bundled backend during that session. The single current
installer still contains the JAR and JRE because server and client mode share one package.

### How React chooses its API route

| Mode | API base behavior |
|---|---|
| Browser/Vite development | Relative `/api/v1`; Vite proxies it to port 8080 |
| Tauri development | Same Vite proxy behavior |
| Web JAR | Relative `/api/v1`; frontend and backend already share port 8080 |
| Tauri release | `main.jsx` calls Rust `get_app_config` and sets `window.__API_BASE__` |

Spring Security allows the Tauri WebView origins to call port 8080 through CORS.

### Tauri's JavaScript-to-Rust commands

The Setup page invokes three Rust functions:

- `get_app_config` reads configuration or returns defaults.
- `save_app_config` writes JSON and tells the user to restart the app.
- `test_db_connection` makes a three-second TCP connection to the database host/port.

The last command tests DNS, port reachability, and firewall access only. It does not log
in to PostgreSQL or validate the username/password.

The configuration includes the database password and is currently stored as ordinary
JSON in the current user's application-config directory. It is not encrypted by this
code; operating-system account/file permissions are the current protection boundary.

Typical locations are `%APPDATA%\com.dakshin.billingbuddy\app-config.json` on Windows
and `$XDG_CONFIG_HOME/com.dakshin.billingbuddy/app-config.json` (usually under
`~/.config`) on Linux. `backend.log` is created in the same directory.

On a first server-mode launch, open **Database setup**, enter the PostgreSQL connection,
save it, and restart the desktop app. A restart is required because Rust passes the saved
values to Java only when it creates the backend process.

### What makes this Tauri integration notable

1. The same React code supports browser, desktop server, and desktop thin-client modes.
2. One installer decides at runtime whether to start a local backend or use a LAN server.
3. A trimmed Java 21 runtime removes the end-user Java installation requirement on
   Windows.
4. Rust owns backend startup, environment configuration, logs, and process shutdown.
5. The UI handles Spring Boot's slower startup with a health-check polling state instead
   of immediately showing a network error.
6. Tauri uses the system WebView, so the installer does not need to bundle a full browser
   engine like an Electron application.
7. The web-JAR staged into Tauri also contains the browser frontend. It is therefore
   usable independently as a web server, although Tauri bundles its own copy of the
   frontend for the native WebView.
8. Windows WebView arguments enable kiosk printing, allowing silent printing to the
   Windows default printer in the packaged desktop build.

### Build the verified Windows installers

From the repository root:

```powershell
# Install the frontend/Tauri JavaScript dependencies on a fresh checkout.
Push-Location .\frontend
npm ci
Pop-Location

# Build React + Spring Boot and stage the JAR for Tauri.
.\scripts\build_hybrid_backend.bat

# Build the Windows Java runtime resource.
powershell -File .\frontend\src-tauri\build-runtime.ps1

# Compile the Rust app and create installers.
cd frontend
npm run tauri build
```

`build_hybrid_backend.bat` first creates a web-capable JAR. Later, Tauri's
`beforeBuildCommand` runs `npm run build` again for the separate frontend that the native
WebView loads. The two frontend copies serve different distribution paths.

Verified outputs in this workspace:

```text
frontend/src-tauri/target/release/bundle/msi/
  BillingBuddy_0.1.0_x64_en-US.msi

frontend/src-tauri/target/release/bundle/nsis/
  BillingBuddy_0.1.0_x64-setup.exe
```

The verified workspace artifacts are approximately 101 MiB for MSI and 96 MiB for NSIS;
most of that size is the Spring Boot JAR plus the bundled Java runtime.

## 8. Ubuntu `.deb` and AppImage packaging

### Current limitation: Linux desktop is not yet self-contained

The current verified runtime builder and launcher are Windows-specific:

- `build-runtime.ps1` searches for `jlink.exe` and produces a Windows JRE.
- `lib.rs` searches the bundled runtime for `runtime/bin/java.exe`.
- The former Ubuntu Docker builder did not build a Linux JRE and did not guarantee that
  the backend JAR had been staged before `tauri build`.
- Windows kiosk-printing WebView arguments do not provide the same printing behavior on
  WebKitGTK/Linux.

A Linux Tauri build may fall back to a system `java` command, but that would require Java
to be installed on the end-user Ubuntu PC. It is not equivalent to the self-contained
Windows installer.

The following workflow describes the exact work needed for a proper Linux package. The
platform-specific Rust change shown below is not currently applied to `lib.rs`.

### Step 1: build on Linux, not Windows

Tauri compiles a native Rust executable and packages Linux WebKitGTK dependencies. Build
the `.deb`/AppImage on Ubuntu, Debian, a suitable Linux container, or a Linux CI runner.

For AppImage compatibility, build on the oldest Linux base that you intend to support.
Building on a newer distribution can require a newer `glibc` than older target machines
provide. Ubuntu 22.04 or Debian 12 are suitable broad-compatibility baselines according
to Tauri; Ubuntu 24.04 is appropriate if 24.04 is the minimum target.

### Step 2: install Linux build dependencies

On Debian/Ubuntu:

```bash
sudo apt update
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  openjdk-21-jdk
```

Install Node.js 20.19+ or 22.12+, then install Rust:

```bash
curl --proto '=https' --tlsv1.2 https://sh.rustup.rs -sSf | sh
source "$HOME/.cargo/env"

node --version
npm --version
rustc --version
java -version
jlink --version
```

### Step 3: make the bundled Java path platform-aware

The Java filename in `frontend/src-tauri/src/lib.rs` must differ by platform:

```rust
let java_name = if cfg!(target_os = "windows") {
    "java.exe"
} else {
    "java"
};

let bundled_java = std::path::Path::new(clean_path)
    .join("runtime")
    .join("bin")
    .join(java_name);
```

The existing fallback `OsString::from("java")` can remain. With this change, Windows
uses the Windows runtime and Linux uses the Linux runtime created on the build host.

### Step 4: build and stage the backend JAR

The Windows `.bat` wrapper cannot run natively on Ubuntu, so execute its operations
directly:

```bash
cd frontend
npm ci
npm run build
cd ..

rm -rf src/main/resources/static
mkdir -p src/main/resources/static
cp -a frontend/dist/. src/main/resources/static/

chmod +x mvnw
./mvnw package -DskipTests

mkdir -p frontend/src-tauri/backend
cp target/BillingBuddy-0.0.1-SNAPSHOT.jar \
  frontend/src-tauri/backend/billingbuddy.jar
```

At this point the Tauri resource glob `backend/billingbuddy.jar` can resolve.

### Step 5: create a Linux Java runtime with `jlink`

Java runtimes are operating-system specific. Never copy the Windows `runtime` directory
into a `.deb`.

```bash
rm -rf frontend/src-tauri/runtime

jlink \
  --add-modules java.se,jdk.unsupported,jdk.crypto.ec,jdk.crypto.cryptoki,jdk.zipfs,jdk.localedata,jdk.charsets \
  --strip-debug \
  --no-man-pages \
  --no-header-files \
  --compress=zip-6 \
  --output frontend/src-tauri/runtime

frontend/src-tauri/runtime/bin/java -version
```

This creates `runtime/bin/java`, Linux shared libraries, and Java modules for the same
operating system that will run the packaged app.

### Step 6: create the `.deb` and AppImage

```bash
cd frontend
npm run tauri build -- --bundles deb,appimage
```

The Tauri CLI performs these operations:

1. Runs `beforeBuildCommand`, producing a fresh Vite `dist`.
2. Compiles the Rust/Tauri release executable for the current Linux architecture.
3. Bundles the Vite frontend.
4. Copies `backend/billingbuddy.jar` and the Linux `runtime` tree as resources.
5. Generates Linux desktop metadata and icons.
6. Creates the requested Debian and AppImage packages.

Expected output directories:

```text
frontend/src-tauri/target/release/bundle/deb/*.deb
frontend/src-tauri/target/release/bundle/appimage/*.AppImage
```

Build on an x86-64 host for an x86-64 package. ARM packages normally need an ARM build
host or an appropriate ARM CI runner.

### Step 7: inspect and test the packages

Inspect the Debian metadata and file list:

```bash
dpkg-deb --info frontend/src-tauri/target/release/bundle/deb/*.deb
dpkg-deb --contents frontend/src-tauri/target/release/bundle/deb/*.deb
```

Install the Debian package and let `apt` resolve declared dependencies:

```bash
sudo apt install ./frontend/src-tauri/target/release/bundle/deb/*.deb
```

Run the AppImage without installing it:

```bash
chmod +x frontend/src-tauri/target/release/bundle/appimage/*.AppImage
./frontend/src-tauri/target/release/bundle/appimage/*.AppImage
```

Test both application modes:

1. Server mode with `api_base_url=http://localhost:8080`, confirming that the bundled
   Linux Java process starts and `backend.log` is written.
2. Client mode with a LAN API URL, confirming that no local Java backend is started.
3. Login startup polling, database configuration persistence, invoice printing, and
   shutdown cleanup.

### What the `.deb` contains

| Included | Not included |
|---|---|
| Linux Rust/Tauri executable | PostgreSQL server/data |
| Vite production frontend | A Windows Java runtime |
| Spring Boot backend JAR | Database backup files |
| Linux `jlink` runtime, after step 5 | Guaranteed Windows kiosk-printing behavior |
| Desktop entry, icons, and package metadata | A remote BillingBuddy server |
| Declared GTK/WebKit runtime dependencies | Support for older glibc than the build baseline |

Interview answer:

> A `.deb` is not created by converting the Windows `.exe`. Tauri must compile its Rust
> shell on Linux against WebKitGTK. Before that build I stage the platform-independent
> Spring Boot JAR and create a Linux-specific Java runtime with `jlink`. Tauri bundles the
> React `dist`, Rust executable, JAR, and Linux JRE, then its Debian bundler adds desktop
> metadata, icons, and system dependency declarations.

## 9. PostgreSQL scripts

All database scripts accept `-Database`, `-DatabaseUser`, `-DatabaseHost`, and `-Port`.
Defaults point to `billingbuddy` on local PostgreSQL port 5432.

Passwords are deliberately absent from the scripts. PostgreSQL can prompt interactively
or read the current Windows user's `%APPDATA%\postgresql\pgpass.conf` file.

Example:

```text
localhost:5432:billingbuddy:postgres:your-password
```

### `scripts/postgres-tools.ps1`

This is a shared helper, not a script that users normally run directly. It searches for
`pg_dump.exe` or `psql.exe` in PATH and then in standard PostgreSQL Program Files
directories. Export, import, and backup scripts dot-source this helper.

### `scripts/export-database.ps1`

Purpose: create a plain SQL file containing schema and data.

```powershell
powershell -File .\scripts\export-database.ps1
powershell -File .\scripts\export-database.ps1 `
  -Database billingbuddy `
  -OutputFile D:\Backups\billingbuddy.sql
```

The `pg_dump` options add `DROP ... IF EXISTS` statements and omit machine-specific
owners/privileges, making the dump easier to restore on another PC.

Default output: `billingbuddy_dump.sql` in the repository root.

### `scripts/import-database.ps1`

Purpose: restore a plain SQL dump into an existing database.

```powershell
powershell -File .\scripts\import-database.ps1
powershell -File .\scripts\import-database.ps1 `
  -DumpFile D:\Backups\billingbuddy.sql
```

`ON_ERROR_STOP=on` makes `psql` return failure on the first SQL error instead of
continuing and reporting a misleading success. Because exported dumps contain clean/drop
statements, importing replaces matching database objects; back up important data first.

### `scripts/backup-billingbuddy.ps1`

Purpose: unattended timestamped backups with retention cleanup.

```powershell
powershell -File .\scripts\backup-billingbuddy.ps1
powershell -File .\scripts\backup-billingbuddy.ps1 `
  -BackupDirectory D:\BillingBuddyBackups `
  -KeepDays 14
```

Default behavior:

- Writes `C:\BillingBuddyBackups\billingbuddy_yyyy-MM-dd_HHmmss.sql`.
- Uses `--no-password` so a scheduled task cannot wait forever for keyboard input.
- Requires `pgpass.conf` or another PostgreSQL non-interactive authentication method.
- Deletes only matching backup files older than the configured retention period.
- Removes a partial output file when `pg_dump` fails.

### `scripts/register-backup-task.ps1`

Purpose: perform one-time Windows Task Scheduler registration.

```powershell
powershell -File .\scripts\register-backup-task.ps1
powershell -File .\scripts\register-backup-task.ps1 -At "22:30"
```

It registers the current PowerShell executable with `-NoProfile -NonInteractive`, points
it at `backup-billingbuddy.ps1`, uses a daily trigger, and enables
`StartWhenAvailable`. Scheduling and backup logic remain separate and independently
testable.

## 10. Legacy Access migration record

[`scripts/link_tax.sql`](scripts/link_tax.sql) is the retained record of the completed
VANIGAM Access-to-PostgreSQL tax migration. Temporary Python discovery/generation tools
were removed after the migration was applied and verified; they were never application
runtime code.

The SQL migration:

1. Normalizes legacy tax codes into GST slabs.
2. Upserts those slabs into `tax_master`.
3. Stages legacy product-code-to-tax mappings in a temporary table.
4. Extracts the numeric legacy code from `products.sku_code`.
5. Updates `products.tax_id` and `products.gst_rate` inside a transaction.

## 11. Interview questions and direct answers

### Why use both a web JAR and Tauri?

The web JAR supports any machine with Java and a browser, including Ubuntu servers and
thin browser clients. Tauri provides an installable desktop experience, native window,
local bootstrap configuration, bundled Java, silent Windows printing, and automatic
backend lifecycle management. Both reuse the same React and Spring code.

### Is the frontend really inside the JAR?

Yes. After Vite builds it, the static files are copied under
`src/main/resources/static`; Maven places them in `BOOT-INF/classes/static` inside the
Spring Boot executable JAR.

### Does the Tauri installer use the frontend inside the JAR?

Normally no. The Tauri WebView loads the separate Vite `frontendDist` bundled by Tauri.
The JAR's frontend remains useful for browser access and for running the same artifact
without Tauri.

### Does Tauri replace Spring Boot?

No. Rust starts Spring Boot as a child process and React continues to call its HTTP API.
Tauri owns native windowing, configuration bootstrap, resource paths, and process
lifecycle.

### Does the desktop installer include PostgreSQL?

No. Server mode still needs access to a PostgreSQL installation. Client mode points to
a remote BillingBuddy backend and needs no local database.

### Why bundle a trimmed Java runtime?

The Spring Boot JAR needs Java 21. `jlink` creates a smaller runtime containing the
required modules, so users do not need to install or configure Java separately. The
runtime must be generated separately for Windows and Linux.

### Why is the Ubuntu web JAR easier than the Ubuntu `.deb`?

The JAR is platform-independent Java bytecode and already works with a Linux Java 21
runtime. A `.deb` also contains a native Rust executable and WebKitGTK integration, so it
must be built and tested on Linux and must carry a Linux-specific JRE.

### What limitations should be stated honestly?

- The Linux Tauri package is not yet verified and needs the platform-aware Java path.
- Database bootstrap configuration, including the password, is stored as plain per-user
  JSON by the current Rust implementation.
- `test_db_connection` verifies only TCP reachability, not PostgreSQL credentials.
- Tauri server detection is currently based on whether the API URL text contains
  `localhost` or `127.0.0.1`.
- The backend uses a fixed port 8080 and a second app instance could conflict with it.
- `csp` is currently `null` in `tauri.conf.json`; production hardening should revisit
  the Content Security Policy.
- Windows kiosk-printing flags do not automatically provide identical Linux printing.

## 12. Official references

- [Spring Boot executable JAR packaging](https://docs.spring.io/spring-boot/maven-plugin/packaging.html)
- [Spring Boot nested JAR structure](https://docs.spring.io/spring-boot/specification/executable-jar/nested-jars.html)
- [Spring Boot database initialization](https://docs.spring.io/spring-boot/how-to/data-initialization.html)
- [Tauri architecture](https://v2.tauri.app/concept/architecture/)
- [Tauri with Vite](https://v2.tauri.app/start/frontend/vite/)
- [Tauri resource bundling](https://v2.tauri.app/develop/resources/)
- [Tauri JavaScript-to-Rust commands](https://v2.tauri.app/develop/calling-rust/)
- [Tauri Linux prerequisites](https://v2.tauri.app/start/prerequisites/)
- [Tauri Debian packaging](https://v2.tauri.app/distribute/debian/)
- [Tauri AppImage packaging and compatibility](https://v2.tauri.app/distribute/appimage/)
- [Tauri CLI bundle options](https://v2.tauri.app/reference/cli/)
- [Vite Node.js requirements](https://vite.dev/guide/)
