import { Product, Order } from '../data/mockData';

export interface DashboardStats {
  todayOrders: number;
  todayOrdersChange: number; // percentage e.g. +12.5
  todaySales: number;
  todaySalesChange: number; // e.g. +8.2
  totalCustomers: number;
  totalCustomersChange: number; // e.g. +5.4
  lowStockProducts: number;
  lowStockChange: number; // e.g. -2.0
  pendingDeliveries: number;
  pendingDeliveriesChange: number;
  cancelledOrders: number;
  cancelledOrdersChange: number;
}

export type SalesPeriod = 'today' | '7days' | '30days' | '12months';

export interface SalesDataPoint {
  label: string;
  revenue: number;
  orders: number;
}

export interface OrderStatusSummary {
  status: 'New' | 'Confirmed' | 'Preparing' | 'Ready' | 'Out for Delivery' | 'Delivered' | 'Cancelled';
  count: number;
  percentage: number;
  color: string;
}

export interface TopProductItem {
  id: string;
  name: string;
  category: string;
  image: string;
  unitsSold: number;
  revenue: number;
  stock: number;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
}

export interface LowStockItem {
  id: string;
  name: string;
  image: string;
  category: string;
  currentStock: number;
  minStock: number;
  status: 'Critical' | 'Low Stock';
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  status: 'Active' | 'Inactive';
}

export interface AdminRider {
  id: string;
  name: string;
  phone: string;
  activeOrders: number;
  status: 'Available' | 'On Delivery' | 'Off Duty';
  rating: number;
  vehicle: string;
}

export interface CouponItem {
  id: string;
  code: string;
  discountPercentage: number;
  minOrder: number;
  validUntil: string;
  usageCount: number;
  isActive: boolean;
}

// REST API Base URL (configured for future Express / Node.js backend)
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Admin Service:
 * Handles REST API communication with the backend.
 * Falls back gracefully to initial structured mock data if the backend is not yet connected.
 */
class AdminService {
  // 1. Dashboard Summary Statistics
  async getDashboardStats(orders: Order[] = [], products: Product[] = []): Promise<DashboardStats> {
    try {
      // In production with Express backend:
      // const res = await fetch(`${API_BASE_URL}/admin/stats`, {
      //   headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      // });
      // if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Backend REST API not reachable, using local calculations:', e);
    }

    const activeOrders = orders.filter(o => o.status !== 'Cancelled');
    const todaySales = activeOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const todayOrdersCount = orders.length;
    const uniqueCustomers = new Set(
      orders.map(o => o.customerPhone || o.customerName).filter(Boolean)
    ).size;
    const lowStockCount = products.filter(p => !p.inStock).length;

    return {
      todayOrders: todayOrdersCount,
      todayOrdersChange: 0,
      todaySales,
      todaySalesChange: 0,
      totalCustomers: uniqueCustomers,
      totalCustomersChange: 0,
      lowStockProducts: lowStockCount,
      lowStockChange: 0,
      pendingDeliveries: orders.filter(o => o.status !== 'Delivered' && o.status !== 'Cancelled').length,
      pendingDeliveriesChange: 0,
      cancelledOrders: orders.filter(o => o.status === 'Cancelled').length,
      cancelledOrdersChange: 0
    };
  }

