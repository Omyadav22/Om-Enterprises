/**
 * AI Statistical Analytics Engine
 * Provides mathematically and statistically rigorous calculations for inventory & sales data.
 * Built entirely in pure TypeScript to ensure 100% mathematical accuracy, zero hallucinations,
 * instant local performance, and zero dependency on API keys.
 */

// Helper to handle Firebase Timestamp or raw Date conversion
export const tsToDate = (ts: any): Date => {
  if (!ts) return new Date();
  if (ts?.toDate) return ts.toDate();
  if (ts instanceof Date) return ts;
  return new Date(ts);
};

// ─── TYPES ──────────────────────────────────────────────────────────────────

export interface DailyStats {
  dateStr: string;
  dateObj: Date;
  sales: number;
  profit: number;
  orders: number;
}

export interface ZScoreResult {
  todaySales: number;
  mean: number;
  stdDev: number;
  zScore: number;
  confidence: number; // e.g. 0.95
  anomalyType: 'SPIKE' | 'DROP' | 'NORMAL';
  message: string;
}

export interface RegressionResult {
  slope: number;       // Change in sales per day (growth rate)
  intercept: number;   // Projected baseline
  rSquared: number;    // Coefficient of determination (0 to 1)
  trendStrength: 'STRONG_GROWTH' | 'MODERATE_GROWTH' | 'STATIONARY' | 'MODERATE_DECLINE' | 'STRONG_DECLINE';
  projectedSalesNext7Days: number;
  message: string;
}

export interface ABCProduct {
  productId: string;
  name: string;
  category: string;
  revenue: number;
  unitsSold: number;
  cumulativeShare: number;
  class: 'A' | 'B' | 'C';
  stockQuantity: number;
  costPrice: number;
  sellingPrice: number;
}

export interface ABCAnalysisResult {
  classA: ABCProduct[];
  classB: ABCProduct[];
  classC: ABCProduct[];
  stats: {
    countA: number;
    countB: number;
    countC: number;
    revShareA: number;
    revShareB: number;
    revShareC: number;
  };
}

export interface EOQRecommendation {
  productId: string;
  productName: string;
  category: string;
  currentStock: number;
  dailyVelocity: number;
  daysOfInventory: number; // DOI
  annualDemand: number;
  eoq: number;
  costPrice: number;
  holdingCostPerUnit: number;
  reorderPoint: number; // 7 days of safety stock
  status: 'CRITICAL_STOCKOUT' | 'LOW_STOCK' | 'HEALTHY' | 'OVERSTOCKED';
  actionMessage: string;
}

export interface AIEngineInsights {
  zScore: ZScoreResult;
  regression: RegressionResult;
  abcAnalysis: ABCAnalysisResult;
  recommendations: EOQRecommendation[];
  summaryBrief: string;
}

// ─── CALCULATIONS ───────────────────────────────────────────────────────────

/**
 * Calculates mean, standard deviation, and Z-score for the most recent day's sales
 * compared against the past 30 days.
 */
