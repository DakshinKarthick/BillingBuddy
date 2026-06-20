const DB_KEY = 'billingbuddy_db'

function seedDb() {
  return {
    users: [
      { id: 1, username: 'admin', password: 'admin123', fullName: 'Store Admin', role: 'ADMIN', active: true },
      { id: 2, username: 'manager', password: 'manager123', fullName: 'Store Manager', role: 'MANAGER', active: true },
      { id: 3, username: 'cashier', password: 'cashier123', fullName: 'Counter Cashier', role: 'CASHIER', active: true },
    ],
    products: [
      { id: 1, skuCode: 'RIC-25KG', barcode: '8901030801101', name: 'Sona Masoori Rice 25kg', localName: 'அரிசி 25கிலோ', brand: 'Local', unitMeasure: 'BAG', hsnCode: '1006', gstRate: 5, purchaseRate: 1450, sellingRate: 1550, mrp: 1600, reorderLevel: 5, currentStock: 22, isActive: true },
      { id: 2, skuCode: 'SUG-1KG', barcode: '8901030801102', name: 'Sugar 1kg', localName: 'சர்க்கரை 1கிலோ', brand: 'Local', unitMeasure: 'PKT', hsnCode: '1701', gstRate: 5, purchaseRate: 40, sellingRate: 45, mrp: 48, reorderLevel: 20, currentStock: 60, isActive: true },
      { id: 3, skuCode: 'OIL-1L', barcode: '8901030801103', name: 'Sunflower Oil 1L', localName: 'எண்ணெய் 1லி', brand: 'Gold Drop', unitMeasure: 'BTL', hsnCode: '1512', gstRate: 5, purchaseRate: 120, sellingRate: 135, mrp: 145, reorderLevel: 10, currentStock: 8, isActive: true },
      { id: 4, skuCode: 'SOA-100G', barcode: '8901030801104', name: 'Bath Soap 100g', localName: 'சோப்பு', brand: 'Lifebuoy', unitMeasure: 'PCS', hsnCode: '3401', gstRate: 18, purchaseRate: 28, sellingRate: 35, mrp: 38, reorderLevel: 30, currentStock: 4, isActive: true },
      { id: 5, skuCode: 'BIS-100G', barcode: '8901030801105', name: 'Glucose Biscuit 100g', localName: 'பிஸ்கட்', brand: 'Parle', unitMeasure: 'PKT', hsnCode: '1905', gstRate: 18, purchaseRate: 8, sellingRate: 10, mrp: 10, reorderLevel: 50, currentStock: 200, isActive: true },
      { id: 6, skuCode: 'TEA-250G', barcode: '8901030801106', name: 'Tea Powder 250g', localName: 'தேயிலை', brand: 'Red Label', unitMeasure: 'PKT', hsnCode: '0902', gstRate: 5, purchaseRate: 95, sellingRate: 110, mrp: 115, reorderLevel: 15, currentStock: 30, isActive: true },
    ],
    customers: [
      { id: 1, name: 'Walk-in Customer', phone: '', address: '', gstNumber: '', isDefault: true },
      { id: 2, name: 'Ramesh Stores', phone: '9876543210', address: 'Main Bazaar, Madurai', gstNumber: '33AAACR1234F1Z2' },
      { id: 3, name: 'Lakshmi Traders', phone: '9876512345', address: 'Anna Nagar, Chennai', gstNumber: '' },
    ],
    invoices: [],
    settings: {
      companyName: 'BillingBuddy General Store',
      address: '12, Market Street, Madurai, Tamil Nadu',
      gstNumber: '33ABCDE1234F1Z5',
      phone: '9000012345',
      invoicePrefix: 'INV',
      nextInvoiceSeq: 1,
      defaultGstRate: 18,
    },
  }
}

function readDb() {
  const raw = localStorage.getItem(DB_KEY)
  if (!raw) {
    const seeded = seedDb()
    localStorage.setItem(DB_KEY, JSON.stringify(seeded))
    return seeded
  }
  try {
    return JSON.parse(raw)
  } catch {
    const seeded = seedDb()
    localStorage.setItem(DB_KEY, JSON.stringify(seeded))
    return seeded
  }
}

function writeDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db))
}

function nextId(collection) {
  return collection.reduce((max, item) => Math.max(max, item.id), 0) + 1
}

export function resetDb() {
  const seeded = seedDb()
  writeDb(seeded)
  return seeded
}

export const db = { readDb, writeDb, nextId }
