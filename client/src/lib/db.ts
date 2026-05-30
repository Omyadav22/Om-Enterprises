/**
 * Firestore Service Layer — replaces the entire Express/Prisma API
 * All CRUD for: Products, Sales, Purchases, Customers, Transactions
 */
import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs, getDoc,
  query, orderBy, where, writeBatch, serverTimestamp,
  increment, setDoc
} from 'firebase/firestore';
import { db } from './firebase';
import { calculateAIEngineInsights } from './aiEngine';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface Product {
  id: string;
  name: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  stockQuantity: number;
  supplierName: string;
  createdAt: any;
  updatedAt: any;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  sellingPrice: number;
  costPrice: number;
}

export interface Sale {
  id: string;
  totalAmount: number;
  amountPaid: number;
  totalProfit: number;
  paymentMethod: string;
  customerId?: string;
  customerName?: string;
  createdAt: any;
  items: SaleItem[];
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  costPrice: number;
}

export interface Purchase {
  id: string;
  totalAmount: number;
  supplier: string;
  createdAt: any;
  items: PurchaseItem[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  createdAt: any;
  updatedAt: any;
  balance?: number;
}

export interface Transaction {
  id: string;
  customerId: string;
  customerName?: string;
  amount: number;
  type: 'DEBIT' | 'CREDIT';
  description: string;
  saleId?: string;
  saleItems?: SaleItem[];
  createdAt: any;
}

export interface AppSettings {
  storeName: string;
  storePhone: string;
  storeAddress: string;
  qrImagePath: string;
}

export interface Staff {
  id: string;
  name: string;
  phone: string;
  role: string;
  createdAt: any;
  updatedAt: any;
}

export type StaffAttendanceStatus = 'present' | 'absent';

export interface StaffMonthlyRecord {
  id: string;
  staffId: string;
  yearMonth: string;
  attendance: Record<string, StaffAttendanceStatus>;
  amounts: Record<string, number>;
  updatedAt?: any;
}


// ─── Helper ──────────────────────────────────────────────────────────────────

const snap2doc = <T>(snap: any): T => ({ id: snap.id, ...snap.data() } as T);

const tsToDate = (ts: any): Date => {
  if (!ts) return new Date();
  if (ts?.toDate) return ts.toDate();
  return new Date(ts);
};

// ─── PRODUCTS ────────────────────────────────────────────────────────────────

export const getProducts = async (): Promise<Product[]> => {
  const q = query(collection(db, 'products'), orderBy('name'));
  const snap = await getDocs(q);
  return snap.docs.map(d => snap2doc<Product>(d));
};

export const addProduct = async (data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => {
  await addDoc(collection(db, 'products'), {
    ...data,
    costPrice: Number(data.costPrice),
    sellingPrice: Number(data.sellingPrice),
    stockQuantity: Number(data.stockQuantity),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updateProduct = async (id: string, data: Partial<Omit<Product, 'id'>>) => {
  const update: any = { ...data, updatedAt: serverTimestamp() };
  if (data.costPrice !== undefined) update.costPrice = Number(data.costPrice);
  if (data.sellingPrice !== undefined) update.sellingPrice = Number(data.sellingPrice);
  if (data.stockQuantity !== undefined) update.stockQuantity = Number(data.stockQuantity);
  await updateDoc(doc(db, 'products', id), update);
};

export const deleteProduct = async (id: string) => {
  await deleteDoc(doc(db, 'products', id));
};

// ─── SALES ───────────────────────────────────────────────────────────────────

export const getSales = async (): Promise<Sale[]> => {
  const q = query(collection(db, 'sales'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => snap2doc<Sale>(d));
};

export const createSale = async (
  cartItems: { product: Product; quantity: number }[],
  customerId: string,
  customerName: string,
  amountPaid: number,
  paymentMethod: 'CASH' | 'QR' | 'DEBT'
): Promise<Sale> => {
  const batch = writeBatch(db);

  let totalAmount = 0;
  let totalProfit = 0;
  const saleItems: SaleItem[] = [];

  for (const item of cartItems) {
    const itemTotal = item.product.sellingPrice * item.quantity;
    const itemProfit = (item.product.sellingPrice - item.product.costPrice) * item.quantity;
    totalAmount += itemTotal;
    totalProfit += itemProfit;
    saleItems.push({
      productId: item.product.id,
      productName: item.product.name,
      quantity: item.quantity,
      sellingPrice: item.product.sellingPrice,
      costPrice: item.product.costPrice,
    });
    // Decrement stock
    const productRef = doc(db, 'products', item.product.id);
    batch.update(productRef, { stockQuantity: increment(-item.quantity), updatedAt: serverTimestamp() });
  }

  const saleRef = doc(collection(db, 'sales'));
  const saleData: any = {
    totalAmount,
    totalProfit,
    amountPaid: Number(amountPaid),
    paymentMethod,
    items: saleItems,
    createdAt: serverTimestamp(),
  };
  if (customerId) {
    saleData.customerId = customerId;
    saleData.customerName = customerName;
  }
  batch.set(saleRef, saleData);

  // Customer ledger transactions
  if (customerId) {
    const shortId = saleRef.id.slice(0, 8).toUpperCase();
    // Debit (charged)
    const debitRef = doc(collection(db, 'transactions'));
    batch.set(debitRef, {
      customerId, customerName, amount: totalAmount, type: 'DEBIT',
      description: `Invoice #${shortId}`, saleId: saleRef.id, saleItems,
      createdAt: serverTimestamp(),
    });
    // Credit (paid)
    const paid = amountPaid === undefined || amountPaid === null ? totalAmount : Number(amountPaid);
    if (paid > 0) {
      const creditRef = doc(collection(db, 'transactions'));
      batch.set(creditRef, {
        customerId, customerName, amount: paid, type: 'CREDIT',
        description: `Payment for Invoice #${shortId}`, saleId: saleRef.id,
        createdAt: serverTimestamp(),
      });
    }
  }

  await batch.commit();
  return { id: saleRef.id, ...saleData, items: saleItems } as Sale;
};

// ─── PURCHASES ───────────────────────────────────────────────────────────────

export const getPurchases = async (): Promise<Purchase[]> => {
  const q = query(collection(db, 'purchases'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => snap2doc<Purchase>(d));
};

export const createPurchase = async (
  cartItems: { product: Product; quantity: number; costPrice: number }[],
  supplier: string
): Promise<void> => {
  const batch = writeBatch(db);
  let totalAmount = 0;
  const purchaseItems: PurchaseItem[] = [];

  for (const item of cartItems) {
    totalAmount += item.costPrice * item.quantity;
    purchaseItems.push({
      productId: item.product.id,
      productName: item.product.name,
      quantity: item.quantity,
      costPrice: item.costPrice,
    });
    // Increment stock
    const productRef = doc(db, 'products', item.product.id);
    batch.update(productRef, { stockQuantity: increment(item.quantity), updatedAt: serverTimestamp() });
  }

  const purchaseRef = doc(collection(db, 'purchases'));
  batch.set(purchaseRef, {
    totalAmount, supplier: supplier || '', items: purchaseItems, createdAt: serverTimestamp(),
  });
  await batch.commit();
};

// ─── CUSTOMERS ───────────────────────────────────────────────────────────────

export const getCustomers = async (): Promise<Customer[]> => {
  const [custSnap, txSnap] = await Promise.all([
    getDocs(query(collection(db, 'customers'), orderBy('name'))),
    getDocs(collection(db, 'transactions')),
  ]);

  // Calculate balance from transactions
  const balanceMap: Record<string, number> = {};
  txSnap.docs.forEach(d => {
    const tx = d.data();
    if (!balanceMap[tx.customerId]) balanceMap[tx.customerId] = 0;
    balanceMap[tx.customerId] += tx.type === 'DEBIT' ? tx.amount : -tx.amount;
  });

  return custSnap.docs.map(d => ({
    ...snap2doc<Customer>(d),
    balance: balanceMap[d.id] || 0,
  }));
};

export const addCustomer = async (data: { name: string; phone?: string; address?: string }) => {
  await addDoc(collection(db, 'customers'), {
    ...data,
    phone: data.phone || '',
    address: data.address || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updateCustomer = async (id: string, data: Partial<Customer>) => {
  await updateDoc(doc(db, 'customers', id), { ...data, updatedAt: serverTimestamp() });
};

export const deleteCustomer = async (id: string) => {
  // Also delete all their transactions
  const txSnap = await getDocs(query(collection(db, 'transactions'), where('customerId', '==', id)));
  const batch = writeBatch(db);
  txSnap.docs.forEach(d => batch.delete(d.ref));
  batch.delete(doc(db, 'customers', id));
  await batch.commit();
};

export const getCustomerTransactions = async (customerId: string): Promise<Transaction[]> => {
  const q = query(collection(db, 'transactions'), where('customerId', '==', customerId), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => snap2doc<Transaction>(d));
};

export const addManualTransaction = async (
  customerId: string, customerName: string,
  amount: number, type: 'DEBIT' | 'CREDIT', description: string
) => {
  await addDoc(collection(db, 'transactions'), {
    customerId, customerName, amount: Number(amount), type, description,
    createdAt: serverTimestamp(),
  });
};

// ─── DASHBOARD ───────────────────────────────────────────────────────────────

export const getDashboardData = async () => {
  const [products, sales, purchases, customers, transactions] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(query(collection(db, 'sales'), orderBy('createdAt', 'desc'))),
    getDocs(collection(db, 'purchases')),
    getDocs(collection(db, 'customers')),
    getDocs(collection(db, 'transactions')),
  ]);

  const productList = products.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const salesList = sales.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const purchaseList = purchases.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const customerList = customers.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const txList = transactions.docs.map(d => ({ id: d.id, ...d.data() } as any));

  const currentStockValue = productList.reduce((a: number, p: any) => a + (p.stockQuantity * p.costPrice), 0);
  const totalSales = salesList.reduce((a: number, s: any) => a + s.totalAmount, 0);
  const totalProfit = salesList.reduce((a: number, s: any) => a + s.totalProfit, 0);
  const totalPurchases = purchaseList.reduce((a: number, p: any) => a + p.totalAmount, 0);
  const lowStockAlerts = productList.filter((p: any) => p.stockQuantity < 10);

  // Sales chart by month
  const monthMap: Record<string, any> = {};
  salesList.forEach((s: any) => {
    const d = tsToDate(s.createdAt);
    const m = d.toLocaleString('default', { month: 'short' });
    if (!monthMap[m]) monthMap[m] = { name: m, sales: 0, profit: 0 };
    monthMap[m].sales += s.totalAmount;
    monthMap[m].profit += s.totalProfit;
  });
  let salesChartData = Object.values(monthMap);
  if (salesChartData.length === 0) {
    salesChartData = [{ name: new Date().toLocaleString('default', { month: 'short' }), sales: 0, profit: 0 }];
  }

  // Pending debts
  const balanceMap: Record<string, number> = {};
  txList.forEach((t: any) => {
    if (!balanceMap[t.customerId]) balanceMap[t.customerId] = 0;
    balanceMap[t.customerId] += t.type === 'DEBIT' ? t.amount : -t.amount;
  });
  const pendingDebts = customerList
    .map((c: any) => ({ ...c, balance: balanceMap[c.id] || 0 }))
    .filter((c: any) => c.balance > 0)
    .sort((a: any, b: any) => b.balance - a.balance);

  // Units sold & profit per product (from all sales)
  const productSales: Record<string, number> = {};
  const productProfitMap: Record<string, { profit: number; revenue: number; units: number; name: string }> = {};
  salesList.forEach((s: any) => {
    (s.items || []).forEach((item: any) => {
      productSales[item.productId] = (productSales[item.productId] || 0) + item.quantity;
      if (!productProfitMap[item.productId]) {
        productProfitMap[item.productId] = { profit: 0, revenue: 0, units: 0, name: item.productName };
      }
      const lineProfit = (item.sellingPrice - item.costPrice) * item.quantity;
      productProfitMap[item.productId].profit += lineProfit;
      productProfitMap[item.productId].revenue += item.sellingPrice * item.quantity;
      productProfitMap[item.productId].units += item.quantity;
    });
  });

  const topSellingProducts = productList
    .map((p: any) => ({ ...p, sold: productSales[p.id] || 0 }))
    .filter((p: any) => p.sold > 0)
    .sort((a: any, b: any) => b.sold - a.sold)
    .slice(0, 5);

  const mostProfitableProducts = Object.entries(productProfitMap)
    .map(([id, stats]) => ({
      id,
      name: stats.name,
      profit: stats.profit,
      revenue: stats.revenue,
      sold: stats.units,
      margin: stats.revenue > 0 ? (stats.profit / stats.revenue) * 100 : 0,
    }))
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 5);

  const restockSuggestions = productList
    .map((p: any) => {
      const sold = productSales[p.id] || 0;
      const stock = p.stockQuantity ?? 0;
      let reason = '';
      let priority = 0;
      let suggestedQty = 0;

      if (stock === 0) {
        reason = 'Out of stock';
        priority = 4;
        suggestedQty = Math.max(10, sold || 10);
      } else if (stock < 10) {
        reason = 'Low stock';
        priority = 3;
        suggestedQty = Math.max(10 - stock, sold > 0 ? Math.ceil(sold * 0.3) : 10);
      } else if (sold > 0 && stock <= sold) {
        reason = 'Selling fast — stock may run out soon';
        priority = 2;
        suggestedQty = Math.max(5, Math.ceil(sold * 0.5));
      } else if (sold >= 3 && stock < 20) {
        reason = 'Popular item — keep buffer stock';
        priority = 1;
        suggestedQty = 15;
      } else if (sold === 0 && stock < 10) {
        reason = 'Low stock — no recent sales';
        priority = 0;
        suggestedQty = Math.max(10 - stock, 5);
      }

      return {
        id: p.id,
        name: p.name,
        category: p.category || '—',
        stockQuantity: stock,
        sold,
        reason,
        suggestedQty,
        priority,
      };
    })
    .filter((p) => p.reason)
    .sort((a, b) => b.priority - a.priority || b.sold - a.sold)
    .slice(0, 12);

  const businessSummary = {
    bestSelling: topSellingProducts,
    mostProfitable: mostProfitableProducts,
    restockSuggestions,
  };

  return {
    currentStockValue, totalSales, totalProfit, totalPurchases,
    lowStockAlerts, topSellingProducts, salesChartData, pendingDebts,
    businessSummary,
  };
};

// ─── ANALYTICS ───────────────────────────────────────────────────────────────

export const getAnalyticsData = async () => {
  const [salesSnap, purchasesSnap, productsSnap] = await Promise.all([
    getDocs(query(collection(db, 'sales'), orderBy('createdAt', 'asc'))),
    getDocs(query(collection(db, 'purchases'), orderBy('createdAt', 'asc'))),
    getDocs(collection(db, 'products')),
  ]);

  const sales = salesSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const purchases = purchasesSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const products = productsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
  const today = new Date();

  // Daily (30 days)
  const dailyMap: Record<string, any> = {};
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap[key] = { date: key, sales: 0, profit: 0, orders: 0, cost: 0 };
  }
  sales.forEach((s: any) => {
    const key = tsToDate(s.createdAt).toISOString().slice(0, 10);
    if (dailyMap[key]) { dailyMap[key].sales += s.totalAmount; dailyMap[key].profit += s.totalProfit; dailyMap[key].orders += 1; }
  });
  purchases.forEach((p: any) => {
    const key = tsToDate(p.createdAt).toISOString().slice(0, 10);
    if (dailyMap[key]) dailyMap[key].cost += p.totalAmount;
  });
  const dailyData = Object.values(dailyMap).map(d => ({
    ...d, date: new Date(d.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
  }));

  // Weekly (8 weeks)
  const weeklyMap: Record<string, any> = {};
  for (let i = 7; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i * 7);
    const ws = new Date(d); ws.setDate(d.getDate() - d.getDay());
    const key = ws.toISOString().slice(0, 10);
    weeklyMap[key] = { week: ws.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), sales: 0, profit: 0, orders: 0 };
  }
  sales.forEach((s: any) => {
    const d = tsToDate(s.createdAt); const ws = new Date(d); ws.setDate(d.getDate() - d.getDay());
    const key = ws.toISOString().slice(0, 10);
    if (weeklyMap[key]) { weeklyMap[key].sales += s.totalAmount; weeklyMap[key].profit += s.totalProfit; weeklyMap[key].orders += 1; }
  });

  // Day of Week
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dowMap: Record<string, any> = {};
  days.forEach(d => { dowMap[d] = { day: d, sales: 0, orders: 0 }; });
  sales.forEach((s: any) => {
    const day = days[tsToDate(s.createdAt).getDay()];
    dowMap[day].sales += s.totalAmount; dowMap[day].orders += 1;
  });

  // Category
  const catMap: Record<string, number> = {};
  sales.forEach((s: any) => {
    (s.items || []).forEach((item: any) => {
      // Find product category
      const prod = products.find((p: any) => p.id === item.productId);
      const cat = prod?.category || 'Uncategorized';
      catMap[cat] = (catMap[cat] || 0) + (item.sellingPrice * item.quantity);
    });
  });
  const categoryData = Object.entries(catMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  // Top products
  const prodRevMap: Record<string, any> = {};
  sales.forEach((s: any) => {
    (s.items || []).forEach((item: any) => {
      if (!prodRevMap[item.productId]) prodRevMap[item.productId] = { name: item.productName, revenue: 0, units: 0 };
      prodRevMap[item.productId].revenue += item.sellingPrice * item.quantity;
      prodRevMap[item.productId].units += item.quantity;
    });
  });
  const topProducts = Object.values(prodRevMap).sort((a, b) => b.revenue - a.revenue).slice(0, 8);

  // Payment split
  const payMap: Record<string, number> = {};
  sales.forEach((s: any) => { payMap[s.paymentMethod || 'CASH'] = (payMap[s.paymentMethod || 'CASH'] || 0) + s.totalAmount; });

  // Monthly (12 months)
  const monthMap: Record<string, any> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthMap[key] = { month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), sales: 0, profit: 0, purchases: 0 };
  }
  sales.forEach((s: any) => {
    const d = tsToDate(s.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) { monthMap[key].sales += s.totalAmount; monthMap[key].profit += s.totalProfit; }
  });
  purchases.forEach((p: any) => {
    const d = tsToDate(p.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthMap[key]) monthMap[key].purchases += p.totalAmount;
  });

  const totalRevenue = sales.reduce((a: number, s: any) => a + s.totalAmount, 0);
  const totalProfit = sales.reduce((a: number, s: any) => a + s.totalProfit, 0);
  const totalOrders = sales.length;
  const last7 = sales.filter((s: any) => { const diff = (today.getTime() - tsToDate(s.createdAt).getTime()) / 86400000; return diff < 7; });
  const prev7 = sales.filter((s: any) => { const diff = (today.getTime() - tsToDate(s.createdAt).getTime()) / 86400000; return diff >= 7 && diff < 14; });
  const last7Revenue = last7.reduce((a: number, s: any) => a + s.totalAmount, 0);
  const prev7Revenue = prev7.reduce((a: number, s: any) => a + s.totalAmount, 0);

  const aiInsights = calculateAIEngineInsights(sales, purchases, products);

  return {
    kpis: {
      totalRevenue, totalProfit, totalOrders,
      avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      profitMargin: totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0,
      totalPurchaseCost: purchases.reduce((a: number, p: any) => a + p.totalAmount, 0),
      last7Revenue, prev7Revenue,
      revenueChange: prev7Revenue > 0 ? ((last7Revenue - prev7Revenue) / prev7Revenue) * 100 : 0,
    },
    dailyData,
    weeklyData: Object.values(weeklyMap),
    dowData: days.map(d => dowMap[d]),
    categoryData,
    topProducts,
    paymentData: Object.entries(payMap).map(([name, value]) => ({ name, value })),
    monthlyData: Object.values(monthMap),
    totalProducts: products.length,
    lowStockCount: products.filter((p: any) => p.stockQuantity < 10).length,
    aiInsights,
  };
};

// ─── STAFF ───────────────────────────────────────────────────────────────────

const staffMonthlyDocId = (staffId: string, yearMonth: string) => `${staffId}_${yearMonth}`;

export const getStaff = async (): Promise<Staff[]> => {
  const q = query(collection(db, 'staff'), orderBy('name'));
  const snap = await getDocs(q);
  return snap.docs.map(d => snap2doc<Staff>(d));
};

export const addStaff = async (data: { name: string; phone?: string; role?: string }) => {
  await addDoc(collection(db, 'staff'), {
    name: data.name.trim(),
    phone: data.phone?.trim() || '',
    role: data.role?.trim() || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const deleteStaff = async (staffId: string) => {
  const monthlySnap = await getDocs(query(collection(db, 'staffMonthly'), where('staffId', '==', staffId)));
  const batch = writeBatch(db);
  monthlySnap.docs.forEach(d => batch.delete(d.ref));
  batch.delete(doc(db, 'staff', staffId));
  await batch.commit();
};

export const getStaffMonthlyRecords = async (yearMonth: string): Promise<StaffMonthlyRecord[]> => {
  const q = query(collection(db, 'staffMonthly'), where('yearMonth', '==', yearMonth));
  const snap = await getDocs(q);
  return snap.docs.map(d => snap2doc<StaffMonthlyRecord>(d));
};

export const setStaffAttendance = async (
  staffId: string,
  yearMonth: string,
  day: number,
  status: StaffAttendanceStatus | null
) => {
  const dayKey = String(day);
  const ref = doc(db, 'staffMonthly', staffMonthlyDocId(staffId, yearMonth));
  const snap = await getDoc(ref);
  const existing = snap.exists() ? snap.data() : { staffId, yearMonth, attendance: {}, amounts: {} };
  const attendance = { ...(existing.attendance || {}) };
  if (status === null) delete attendance[dayKey];
  else attendance[dayKey] = status;
  await setDoc(ref, {
    staffId,
    yearMonth,
    attendance,
    amounts: existing.amounts || {},
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

export const setStaffDayAmount = async (
  staffId: string,
  yearMonth: string,
  day: number,
  amount: number | null
) => {
  const dayKey = String(day);
  const ref = doc(db, 'staffMonthly', staffMonthlyDocId(staffId, yearMonth));
  const snap = await getDoc(ref);
  const existing = snap.exists() ? snap.data() : { staffId, yearMonth, attendance: {}, amounts: {} };
  const amounts = { ...(existing.amounts || {}) };
  if (amount === null || amount === 0 || Number.isNaN(amount)) delete amounts[dayKey];
  else amounts[dayKey] = amount;
  await setDoc(ref, {
    staffId,
    yearMonth,
    attendance: existing.attendance || {},
    amounts,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

/** Save present/absent and amount together for one day */
export const saveStaffDayEntry = async (
  staffId: string,
  yearMonth: string,
  day: number,
  attendance: StaffAttendanceStatus,
  amount: number | null
) => {
  const dayKey = String(day);
  const ref = doc(db, 'staffMonthly', staffMonthlyDocId(staffId, yearMonth));
  const snap = await getDoc(ref);
  const existing = snap.exists() ? snap.data() : { staffId, yearMonth, attendance: {}, amounts: {} };
  const attendanceMap = { ...(existing.attendance || {}), [dayKey]: attendance };
  const amounts = { ...(existing.amounts || {}) };
  if (amount === null || amount === 0 || Number.isNaN(amount)) delete amounts[dayKey];
  else amounts[dayKey] = amount;
  await setDoc(ref, {
    staffId,
    yearMonth,
    attendance: attendanceMap,
    amounts,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

// ─── SETTINGS ────────────────────────────────────────────────────────────────

export const getSettings = async (): Promise<AppSettings> => {
  const snap = await getDocs(query(collection(db, 'settings')));
  const d = snap.docs.find(doc => doc.id === 'global');
  if (d) return snap2doc<AppSettings>(d);

  
  // Return defaults if not set
  return {
    storeName: 'Om Enterprises',
    storePhone: '',
    storeAddress: '',
    qrImagePath: '/payqr.jpg'
  };
};

export const updateSettings = async (data: Partial<AppSettings>) => {
  const dRef = doc(db, 'settings', 'global');
  await setDoc(dRef, data, { merge: true });
};

export { tsToDate };