export const calculateZScoreAnomaly = (dailyStats: DailyStats[]): ZScoreResult => {
  const N = dailyStats.length;
  if (N === 0) {
    return {
      todaySales: 0, mean: 0, stdDev: 0, zScore: 0, confidence: 0,
      anomalyType: 'NORMAL', message: 'Insufficient data to compute statistical anomalies.'
    };
  }

  // Today is the last element
  const todaySales = dailyStats[N - 1].sales;

  // Compute mean and standard deviation of all days (or past 29 days excluding today for historical comparison)
  const salesArray = dailyStats.map(d => d.sales);
  const sum = salesArray.reduce((acc, val) => acc + val, 0);
  const mean = sum / N;

  // Sample standard deviation
  let varianceSum = 0;
  salesArray.forEach(val => {
    varianceSum += Math.pow(val - mean, 2);
  });
  const stdDev = N > 1 ? Math.sqrt(varianceSum / (N - 1)) : 0;

  if (stdDev === 0) {
    return {
      todaySales, mean, stdDev: 0, zScore: 0, confidence: 0,
      anomalyType: 'NORMAL', message: 'Sales are uniform across all tracked days.'
    };
  }

  const zScore = (todaySales - mean) / stdDev;

  // Statistical significance thresholds (one-tailed)
  // Z = 1.645 is 90% confidence, Z = 1.96 is 95% confidence, Z = 2.576 is 99% confidence
  const absZ = Math.abs(zScore);
  let confidence = 0;
  if (absZ >= 2.576) confidence = 0.99;
  else if (absZ >= 1.96) confidence = 0.95;
  else if (absZ >= 1.645) confidence = 0.90;
  else if (absZ >= 1.0) confidence = 0.68;
  else confidence = 0.50;

  let anomalyType: 'SPIKE' | 'DROP' | 'NORMAL' = 'NORMAL';
  let message = '';

  if (zScore >= 1.645) {
    anomalyType = 'SPIKE';
    message = `Today's sales (₹${todaySales.toLocaleString()}) represent a statistically significant surge (${(confidence * 100).toFixed(0)}% confidence level, Z = +${zScore.toFixed(2)}). Sales are ${(zScore).toFixed(1)} standard deviations above the 30-day mean of ₹${mean.toLocaleString()}.`;
  } else if (zScore <= -1.645) {
    anomalyType = 'DROP';
    message = `Today's sales (₹${todaySales.toLocaleString()}) represent an unusual statistical contraction (${(confidence * 100).toFixed(0)}% confidence level, Z = ${zScore.toFixed(2)}). Demand is ${(Math.abs(zScore)).toFixed(1)} standard deviations below the mean of ₹${mean.toLocaleString()}.`;
  } else {
    message = `Today's sales are stable at ₹${todaySales.toLocaleString()}, hovering within normal statistical deviation (Z = ${zScore >= 0 ? '+' : ''}${zScore.toFixed(2)}) relative to the 30-day running mean of ₹${mean.toLocaleString()}.`;
  }

  return { todaySales, mean, stdDev, zScore, confidence, anomalyType, message };
};

/**
 * Fits a linear regression line (y = mx + c) over the past 30 days of sales
 * to predict future trends and compute the R-squared trend reliability.
 */
export const calculateLinearRegression = (dailyStats: DailyStats[]): RegressionResult => {
  const N = dailyStats.length;
  if (N < 3) {
    return {
      slope: 0, intercept: 0, rSquared: 0, trendStrength: 'STATIONARY', projectedSalesNext7Days: 0,
      message: 'Insufficient data periods to compute linear regression trends.'
    };
  }

  // x is the day index, y is sales
  const x = Array.from({ length: N }, (_, i) => i);
  const y = dailyStats.map(d => d.sales);

  const meanX = x.reduce((a, b) => a + b, 0) / N;
  const meanY = y.reduce((a, b) => a + b, 0) / N;

  let num = 0;
  let den = 0;
  for (let i = 0; i < N; i++) {
    const diffX = x[i] - meanX;
    num += diffX * (y[i] - meanY);
    den += diffX * diffX;
  }

  const slope = den !== 0 ? num / den : 0;
  const intercept = meanY - slope * meanX;

  // Compute R-Squared (Coefficient of Determination)
  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < N; i++) {
    const predY = slope * x[i] + intercept;
    ssTot += Math.pow(y[i] - meanY, 2);
    ssRes += Math.pow(y[i] - predY, 2);
  }

  const rSquared = ssTot !== 0 ? 1 - (ssRes / ssTot) : 0;

  // Extrapolate for the next 7 days (indices N to N + 6)
  let projectedSalesNext7Days = 0;
  for (let i = N; i < N + 7; i++) {
    const pred = slope * i + intercept;
    projectedSalesNext7Days += Math.max(0, pred); // sales cannot be negative
  }

  // Interpret trend strength
  let trendStrength: RegressionResult['trendStrength'] = 'STATIONARY';
  let message = '';

  const rSqThreshold = 0.15; // Min R^2 to declare a reliable trend
  if (rSquared >= rSqThreshold) {
    if (slope > 100) {
      trendStrength = rSquared >= 0.5 ? 'STRONG_GROWTH' : 'MODERATE_GROWTH';
    } else if (slope < -100) {
      trendStrength = rSquared >= 0.5 ? 'STRONG_DECLINE' : 'MODERATE_DECLINE';
    }
  }

  const growthRate = Math.abs(slope).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const reliability = (rSquared * 100).toFixed(1);

  if (trendStrength === 'STRONG_GROWTH' || trendStrength === 'MODERATE_GROWTH') {
    message = `Sales are showing a reliable upward trend (R² = ${rSquared.toFixed(2)}, reliability: ${reliability}%). Revenue is statistically expanding by ₹${growthRate} per day. Projected sales for the upcoming 7 days are estimated at ₹${Math.round(projectedSalesNext7Days).toLocaleString('en-IN')}.`;
  } else if (trendStrength === 'STRONG_DECLINE' || trendStrength === 'MODERATE_DECLINE') {
    message = `Sales indicate a persistent downward contraction (R² = ${rSquared.toFixed(2)}, reliability: ${reliability}%). Revenue is decreasing by ₹${growthRate} per day. Safety stock values should be trimmed, and sales campaigns launched. Projected 7-day revenue: ₹${Math.round(projectedSalesNext7Days).toLocaleString('en-IN')}.`;
  } else {
    message = `Sales are stationary (R² = ${rSquared.toFixed(2)}, reliability: ${reliability}%). Daily variance is dominated by random fluctuations around a stable baseline of ₹${Math.round(meanY).toLocaleString('en-IN')} per day. Projected 7-day revenue: ₹${Math.round(meanY * 7).toLocaleString('en-IN')}.`;
  }

  return { slope, intercept, rSquared, trendStrength, projectedSalesNext7Days, message };
};

