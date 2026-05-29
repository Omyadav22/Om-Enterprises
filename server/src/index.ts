import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

dotenv.config();

const app = express();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

app.use(cors());
app.use(express.json());

// --- Authentication Middleware ---
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// --- Auth Routes ---
app.post('/api/auth/login', async (req: any, res: any) => {
  const { email, password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Dashboard Stats ---
app.get('/api/dashboard', authenticateToken, async (req: any, res: any) => {
  try {
    const products = await prisma.product.findMany();
    const sales = await prisma.sale.findMany({ include: { items: true } });
    const purchases = await prisma.purchase.findMany({ include: { items: true } });
    const customers = await prisma.customer.findMany({ include: { transactions: true } });

    const pendingDebts = customers.map(c => {
      const balance = c.transactions.reduce((acc, t) => {
        return t.type === 'DEBIT' ? acc + t.amount : acc - t.amount;
      }, 0);
      return { ...c, balance };
    }).filter(c => c.balance > 0).sort((a,b) => b.balance - a.balance);

    const currentStockValue = products.reduce((acc, p) => acc + (p.stockQuantity * p.costPrice), 0);
    const totalSales = sales.reduce((acc, s) => acc + s.totalAmount, 0);
    const totalProfit = sales.reduce((acc, s) => acc + s.totalProfit, 0);
    const totalPurchases = purchases.reduce((acc, p) => acc + p.totalAmount, 0);

    const lowStockAlerts = products.filter(p => p.stockQuantity < 10);
    
    // Real top selling products aggregation
    const productSales: Record<string, number> = {};
    sales.forEach(s => {
      s.items.forEach((i: any) => {
        productSales[i.productId] = (productSales[i.productId] || 0) + i.quantity;
      });
    });
    const topSellingProducts = products.map(p => ({
      ...p,
      sold: productSales[p.id] || 0
    })).sort((a, b) => b.sold - a.sold).slice(0, 5);

    // Real sales chart data by Month
    const monthMap: Record<string, {name: string, sales: number, profit: number}> = {};
    sales.forEach(s => {
      const m = new Date(s.createdAt).toLocaleString('default', { month: 'short' });
      if (!monthMap[m]) monthMap[m] = { name: m, sales: 0, profit: 0 };
      monthMap[m].sales += s.totalAmount;
      monthMap[m].profit += s.totalProfit;
    });
    
    // If no sales exist, fallback to an empty or default array so recharts doesn't break
    let salesChartData = Object.values(monthMap);
    if (salesChartData.length === 0) {
      salesChartData = [{ name: new Date().toLocaleString('default', { month: 'short' }), sales: 0, profit: 0 }];
    }

    res.json({
      currentStockValue,
      totalSales,
      totalProfit,
      totalPurchases,
      lowStockAlerts,
      topSellingProducts,
      salesChartData,
      pendingDebts
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Analytics Routes ---
app.get('/api/analytics', authenticateToken, async (req: any, res: any) => {
  try {
    const sales = await prisma.sale.findMany({
      include: { items: { include: { product: true } }, customer: true },
      orderBy: { createdAt: 'asc' }
    });
    const purchases = await prisma.purchase.findMany({
      include: { items: { include: { product: true } } },
      orderBy: { createdAt: 'asc' }
    });
    const products = await prisma.product.findMany();

    // --- Daily Sales (last 30 days) ---
    const today = new Date();
    const dailyMap: Record<string, { date: string; sales: number; profit: number; orders: number; cost: number }> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dailyMap[key] = { date: key, sales: 0, profit: 0, orders: 0, cost: 0 };
    }
    sales.forEach(s => {
      const key = new Date(s.createdAt).toISOString().slice(0, 10);
      if (dailyMap[key]) {
        dailyMap[key].sales += s.totalAmount;
        dailyMap[key].profit += s.totalProfit;
        dailyMap[key].orders += 1;
      }
    });
    purchases.forEach(p => {
      const key = new Date(p.createdAt).toISOString().slice(0, 10);
      if (dailyMap[key]) {
        dailyMap[key].cost += p.totalAmount;
      }
    });
    const dailyData = Object.values(dailyMap).map(d => ({
      ...d,
      date: new Date(d.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    }));

    // --- Weekly Aggregation (last 8 weeks) ---
    const weeklyMap: Record<string, { week: string; sales: number; profit: number; orders: number }> = {};
    for (let i = 7; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i * 7);
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const key = weekStart.toISOString().slice(0, 10);
      weeklyMap[key] = {
        week: weekStart.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        sales: 0, profit: 0, orders: 0
      };
    }
    sales.forEach(s => {
      const d = new Date(s.createdAt);
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - d.getDay());
      const key = weekStart.toISOString().slice(0, 10);
      if (weeklyMap[key]) {
        weeklyMap[key].sales += s.totalAmount;
        weeklyMap[key].profit += s.totalProfit;
        weeklyMap[key].orders += 1;
      }
    });
    const weeklyData = Object.values(weeklyMap);

    // --- Day of Week Analysis ---
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dowMap: Record<string, { day: string; sales: number; orders: number }> = {};
    daysOfWeek.forEach(d => { dowMap[d] = { day: d, sales: 0, orders: 0 }; });
    sales.forEach(s => {
      const day = daysOfWeek[new Date(s.createdAt).getDay()];
      dowMap[day].sales += s.totalAmount;
      dowMap[day].orders += 1;
    });
    const dowData = daysOfWeek.map(d => dowMap[d]);

    // --- Category Revenue Breakdown ---
    const catMap: Record<string, number> = {};
    sales.forEach(s => {
      s.items.forEach((item: any) => {
        const cat = item.product?.category || 'Uncategorized';
        catMap[cat] = (catMap[cat] || 0) + (item.sellingPrice * item.quantity);
      });
    });
    const categoryData = Object.entries(catMap).map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // --- Top Selling Products by Revenue ---
    const productRevMap: Record<string, { name: string; revenue: number; units: number }> = {};
    sales.forEach(s => {
      s.items.forEach((item: any) => {
        const id = item.productId;
        if (!productRevMap[id]) productRevMap[id] = { name: item.product?.name || 'Unknown', revenue: 0, units: 0 };
        productRevMap[id].revenue += item.sellingPrice * item.quantity;
        productRevMap[id].units += item.quantity;
      });
    });
    const topProducts = Object.values(productRevMap).sort((a, b) => b.revenue - a.revenue).slice(0, 8);

    // --- Payment Method Split ---
    const payMap: Record<string, number> = {};
    sales.forEach(s => {
      const m = s.paymentMethod || 'CASH';
      payMap[m] = (payMap[m] || 0) + s.totalAmount;
    });
    const paymentData = Object.entries(payMap).map(([name, value]) => ({ name, value }));

    // --- Monthly Trend (last 12 months) ---
    const monthMap: Record<string, { month: string; sales: number; profit: number; purchases: number }> = {};
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthMap[key] = {
        month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        sales: 0, profit: 0, purchases: 0
      };
    }
    sales.forEach(s => {
      const d = new Date(s.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthMap[key]) {
        monthMap[key].sales += s.totalAmount;
        monthMap[key].profit += s.totalProfit;
      }
    });
    purchases.forEach(p => {
      const d = new Date(p.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthMap[key]) monthMap[key].purchases += p.totalAmount;
    });
    const monthlyData = Object.values(monthMap);

    // --- Summary KPIs ---
    const totalRevenue = sales.reduce((a, s) => a + s.totalAmount, 0);
    const totalProfit = sales.reduce((a, s) => a + s.totalProfit, 0);
    const totalOrders = sales.length;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
    const totalPurchaseCost = purchases.reduce((a, p) => a + p.totalAmount, 0);

    // --- Recent 7 days vs prior 7 days comparison ---
    const last7 = sales.filter(s => {
      const d = new Date(s.createdAt);
      const diff = (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
      return diff < 7;
    });
    const prev7 = sales.filter(s => {
      const d = new Date(s.createdAt);
      const diff = (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
      return diff >= 7 && diff < 14;
    });
    const last7Revenue = last7.reduce((a, s) => a + s.totalAmount, 0);
    const prev7Revenue = prev7.reduce((a, s) => a + s.totalAmount, 0);
    const revenueChange = prev7Revenue > 0 ? ((last7Revenue - prev7Revenue) / prev7Revenue) * 100 : 0;

    res.json({
      kpis: { totalRevenue, totalProfit, totalOrders, avgOrderValue, profitMargin, totalPurchaseCost, last7Revenue, prev7Revenue, revenueChange },
      dailyData,
      weeklyData,
      dowData,
      categoryData,
      topProducts,
      paymentData,
      monthlyData,
      totalProducts: products.length,
      lowStockCount: products.filter(p => p.stockQuantity < 10).length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Analytics error' });
  }
});

// --- Products Routes ---
app.get('/api/products', authenticateToken, async (req: any, res: any) => {
  const products = await prisma.product.findMany({ orderBy: { name: 'asc' } });
  res.json(products);
});

app.post('/api/products', authenticateToken, async (req: any, res: any) => {
  try {
    const { name, category, costPrice, sellingPrice, stockQuantity, supplierName } = req.body;
    const product = await prisma.product.create({ 
      data: { 
        name, category, costPrice: Number(costPrice), sellingPrice: Number(sellingPrice), 
        stockQuantity: Number(stockQuantity), supplierName 
      } 
    });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: 'Error creating product' });
  }
});

app.put('/api/products/:id', authenticateToken, async (req: any, res: any) => {
  try {
    const { name, category, costPrice, sellingPrice, stockQuantity, supplierName } = req.body;
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { 
        name, category, costPrice: Number(costPrice), sellingPrice: Number(sellingPrice), 
        stockQuantity: Number(stockQuantity), supplierName 
      }
    });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: 'Error updating product' });
  }
});

app.delete('/api/products/:id', authenticateToken, async (req: any, res: any) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error deleting product' });
  }
});

// --- Customers Routes ---
app.get('/api/customers', authenticateToken, async (req: any, res: any) => {
  const customers = await prisma.customer.findMany({
    include: { transactions: true },
    orderBy: { name: 'asc' }
  });
  
  // Calculate balances dynamically
  const withBalances = customers.map(c => {
    const balance = c.transactions.reduce((acc, t) => {
      return t.type === 'DEBIT' ? acc + t.amount : acc - t.amount;
    }, 0);
    return { ...c, balance };
  });
  
  res.json(withBalances);
});

app.post('/api/customers', authenticateToken, async (req: any, res: any) => {
  try {
    const customer = await prisma.customer.create({ data: req.body });
    res.json(customer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating customer' });
  }
});

app.get('/api/customers/:id/transactions', authenticateToken, async (req: any, res: any) => {
  try {
    const transactions = await prisma.transaction.findMany({
      where: { customerId: req.params.id },
      orderBy: { createdAt: 'desc' },
      include: { 
        sale: {
          include: { items: { include: { product: true } } }
        } 
      }
    });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: 'Error fetching ledger' });
  }
});

