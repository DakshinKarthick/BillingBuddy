-- Legacy database-design reference; current PostgreSQL startup does not execute it.
-- JPA entities with spring.jpa.hibernate.ddl-auto=update manage the active schema,
-- which is broader than the tables represented here.

-- 1. CORE BUSINESS IDENTITY (Replaces COMPANY_INFORMATION)
CREATE TABLE company_profile (
                                 id BIGSERIAL PRIMARY KEY,
                                 legal_name VARCHAR(255) NOT NULL,
                                 trade_name VARCHAR(255),
                                 gstin VARCHAR(15) UNIQUE,
                                 pan VARCHAR(10),
                                 address TEXT,
                                 state VARCHAR(100),
                                 state_code VARCHAR(2),
                                 pincode VARCHAR(10),
                                 phone VARCHAR(20),
                                 email VARCHAR(100),
                                 invoice_prefix VARCHAR(10),
                                 financial_year VARCHAR(9),
                                 bank_details TEXT,
                                 upi_qr_info TEXT,
                                 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. TAX ENGINE (Replaces TAX_INFORMATION & flat Tax cols)
CREATE TABLE tax_master (
                            id BIGSERIAL PRIMARY KEY,
                            hsn_sac_code VARCHAR(20) UNIQUE NOT NULL,
                            description TEXT,
                            cgst_rate NUMERIC(5,2) DEFAULT 0.00,
                            sgst_rate NUMERIC(5,2) DEFAULT 0.00,
                            igst_rate NUMERIC(5,2) DEFAULT 0.00,
                            cess_rate NUMERIC(5,2) DEFAULT 0.00,
                            effective_date DATE,
                            is_active BOOLEAN DEFAULT TRUE
);

-- 2. PARTY MANAGEMENT (Combines CUSTOMER_INFORMATION & SUPPLIER_INFORMATION)
CREATE TABLE parties (
                         id BIGSERIAL PRIMARY KEY,
                         party_type VARCHAR(20) NOT NULL, -- 'CUSTOMER' or 'SUPPLIER'
                         party_code VARCHAR(50) UNIQUE,
                         name VARCHAR(255) NOT NULL,
                         mobile VARCHAR(20),
                         address TEXT,
                         state VARCHAR(100),
                         state_code VARCHAR(2), -- Crucial for IGST vs CGST/SGST routing
                         pincode VARCHAR(10),
                         gstin VARCHAR(15),
                         credit_days INT DEFAULT 0,
                         credit_limit NUMERIC(15,2) DEFAULT 0.00,
                         opening_balance NUMERIC(15,2) DEFAULT 0.00,
                         default_payment_mode VARCHAR(50),
                         is_active BOOLEAN DEFAULT TRUE,
                         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. PRODUCT CATALOG (Replaces Product_Information, PRODUCT_CATEGORY, PRODUCT_UNIT)
CREATE TABLE product_categories (
                                    id BIGSERIAL PRIMARY KEY,
                                    category_name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE products (
                          id BIGSERIAL PRIMARY KEY,
                          sku_code VARCHAR(50) UNIQUE NOT NULL,
                          barcode VARCHAR(100) UNIQUE,
                          name VARCHAR(255) NOT NULL,
                          local_name VARCHAR(255), -- Support for Tamil_Name from legacy backup
                          brand VARCHAR(100),
                          category_id BIGINT REFERENCES product_categories(id),
                          unit_measure VARCHAR(20), -- PCS, KG, LTR
                          tax_id BIGINT REFERENCES tax_master(id), -- Maps to HSN/GST rates
                          purchase_rate NUMERIC(15,2) DEFAULT 0.00,
                          selling_rate NUMERIC(15,2) DEFAULT 0.00,
                          mrp NUMERIC(15,2) DEFAULT 0.00,
                          reorder_level INT DEFAULT 0,
                          opening_stock INT DEFAULT 0,
                          is_active BOOLEAN DEFAULT TRUE,
                          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. SALES CYCLE (Replaces Sales_Information and Sales_Details)
CREATE TABLE sales_headers (
                               id BIGSERIAL PRIMARY KEY,
                               invoice_no VARCHAR(50) UNIQUE NOT NULL,
                               invoice_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                               party_id BIGINT REFERENCES parties(id),
                               place_of_supply VARCHAR(2), -- State code for GST logic
                               gross_amount NUMERIC(15,2) DEFAULT 0.00,
                               discount_amount NUMERIC(15,2) DEFAULT 0.00,
                               total_tax_amount NUMERIC(15,2) DEFAULT 0.00,
                               round_off NUMERIC(5,2) DEFAULT 0.00,
                               net_amount NUMERIC(15,2) DEFAULT 0.00,
                               payment_mode VARCHAR(50), -- CASH, CARD, UPI, CREDIT
                               payment_status VARCHAR(20), -- PAID, PARTIAL, DUE
                               created_by VARCHAR(50) -- Links to User
);

CREATE TABLE sales_lines (
                             id BIGSERIAL PRIMARY KEY,
                             sales_header_id BIGINT REFERENCES sales_headers(id) ON DELETE CASCADE,
                             product_id BIGINT REFERENCES products(id),
                             quantity INT NOT NULL,
                             rate NUMERIC(15,2) NOT NULL,
                             discount_amount NUMERIC(15,2) DEFAULT 0.00,
                             taxable_value NUMERIC(15,2) NOT NULL,
                             cgst_amount NUMERIC(15,2) DEFAULT 0.00,
                             sgst_amount NUMERIC(15,2) DEFAULT 0.00,
                             igst_amount NUMERIC(15,2) DEFAULT 0.00,
                             line_total NUMERIC(15,2) NOT NULL
);

-- 4. PURCHASE CYCLE (Replaces Purchase_Information and Purchase_Details)
CREATE TABLE purchase_headers (
                                  id BIGSERIAL PRIMARY KEY,
                                  bill_no VARCHAR(50) NOT NULL, -- Supplier's Bill No
                                  bill_date DATE NOT NULL,
                                  party_id BIGINT REFERENCES parties(id), -- Must be a SUPPLIER
                                  gross_amount NUMERIC(15,2) DEFAULT 0.00,
                                  discount_amount NUMERIC(15,2) DEFAULT 0.00,
                                  total_tax_amount NUMERIC(15,2) DEFAULT 0.00,
                                  landed_cost_extras NUMERIC(15,2) DEFAULT 0.00, -- Freight, loading, etc.
                                  net_amount NUMERIC(15,2) DEFAULT 0.00,
                                  payment_status VARCHAR(20)
);

CREATE TABLE purchase_lines (
                                id BIGSERIAL PRIMARY KEY,
                                purchase_header_id BIGINT REFERENCES purchase_headers(id) ON DELETE CASCADE,
                                product_id BIGINT REFERENCES products(id),
                                quantity INT NOT NULL,
                                purchase_rate NUMERIC(15,2) NOT NULL,
                                taxable_value NUMERIC(15,2) NOT NULL,
                                cgst_amount NUMERIC(15,2) DEFAULT 0.00,
                                sgst_amount NUMERIC(15,2) DEFAULT 0.00,
                                igst_amount NUMERIC(15,2) DEFAULT 0.00,
                                line_total NUMERIC(15,2) NOT NULL
);

-- 7. INVENTORY CONTROL (Replaces Stock_Update & Stock_Convertion)
CREATE TABLE stock_ledger (
                              id BIGSERIAL PRIMARY KEY,
                              product_id BIGINT REFERENCES products(id),
                              transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                              transaction_type VARCHAR(20), -- 'INWARD' (Purchase), 'OUTWARD' (Sales), 'ADJUSTMENT'
                              quantity_change INT NOT NULL, -- Positive for IN, Negative for OUT
                              closing_stock INT NOT NULL,
                              reference_type VARCHAR(50), -- 'SALES_INVOICE', 'PURCHASE_BILL'
                              reference_id BIGINT
);

-- 8. ACCOUNTS & DUES (Replaces LEDGER_INFORMATION, OUTSTANDING_PAYMENTS/RECEIPTS, vJournal)
CREATE TABLE account_ledger (
                                id BIGSERIAL PRIMARY KEY,
                                party_id BIGINT REFERENCES parties(id),
                                transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                voucher_type VARCHAR(50), -- 'RECEIPT', 'PAYMENT', 'SALES_DUE', 'PURCHASE_DUE'
                                reference_no VARCHAR(50),
                                debit_amount NUMERIC(15,2) DEFAULT 0.00,
                                credit_amount NUMERIC(15,2) DEFAULT 0.00,
                                narration TEXT
);

-- 10. SECURITY & ROLES (Replaces USER_INFORMATION)
CREATE TABLE app_users (
                           id BIGSERIAL PRIMARY KEY,
                           username VARCHAR(50) UNIQUE NOT NULL,
                           password_hash VARCHAR(255) NOT NULL,
                           role VARCHAR(50) NOT NULL, -- 'ADMIN', 'CASHIER', 'MANAGER'
                           is_active BOOLEAN DEFAULT TRUE
);

-- Product GST fields added during the legacy data migration.
ALTER TABLE products ADD COLUMN IF NOT EXISTS hsn_code VARCHAR(20);
ALTER TABLE products ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2) DEFAULT 0.00;

CREATE TABLE audit_logs (
                            id BIGSERIAL PRIMARY KEY,
                            user_id BIGINT REFERENCES app_users(id),
                            action_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                            action_type VARCHAR(50), -- 'PRICE_OVERRIDE', 'BILL_CANCEL'
                            entity_affected VARCHAR(50),
                            entity_id BIGINT,
                            old_value TEXT,
                            new_value TEXT
);