/**
 * Classifies active inventory into Class A, B, and C based on the Pareto Principle (80/15/5 revenue split).
 */
export const calculateABCClassification = (sales: any[], products: any[]): ABCAnalysisResult => {
  // 1. Calculate revenue and quantity sold for each product over the sales dataset
  const productRevMap: Record<string, { revenue: number; unitsSold: number }> = {};
  
  sales.forEach((s: any) => {
    (s.items || []).forEach((item: any) => {
      if (!productRevMap[item.productId]) {
        productRevMap[item.productId] = { revenue: 0, unitsSold: 0 };
      }
      productRevMap[item.productId].revenue += item.sellingPrice * item.quantity;
      productRevMap[item.productId].unitsSold += item.quantity;
    });
  });

  // 2. Map all products with sales, or default to 0 for unsold products
  const classifiedProducts: ABCProduct[] = products.map((p: any) => {
    const saleInfo = productRevMap[p.id] || { revenue: 0, unitsSold: 0 };
    return {
      productId: p.id,
      name: p.name,
      category: p.category || 'Uncategorized',
      revenue: saleInfo.revenue,
      unitsSold: saleInfo.unitsSold,
      cumulativeShare: 0,
      class: 'C',
      stockQuantity: p.stockQuantity || 0,
      costPrice: p.costPrice || 0,
      sellingPrice: p.sellingPrice || 0
    };
  });

  // Sort descending by revenue contribution
  classifiedProducts.sort((a, b) => b.revenue - a.revenue);

  const totalRevenue = classifiedProducts.reduce((acc, p) => acc + p.revenue, 0);

  // 3. Compute cumulative share percentages and assign ABC classes
  let runningSum = 0;
  classifiedProducts.forEach((p) => {
    if (totalRevenue > 0) {
      runningSum += p.revenue;
      p.cumulativeShare = (runningSum / totalRevenue) * 100;
    } else {
      p.cumulativeShare = 100;
    }

    if (p.cumulativeShare <= 80 && p.revenue > 0) {
      p.class = 'A';
    } else if (p.cumulativeShare <= 95 && p.revenue > 0) {
      p.class = 'B';
    } else {
      p.class = 'C';
    }
  });

  const classA = classifiedProducts.filter(p => p.class === 'A');
  const classB = classifiedProducts.filter(p => p.class === 'B');
  const classC = classifiedProducts.filter(p => p.class === 'C');

  const revA = classA.reduce((sum, p) => sum + p.revenue, 0);
  const revB = classB.reduce((sum, p) => sum + p.revenue, 0);
  const revC = classC.reduce((sum, p) => sum + p.revenue, 0);

  return {
    classA, classB, classC,
    stats: {
      countA: classA.length,
      countB: classB.length,
      countC: classC.length,
      revShareA: totalRevenue > 0 ? (revA / totalRevenue) * 100 : 0,
      revShareB: totalRevenue > 0 ? (revB / totalRevenue) * 100 : 0,
      revShareC: totalRevenue > 0 ? (revC / totalRevenue) * 100 : 0,
    }
  };
};