app.post('/api/customers/:id/transactions', authenticateToken, async (req: any, res: any) => {
  try {
    // Manually record a payment (CREDIT) or manual charge (DEBIT)
    const { amount, type, description } = req.body;
    const tx = await prisma.transaction.create({
      data: {
        customerId: req.params.id,
        amount: Number(amount),
        type,
        description
      }
    });
    res.json(tx);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error creating transaction' });
  }
});

// --- Sales Routes ---
app.get('/api/sales', authenticateToken, async (req: any, res: any) => {
  const sales = await prisma.sale.findMany({
    include: { 
      items: { include: { product: true } },
      customer: true
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(sales);
});

app.post('/api/sales', authenticateToken, async (req: any, res: any) => {
  const { items, customerId, amountPaid } = req.body;

  try {
    const saleResult = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      let totalProfit = 0;
      const saleItemsData = [];

      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw new Error(`Product ${item.productId} not found`);
        if (product.stockQuantity < item.quantity) throw new Error(`Insufficient stock for ${product.name}`);

        const itemTotal = product.sellingPrice * item.quantity;
        const itemProfit = (product.sellingPrice - product.costPrice) * item.quantity;
        
        totalAmount += itemTotal;
        totalProfit += itemProfit;

        saleItemsData.push({
          productId: product.id,
          quantity: item.quantity,
          sellingPrice: product.sellingPrice,
          costPrice: product.costPrice
        });

        // Deduct inventory
        await tx.product.update({
          where: { id: product.id },
          data: { stockQuantity: { decrement: item.quantity } }
        });
      }

      const sale = await tx.sale.create({
        data: {
          totalAmount,
          totalProfit,
          amountPaid: amountPaid ? Number(amountPaid) : totalAmount, // Default to full payment if not specified
          paymentMethod: req.body.paymentMethod || 'CASH',
          customerId: customerId || null,
          items: { create: saleItemsData }
        },
        include: { items: { include: { product: true } }, customer: true }
      });

      if (customerId) {
        // Record the invoice total as DEBIT
        await tx.transaction.create({
          data: {
            customerId,
            amount: totalAmount,
            type: 'DEBIT',
            description: `Invoice #${sale.id.slice(0,8)}`,
            saleId: sale.id
          }
        });
        
        // Record the payment received as CREDIT
        const paid = amountPaid !== undefined ? Number(amountPaid) : totalAmount;
        if (paid > 0) {
          await tx.transaction.create({
            data: {
              customerId,
              amount: paid,
              type: 'CREDIT',
              description: `Payment for Invoice #${sale.id.slice(0,8)}`,
              saleId: sale.id
            }
          });
        }
      }

      return sale;
    });

    res.json(saleResult);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Error processing sale' });
  }
});

// --- Purchase Routes ---
app.get('/api/purchases', authenticateToken, async (req: any, res: any) => {
  const purchases = await prisma.purchase.findMany({
    include: { items: { include: { product: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(purchases);
});

app.post('/api/purchases', authenticateToken, async (req: any, res: any) => {
  const { supplier, items } = req.body; // items: [{ productId, quantity, costPrice }]

  try {
    const purchaseResult = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      const purchaseItemsData = [];

      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw new Error(`Product not found`);

        const itemTotal = item.costPrice * item.quantity;
        totalAmount += itemTotal;

        purchaseItemsData.push({
          productId: product.id,
          quantity: Number(item.quantity),
          costPrice: Number(item.costPrice)
        });

        // Add to inventory and potentially update cost price
        await tx.product.update({
          where: { id: product.id },
          data: { 
            stockQuantity: { increment: Number(item.quantity) },
            costPrice: Number(item.costPrice) 
          }
        });
      }

      const purchase = await tx.purchase.create({
        data: {
          supplier,
          totalAmount,
          items: { create: purchaseItemsData }
        },
        include: { items: true }
      });

      return purchase;
    });

    res.json(purchaseResult);
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Error processing purchase' });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
