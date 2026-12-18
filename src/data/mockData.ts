export interface Product {
  id: string;
  name: string;
  unit: string;
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
  category: 'Vegetables' | 'Fruits' | 'Grains' | 'Essentials' | 'Snacks' | 'Dairy' | 'Bakery' | 'PersonalCare' | 'Household' | 'BabyCare' | 'Meat' | 'Kitchenware' | 'Instant' | 'Sauces' | 'IceCream' | (string & {});
  subCategory?: 'all' | 'fruits' | 'leafy' | 'root' | 'salad' | 'herbs' | 'exotic' | 'fresh-cuts' | (string & {});
  categoryId?: string;
  subcategoryId?: string;
  image: string;
  rating: number;
  reviewsCount: number;
  inStock: boolean;
  isFeatured?: boolean;
  description: string;
  packSizes?: string[];
}

export interface ExactCategory {
  id: string;
  name: string;
  count: string;
  cardImage: string;
  prodImage: string;
  bgColor: string;
  arrowBg: string;
  filterKey: string;
}

export const EXACT_CATEGORIES: ExactCategory[] = [
  {
    id: 'exact-veg-fruits',
    name: 'Vegetables & Fruits',
    count: '120+ Items',
    cardImage: '/categories/vegetables_fruits_card.png',
    prodImage: '/categories/vegetables_fruits_prod.png',
    bgColor: 'bg-[#eaf8ee]',
    arrowBg: 'bg-emerald-100/80 text-emerald-800',
    filterKey: 'Vegetables'
  },
  {
    id: 'exact-rice-dal-grains',
    name: 'Rice, Dal & Grains',
    count: '80+ Items',
    cardImage: '/categories/rice_dal_grains_card.png',
    prodImage: '/categories/rice_dal_grains_prod.png',
    bgColor: 'bg-[#fbf4e8]',
    arrowBg: 'bg-amber-100/80 text-amber-800',
    filterKey: 'Grains'
  },
  {
    id: 'exact-cooking-essentials',
    name: 'Cooking Essentials',
    count: '150+ Items',
    cardImage: '/categories/cooking_essentials_card.png',
    prodImage: '/categories/cooking_essentials_prod.png',
    bgColor: 'bg-[#fdeef0]',
    arrowBg: 'bg-rose-100/80 text-rose-800',
    filterKey: 'Essentials'
  },
  {
    id: 'exact-snacks-beverages',
    name: 'Snacks & Beverages',
    count: '200+ Items',
    cardImage: '/categories/snacks_beverages_card.png',
    prodImage: '/categories/snacks_beverages_prod.png',
    bgColor: 'bg-[#eff0fc]',
    arrowBg: 'bg-indigo-100/80 text-indigo-800',
    filterKey: 'Snacks'
  },
  {
    id: 'exact-dairy-eggs',
    name: 'Dairy & Eggs',
    count: '60+ Items',
    cardImage: '/categories/dairy_eggs_card.png',
    prodImage: '/categories/dairy_eggs_prod.png',
    bgColor: 'bg-[#edf6fc]',
    arrowBg: 'bg-sky-100/80 text-sky-800',
    filterKey: 'Dairy'
  },
  {
    id: 'exact-bakery-breakfast',
    name: 'Bakery & Breakfast',
    count: '100+ Items',
    cardImage: '/categories/bakery_breakfast_card.png',
    prodImage: '/categories/bakery_breakfast_prod.png',
    bgColor: 'bg-[#fdf3ec]',
    arrowBg: 'bg-orange-100/80 text-orange-800',
    filterKey: 'Bakery'
  },
  {
    id: 'exact-personal-care',
    name: 'Personal Care',
    count: '120+ Items',
    cardImage: '/categories/personal_care_card.png',
    prodImage: '/categories/personal_care_prod.png',
    bgColor: 'bg-[#eaf7f2]',
    arrowBg: 'bg-teal-100/80 text-teal-800',
    filterKey: 'PersonalCare'
  },
  {
    id: 'exact-household-items',
    name: 'Household Items',
    count: '100+ Items',
    cardImage: '/categories/household_items_card.png',
    prodImage: '/categories/household_items_prod.png',
    bgColor: 'bg-[#fdf8eb]',
    arrowBg: 'bg-yellow-100/80 text-yellow-800',
    filterKey: 'Household'
  },
  {
    id: 'exact-baby-care',
    name: 'Baby Care',
    count: '80+ Items',
    cardImage: '/categories/baby_care_card.png',
    prodImage: '/categories/baby_care_prod.png',
    bgColor: 'bg-[#fdeff4]',
    arrowBg: 'bg-pink-100/80 text-pink-800',
    filterKey: 'PersonalCare'
  },
  {
    id: 'exact-health-wellness',
    name: 'Health & Wellness',
    count: '90+ Items',
    cardImage: '/categories/health_wellness_card.png',
    prodImage: '/categories/health_wellness_prod.png',
    bgColor: 'bg-[#eef8f1]',
    arrowBg: 'bg-emerald-100/80 text-emerald-800',
    filterKey: 'Essentials'
  }
];