  // 2. Sales Chart Analytics
  async getSalesData(period: SalesPeriod): Promise<SalesDataPoint[]> {
    try {
      // const res = await fetch(`${API_BASE_URL}/admin/sales?period=${period}`);
      // if (res.ok) return await res.json();
    } catch (e) {
      console.warn(e);
    }

    if (period === 'today') {
      return [
        { label: '6 AM', revenue: 0, orders: 0 },
        { label: '8 AM', revenue: 0, orders: 0 },
        { label: '10 AM', revenue: 0, orders: 0 },
        { label: '12 PM', revenue: 0, orders: 0 },
        { label: '2 PM', revenue: 0, orders: 0 },
        { label: '4 PM', revenue: 0, orders: 0 },
        { label: '6 PM', revenue: 0, orders: 0 },
        { label: '8 PM', revenue: 0, orders: 0 },
        { label: '10 PM', revenue: 0, orders: 0 }
      ];
    }

    if (period === '7days') {
      return [
        { label: 'Mon', revenue: 0, orders: 0 },
        { label: 'Tue', revenue: 0, orders: 0 },
        { label: 'Wed', revenue: 0, orders: 0 },
        { label: 'Thu', revenue: 0, orders: 0 },
        { label: 'Fri', revenue: 0, orders: 0 },
        { label: 'Sat', revenue: 0, orders: 0 },
        { label: 'Sun', revenue: 0, orders: 0 }
      ];
    }

    if (period === '30days') {
      return [
        { label: 'Week 1', revenue: 0, orders: 0 },
        { label: 'Week 2', revenue: 0, orders: 0 },
        { label: 'Week 3', revenue: 0, orders: 0 },
        { label: 'Week 4', revenue: 0, orders: 0 }
      ];
    }

    // 12 months
    return [
      { label: 'Jan', revenue: 0, orders: 0 },
      { label: 'Feb', revenue: 0, orders: 0 },
      { label: 'Mar', revenue: 0, orders: 0 },
      { label: 'Apr', revenue: 0, orders: 0 },
      { label: 'May', revenue: 0, orders: 0 },
      { label: 'Jun', revenue: 0, orders: 0 },
      { label: 'Jul', revenue: 0, orders: 0 },
      { label: 'Aug', revenue: 0, orders: 0 },
      { label: 'Sep', revenue: 0, orders: 0 },
      { label: 'Oct', revenue: 0, orders: 0 },
      { label: 'Nov', revenue: 0, orders: 0 },
      { label: 'Dec', revenue: 0, orders: 0 }
    ];
  }

  // 3. Order Status Breakdown
  async getOrderStatusSummary(orders: Order[] = []): Promise<OrderStatusSummary[]> {
    const distribution: Record<string, number> = {
      'New': 0,
      'Confirmed': 0,
      'Preparing': 0,
      'Ready': 0,
      'Out for Delivery': 0,
      'Delivered': 0,
      'Cancelled': 0
    };

    // Count live order statuses
    orders.forEach(o => {
      const st = o.status === 'Placed' ? 'New' : o.status === 'Packed' ? 'Ready' : o.status;
      if (distribution[st] !== undefined) {
        distribution[st]++;
      }
    });

    const total = Object.values(distribution).reduce((a, b) => a + b, 0);

    const colors: Record<string, string> = {
      'New': 'bg-blue-500 text-white',
      'Confirmed': 'bg-indigo-500 text-white',
      'Preparing': 'bg-amber-500 text-white',
      'Ready': 'bg-teal-500 text-white',
      'Out for Delivery': 'bg-orange-500 text-white',
      'Delivered': 'bg-emerald-600 text-white',
      'Cancelled': 'bg-rose-500 text-white'
    };

    return Object.entries(distribution).map(([status, count]) => ({
      status: status as any,
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      color: colors[status] || 'bg-slate-500 text-white'
    }));
  }

  // 4. Top Selling Products
  async getTopProducts(): Promise<TopProductItem[]> {
    return [];
  }

  // 5. Low Stock Products with Interactive Updates
  async getLowStockProducts(): Promise<LowStockItem[]> {
    return [];
  }

  // 6. Customers List
  async getCustomers(): Promise<AdminCustomer[]> {
    return [];
  }

  // 7. Delivery Riders
  async getRiders(): Promise<AdminRider[]> {
    try {
      const raw = localStorage.getItem('aone_delivery_riders_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((r: any) => ({
            id: r.id,
            name: r.name,
            phone: r.phone,
            activeOrders: Array.isArray(r.currentAssignedOrders) ? r.currentAssignedOrders.length : 0,
            status: r.status || 'Available',
            rating: r.rating || 5.0,
            vehicle: r.vehicle || ''
          }));
        }
      }
    } catch (e) {
      console.error(e);
    }
    return [];
  }

  // 8. Offers & Coupons
  async getCoupons(): Promise<CouponItem[]> {
    return [
      { id: 'cp-1', code: 'AONE10', discountPercentage: 10, minOrder: 500, validUntil: '31 Oct 2026', usageCount: 142, isActive: true },
      { id: 'cp-2', code: 'TIKATHALI50', discountPercentage: 15, minOrder: 1000, validUntil: '15 Nov 2026', usageCount: 89, isActive: true },
      { id: 'cp-3', code: 'FREESHIP', discountPercentage: 100, minOrder: 700, validUntil: '31 Dec 2026', usageCount: 312, isActive: true },
      { id: 'cp-4', code: 'FESTIVE20', discountPercentage: 20, minOrder: 1500, validUntil: '20 Oct 2026', usageCount: 45, isActive: false }
    ];
  }
}

export const adminService = new AdminService();