/**
 * Computes the Economic Order Quantity (EOQ), Stock Velocity (demand rate), 
 * Days of Inventory (DOI), and restock safety levels for active products.
 */
export const calculateEOQAndStockoutRisk = (
  products: any[],
  sales: any[],
  abcResult: ABCAnalysisResult
): EOQRecommendation[] => {
  const recommendations: EOQRecommendation[] = [];
  const DAYS_IN_PERIOD = 30;

  // 1. Calculate unit sales over last 30 days for velocity
  const productUnitsMap: Record<string, number> = {};
  sales.forEach((s: any) => {
    const diffDays = (new Date().getTime() - tsToDate(s.createdAt).getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays <= DAYS_IN_PERIOD) {
      (s.items || []).forEach((item: any) => {
        productUnitsMap[item.productId] = (productUnitsMap[item.productId] || 0) + item.quantity;
      });
    }
  });

  // Constants for EOQ formula
  const S = 250;       // Flat transaction & administration cost per order (in ₹)
  const H_RATE = 0.15; // Carrying cost percentage of unit price per year (15%)

  products.forEach((p: any) => {
    const unitsSold = productUnitsMap[p.id] || 0;
    const dailyVelocity = unitsSold / DAYS_IN_PERIOD; // Average units sold per day
    const annualDemand = dailyVelocity * 365;

    // Days of Inventory remaining
    const currentStock = p.stockQuantity || 0;
    const daysOfInventory = dailyVelocity > 0 ? currentStock / dailyVelocity : 999; // infinite DOI if no sales

    // Calculate holding cost per unit per year
    // H = H_RATE * costPrice
    const costPrice = p.costPrice || p.sellingPrice * 0.7 || 50; // fallback if cost price is 0
    const holdingCostPerUnit = Math.max(1, H_RATE * costPrice);

    // EOQ = sqrt( 2 * D * S / H )
    let eoq = 0;
    if (annualDemand > 0) {
      eoq = Math.round(Math.sqrt((2 * annualDemand * S) / holdingCostPerUnit));
    }

    // Safety stock & Reorder point (say 7 days of stock)
    const safetyStockDays = 7;
    const reorderPoint = Math.ceil(dailyVelocity * safetyStockDays);

    // Classify stock status
    let status: EOQRecommendation['status'] = 'HEALTHY';
    let actionMessage = '';

    const productABC = [...abcResult.classA, ...abcResult.classB, ...abcResult.classC].find(item => item.productId === p.id);
    const itemClass = productABC ? productABC.class : 'C';

    if (currentStock === 0) {
      status = 'CRITICAL_STOCKOUT';
      actionMessage = `Product is OUT OF STOCK. Immediately order the Economic Order Quantity (EOQ) of ${eoq || 10} units to capture lost demand.`;
    } else if (daysOfInventory < 4) {
      status = 'CRITICAL_STOCKOUT';
      actionMessage = `Critical stockout risk: only ${daysOfInventory.toFixed(1)} days of stock left. Order EOQ of ${eoq || 10} units today.`;
    } else if (currentStock <= reorderPoint) {
      status = 'LOW_STOCK';
      actionMessage = `Below reorder point of ${reorderPoint} units (${daysOfInventory.toFixed(0)} days left). Reorder EOQ of ${eoq || 10} units.`;
    } else if (daysOfInventory > 90 && dailyVelocity > 0) {
      status = 'OVERSTOCKED';
      actionMessage = `Excessive inventory: ${daysOfInventory.toFixed(0)} days of supply. Hold off on purchases to unlock cash flow.`;
    } else {
      status = 'HEALTHY';
      actionMessage = `Stock level is balanced (${daysOfInventory > 200 ? 'Stable' : daysOfInventory.toFixed(0) + ' days'} of supply). No action required.`;
    }

    // Prioritize high value products (Class A) in action recommendations
    if (itemClass === 'A' && (status === 'CRITICAL_STOCKOUT' || status === 'LOW_STOCK')) {
      actionMessage = `[CRITICAL - Class A Item] ` + actionMessage;
    }

    recommendations.push({
      productId: p.id,
      productName: p.name,
      category: p.category || 'Uncategorized',
      currentStock,
      dailyVelocity,
      daysOfInventory,
      annualDemand,
      eoq: Math.max(1, eoq),
      costPrice,
      holdingCostPerUnit,
      reorderPoint,
      status,
      actionMessage
    });
  });

  // Sort critical stockouts and Class A items first
  return recommendations.sort((a, b) => {
    if (a.status === 'CRITICAL_STOCKOUT' && b.status !== 'CRITICAL_STOCKOUT') return -1;
    if (b.status === 'CRITICAL_STOCKOUT' && a.status !== 'CRITICAL_STOCKOUT') return 1;
    if (a.status === 'LOW_STOCK' && b.status === 'HEALTHY') return -1;
    if (b.status === 'LOW_STOCK' && a.status === 'HEALTHY') return 1;
    return a.daysOfInventory - b.daysOfInventory;
  });
};