export interface Category {
  id: string;
  name: string;
  iconBg: string;
  image: string;
  filterKey: 'all' | 'Vegetables' | 'Dairy' | 'Snacks' | 'Beverages' | 'Grains' | 'Essentials' | 'Bakery' | 'PersonalCare' | 'Household';
}

export const CATEGORIES: Category[] = EXACT_CATEGORIES.map(i => ({
  id: i.id,
  name: i.name,
  iconBg: i.bgColor,
  image: i.cardImage,
  filterKey: (i.filterKey as any) || 'all'
}));

export const INITIAL_PRODUCTS: Product[] = [];

export const DELIVERY_LOCATIONS = [
  { id: 'tikathali-main', name: 'Tikathali, Lalitpur', address: 'Ward 5, Mahalaxmi Municipality', isDefault: true, estTime: '30-45 mins' },
  { id: 'tikathali-chowk', name: 'Tikathali Chowk', address: 'Near Big Mart & Shiva Temple', isDefault: false, estTime: '25-40 mins' },
  { id: 'sanagaun', name: 'Sanagaun, Siddhipur', address: 'Mahalaxmi Ward 4', isDefault: false, estTime: '35-50 mins' },
  { id: 'imadol', name: 'Imadol, Krishna Mandir', address: 'Mahalaxmi Ward 1', isDefault: false, estTime: '30-45 mins' },
  { id: 'gwarko', name: 'Gwarko Ring Road', address: 'Near Flyover, Lalitpur', isDefault: false, estTime: '40-55 mins' },
  { id: 'lubhu', name: 'Lubhu Road', address: 'Mahalaxmi Ward 7', isDefault: false, estTime: '35-50 mins' }
];

export interface OrderItem {
  product: Product;
  quantity: number;
}

export type OrderStatus =
  | 'New'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Delivery'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Placed'
  | 'Packed';

export type PaymentMethod = 'COD' | 'eSewa' | 'Khalti' | 'Fonepay' | 'Bank Transfer';
export type PaymentStatus = 'Paid' | 'Pending' | 'Failed' | 'Refunded';

export interface OrderTimelineItem {
  status: string;
  timestamp: string;
  note?: string;
}

export interface DeliveryPerson {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  items: OrderItem[];
  subtotal: number;
  discount?: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  deliveryCoordinates?: { lat: number; lng: number };
  storeCoordinates?: { lat: number; lng: number };
  customerPhone: string;
  customerName: string;
  customerEmail?: string;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  status: OrderStatus;
  createdAt: string;
  riderName?: string;
  riderPhone?: string;
  deliveryPerson?: DeliveryPerson;
  cancellationReason?: string;
  orderTimeline?: OrderTimelineItem[];
  deliveryNotes?: string;
  assignedStore?: {
    storeId: string;
    storeName: string;
    storeAddress: string;
    distanceKm: number;
    isServiceable?: boolean;
    estimatedMinutes?: number;
  };
}

export const CATEGORY_PRODUCTS: Product[] = [];
export const ALL_PRODUCTS: Product[] = [];

export function getSimilarProducts(product: Product, count = 6): Product[] {
  return ALL_PRODUCTS
    .filter(p => p.id !== product.id && p.category === product.category)
    .slice(0, count);
}

export function getRecommendedProducts(product: Product, count = 6): Product[] {
  return ALL_PRODUCTS
    .filter(p => p.id !== product.id && p.category !== product.category && (p.rating >= 4.7 || p.isFeatured))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, count);
}
