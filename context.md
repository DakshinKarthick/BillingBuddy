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
  editable quantity & discount per line, automatic GST split into CGST + SGST,
  round-off handling, keyboard shortcuts (`Ctrl+S` save, `Ctrl+N` clear),
  low-stock warnings inline in the cart.
- **GST-compliant tax invoices** — every bill is saved with a sequential
  invoice number (`PREFIX-NNNNN`), full GST breakup, and a printable invoice
  view (`window.print()` with print-specific CSS).
- **Invoices list** — searchable by invoice # or customer, role-scoped
  (cashiers only see their own bills).
- **Product master** — CRUD with SKU/barcode/HSN code/GST rate/MRP/selling
  rate/reorder level/current stock; low-stock rows are highlighted.
- **Customer master** — CRUD; a protected default "Walk-in Customer" record
  cannot be deleted.
- **GST / Sales reports** — date-range filter, GST-rate-wise breakup
  (taxable value, CGST, SGST, total tax), total sales & bill count.
- **Store settings** (ADMIN) — company name/address/GSTIN/phone, invoice
  number prefix & sequence, default GST rate for new products.
- **User management** (ADMIN) — create/edit/deactivate/delete staff accounts,
  assign roles; cannot deactivate or delete your own account.

### Current implementation status

The **frontend is fully built** (`/frontend`, Vite + React/JSX, plain CSS,
`react-router-dom`) and runs standalone today against an in-browser mock data
layer (`frontend/src/services/*.js`, backed by `localStorage`, seeded with
demo users/products/customers on first load — see `frontend/src/services/db.js`).
Demo logins: `admin/admin123`, `manager/manager123`, `cashier/cashier123`.

The **backend is still a skeleton** (only a `Product` entity + a `/products`
GET endpoint exist, no auth, no GST/invoice/user persistence). Building it out
is tracked step-by-step in [BACKEND_TODO.md](BACKEND_TODO.md) — that document
also defines the exact REST API contract the frontend's service layer expects,
so wiring the real backend in later is a drop-in swap rather than a rewrite.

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
├── src/                         # Backend Source Code (Java/Spring Boot) — see BACKEND_TODO.md, mostly skeleton today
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
│   │   ├── services/             # Mock data layer today (localStorage); becomes the fetch-based API client per BACKEND_TODO.md
│   │   └── utils/                 # gst.js (GST math), format.js
│   ├── package.json
│   ├── vite.config.js
│   └── node_modules/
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

## 🤖 Guidelines for AI Agents
- **Java Features:** Utilize modern Java 21 features where applicable (e.g., Record classes, Pattern matching, Text blocks, Sequenced collections, Virtual Threads).
- **Lombok Usage:** Leverage Lombok annotations (`@Data`, `@Getter`, `@Setter`, `@NoArgsConstructor`, `@AllArgsConstructor`, `@Builder`, `@Slf4j`) to keep model classes clean. Make sure any IDE plugin/annotation processing is enabled.
- **API Design:** Build RESTful APIs under `/api/v1/` paths so they do not conflict with static resource routing. Always use proper HTTP status codes.
- **Error Handling:** Implement a global exception handler (`@ControllerAdvice` or `@RestControllerAdvice`) to return clean JSON error responses.
- **Database Mapping:** Ensure JPA entity mappings follow proper relationships and naming conventions (e.g., snake_case in Database columns, camelCase in Java variables).
