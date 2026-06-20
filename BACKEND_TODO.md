# BillingBuddy — Backend Implementation TODO

The frontend (`/frontend`) is fully built and runs today against an in-browser
mock data layer (`frontend/src/services/*.js`, backed by `localStorage`). It
seeds demo users, products, customers, and a store profile so you can use
every screen without a backend running.

This document is your step-by-step path to replacing that mock layer with a
real Spring Boot + PostgreSQL backend. Each step lists the API contract the
frontend already expects, so once you implement it you just swap the fetch
calls in (or rewrite) the matching `frontend/src/services/*.js` file.

Work through the steps in order — each one builds on the last.

---

## Step 0 — Baseline

- [ ] Confirm `./mvnw spring-boot:run` starts cleanly against your local Postgres (`billingbuddy` DB, see `application.properties`).
- [ ] Decide on schema management: `spring.jpa.hibernate.ddl-auto=none` means you must create tables yourself. For learning, switching to `update` is fine short-term, but add **Flyway** (`spring-boot-starter-flyway` / `flyway-core`) once the schema stabilizes — it's the realistic, production-shaped choice and worth practicing.

## Step 1 — Add dependencies

In `pom.xml`, add:
- `spring-boot-starter-security` — auth & method-level role checks
- `spring-boot-starter-validation` — `@Valid` on request DTOs
- `io.jsonwebtoken:jjwt-api` / `jjwt-impl` / `jjwt-jackson` (or `spring-security-oauth2-resource-server` if you'd rather use Spring's own JWT support) — stateless auth for an SPA
- (optional but recommended) `org.springdoc:springdoc-openapi-starter-webmvc-ui` — free Swagger UI to poke endpoints while building

## Step 2 — Entities

Extend/add JPA entities under `com.dakshin.billingbuddy.entities`:

- **Product** (extend the existing one) — add `hsnCode` (String), `gstRate` (Integer, one of 0/5/12/18/28), `currentStock` (Integer, the live decrementing count). Keep `openingStock` as the historical "stock when first added" value — `currentStock` is what billing actually decrements.
- **User** — `id, username (unique), password (hashed), fullName, role (enum: ADMIN, MANAGER, CASHIER), active (boolean)`
- **Customer** — `id, name, phone, address, gstNumber, isDefault (boolean)`. Seed one default "Walk-in Customer" row (Flyway migration or `data.sql`) — the frontend always offers it and refuses to let it be deleted.
- **Invoice** — `id, invoiceNumber (unique), date (Instant), customer (FK), paymentMode (enum: CASH, CARD, UPI, CREDIT), createdBy (FK to User), subTotal, discountTotal, taxableTotal, cgstTotal, sgstTotal, gstTotal, roundOff, grandTotal` (all money fields `BigDecimal`)
- **InvoiceItem** — `id, invoice (FK), product (FK), name, skuCode, mrp, rate, qty, discount, gstRate` (snapshot fields, so a later product edit doesn't rewrite history)
- **StoreSettings** — single row (`id=1`): `companyName, address, gstNumber, phone, invoicePrefix, nextInvoiceSeq, defaultGstRate`

## Step 3 — Auth (multi-user roles)

This is the foundation everything else depends on.

- [ ] `UserDetailsService` backed by the `User` repository.
- [ ] `BCryptPasswordEncoder` for password hashing (never store plaintext — the frontend mock does, only because it's a fake local DB).
- [ ] JWT utility: generate a token on login containing `sub` (username), `role`, and an expiry; validate on every request via a `OncePerRequestFilter`.
- [ ] `SecurityFilterChain` config:
  - `POST /api/v1/auth/login` — public
  - everything else — authenticated
  - `/api/v1/users/**` and `/api/v1/settings/**` — `ADMIN` only
  - `/api/v1/products/**` (write), `/api/v1/customers/**` (write), `/api/v1/reports/**` — `ADMIN` or `MANAGER`
  - billing/invoices — any authenticated role
- [ ] `POST /api/v1/auth/login` → `{ username, password }` in, `{ token, user: { id, username, fullName, role } }` out.
- [ ] `GET /api/v1/auth/me` → current user from the token, for session restore on page refresh.

Seed three demo users matching the frontend's login hint so nothing else has to change: `admin/admin123` (ADMIN), `manager/manager123` (MANAGER), `cashier/cashier123` (CASHIER).

## Step 4 — Global error handling

- [ ] `@RestControllerAdvice` mapping a few custom exceptions (`NotFoundException`, `BadRequestException`, `AuthException`) to a consistent JSON shape: `{ "timestamp", "status", "message" }`. Bind `MethodArgumentNotValidException` (from `@Valid`) the same way so the frontend can show field errors.

## Step 5 — Products module

- `GET /api/v1/products` — all products
- `GET /api/v1/products/search?q=` — match name/SKU/barcode (the frontend's billing screen autocomplete calls this on every keystroke — keep it fast, index `sku_code` and `barcode`)
- `GET /api/v1/products/low-stock` — `currentStock <= reorderLevel`
- `POST /api/v1/products`, `PUT /api/v1/products/{id}`, `DELETE /api/v1/products/{id}` — ADMIN/MANAGER only
- Validate SKU uniqueness server-side (don't trust the frontend check)

## Step 6 — Customers module

- `GET /api/v1/customers`, `POST`, `PUT /{id}`, `DELETE /{id}`
- Reject deleting the row where `isDefault = true` (mirror the frontend's `customerService.remove` guard)

## Step 7 — Settings module

- `GET /api/v1/settings`, `PUT /api/v1/settings` — ADMIN only
- This row drives the invoice header (company name/GSTIN/address) and the invoice numbering sequence

## Step 8 — Invoices module (the core feature)

This is where billing actually happens — get the GST math right and do it **server-side**, never trusting totals computed in the browser.

- [ ] Port the GST logic from `frontend/src/utils/gst.js` to a Java `GstCalculator` service:
  - Per line: `gross = rate * qty`, `discountAmt = min(discount, gross)`, `taxable = gross - discountAmt`, `gstAmount = taxable * gstRate / 100`, split evenly into `cgst`/`sgst`.
  - Invoice totals: sum each line, then round the grand total to the nearest rupee and record the difference as `roundOff` (matches the frontend exactly, so printed bills agree with what cashiers saw before saving).
- [ ] `POST /api/v1/invoices` — `@Transactional`. Steps inside the transaction:
  1. Recompute every line's totals from current product GST rate (don't trust client-sent GST%/rates beyond `productId`, `qty`, `discount`).
  2. Generate `invoiceNumber` from `StoreSettings` (`prefix-NNNNN`), increment `nextInvoiceSeq`.
  3. Decrement `Product.currentStock` for every line.
  4. Persist `Invoice` + `InvoiceItem`s.
  - Use `@Version` on `Product` (optimistic locking) so two cashiers selling the last unit of something don't both succeed.
- [ ] `GET /api/v1/invoices` — `ADMIN`/`MANAGER` see all; `CASHIER` sees only invoices where `createdBy = currentUser` (filter server-side, don't rely on the frontend hiding rows).
- [ ] `GET /api/v1/invoices/{id}` — full invoice + items, for the print view.
- [ ] `GET /api/v1/invoices/today-summary?userId=` — count + total for dashboard cards.
- [ ] `GET /api/v1/reports/gst-summary?from=&to=` — group invoice items by `gstRate` in the date range, return `{ invoiceCount, totalSales, totalTax, rateBreakup: [{ gstRate, taxableValue, cgst, sgst, totalTax }] }`. A JPQL aggregate query or a stream-grouping in the service layer both work fine at this scale.

## Step 9 — Users module (admin-only management)

- `GET /api/v1/users`, `POST`, `PUT /{id}`, `DELETE /{id}` — `ADMIN` only
- Block deactivating/deleting your own account server-side (the frontend already disables the button, but the API must enforce it too)

## Step 10 — Tests

- [ ] `@SpringBootTest` + `Testcontainers` (Postgres) or H2 for an integration test of: login → create invoice → assert stock decremented + totals correct → fetch invoice back.
- [ ] Unit test `GstCalculator` against a few hand-checked examples (the frontend's `verify.mjs` smoke test produced ₹1,550 rice + ₹45 sugar @ 5% GST → ₹1,675.00 grand total — use that as a known-good fixture).

## Step 11 — Wire the frontend to the real API

Once the endpoints above exist, swap the mock implementations:
- Each file in `frontend/src/services/` keeps its exported function names (`getAll`, `create`, `update`, etc.) — just replace the `localStorage`/`db.js` calls with `fetch('/api/v1/...')`.
- Store the JWT from login (localStorage is fine for a learning project; httpOnly cookie is the more correct production answer) and attach `Authorization: Bearer <token>` to every request.
- Update `frontend/vite.config.js`'s dev proxy to forward `/api` to `http://localhost:8080` instead of the current `/products` passthrough.
- Delete `frontend/src/services/db.js` once nothing imports it.

## Step 12 — Production packaging (optional, later)

- Configure the `frontend-maven-plugin` in `pom.xml` to run `npm install && npm run build` during `mvn package` and copy `frontend/dist` into `src/main/resources/static`, so the Spring Boot jar serves the whole app on one port.
- Add a catch-all controller (`@GetMapping(value = "/{path:[^\\.]*}")` returning `forward:/index.html`) so refreshing a client-side route like `/invoices/3` doesn't 404.

## Stretch goals (after the above works end-to-end)

- Pagination on `/products` and `/invoices` once data volume grows
- PDF export for invoices and the GST report
- Audit log of who edited a product/customer/settings record
- Refresh tokens / token revocation on logout