/**
 * Main coordinator function that takes raw database sales, purchases, and products,
 * runs all statistical calculations, and generates high fidelity AI suggestions.
 */
export const calculateAIEngineInsights = (
  sales: any[],
  _purchases: any[],
  products: any[]
): AIEngineInsights => {
  // 1. Structure daily stats over the last 30 days
  const today = new Date();
  const dailyMap: Record<string, DailyStats> = {};

  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap[key] = {
      dateStr: key,
      dateObj: d,
      sales: 0,
      profit: 0,
      orders: 0
    };
  }

  sales.forEach((s: any) => {
    const key = tsToDate(s.createdAt).toISOString().slice(0, 10);
    if (dailyMap[key]) {
      dailyMap[key].sales += s.totalAmount || 0;
      dailyMap[key].profit += s.totalProfit || 0;
      dailyMap[key].orders += 1;
    }
  });

  const dailyStatsList = Object.values(dailyMap);

  // 2. Perform statistical calculations
  const zScore = calculateZScoreAnomaly(dailyStatsList);
  const regression = calculateLinearRegression(dailyStatsList);
  const abcAnalysis = calculateABCClassification(sales, products);
  const recommendations = calculateEOQAndStockoutRisk(products, sales, abcAnalysis);

  // 3. Compile a concise, actionable Daily Briefing summary
  let summaryBrief = '';
  
  if (zScore.anomalyType === 'SPIKE') {
    summaryBrief = `📈 Sales Surge: Today's sales of ₹${zScore.todaySales.toLocaleString()} represent a statistically significant spike (+${zScore.zScore.toFixed(1)}σ above mean, p < 0.10). `;
  } else if (zScore.anomalyType === 'DROP') {
    summaryBrief = `📉 Sluggish Demand: Today's revenue of ₹${zScore.todaySales.toLocaleString()} fell to ${Math.abs(zScore.zScore).toFixed(1)}σ below the average baseline. `;
  } else {
    summaryBrief = `📊 Business Baseline: Daily sales are stable at ₹${zScore.todaySales.toLocaleString()}, holding steady within normal standard deviations. `;
  }

  // Add regression outlook
  if (regression.trendStrength === 'STRONG_GROWTH' || regression.trendStrength === 'MODERATE_GROWTH') {
    summaryBrief += `Sales are on a reliable upward trajectory (growth of ₹${Math.abs(regression.slope).toFixed(0)}/day, R² = ${regression.rSquared.toFixed(2)}). `;
  } else if (regression.trendStrength === 'STRONG_DECLINE' || regression.trendStrength === 'MODERATE_DECLINE') {
    summaryBrief += `Analytics highlight a mild declining slope of -₹${Math.abs(regression.slope).toFixed(0)}/day. `;
  }

  // Add critical stock alerts
  const criticalItems = recommendations.filter(r => r.status === 'CRITICAL_STOCKOUT' || r.status === 'LOW_STOCK');
  if (criticalItems.length > 0) {
    const topCrit = criticalItems[0];
    summaryBrief += `⚠️ Action Required: ${criticalItems.length} products require restocking. Review ${topCrit.productName} which has only ${topCrit.daysOfInventory.toFixed(1)} days of stock left. Recommended EOQ is ${topCrit.eoq} units.`;
  } else {
    summaryBrief += `✅ Stock levels are highly optimized, and cash flow exposure is minimal.`;
  }

  return {
    zScore,
    regression,
    abcAnalysis,
    recommendations,
    summaryBrief
  };
};
