import { DeliveryPerson } from '../models/DeliveryPerson.js';
import { DeliveryZone } from '../models/DeliveryZone.js';
import { Order } from '../models/Order.js';
import mongoose from 'mongoose';
import { broadcastRealtimeEvent } from '../services/realtimeService.js';

// Initial pre-seeded delivery persons in Tikathali hub
const INITIAL_RIDERS_SEED = [];

// Initial delivery zones configured for local delivery
const INITIAL_ZONES_SEED = [
  {
    id: 'zone-1',
    name: 'Zone 1: Tikathali & Mahalaxmi Core',
    radiusKm: 2.0,
    baseFee: 0,
    freeDeliveryThreshold: 350,
    estimatedTime: '20-30 mins',
    isActive: true,
    areas: ['Tikathali Chowk', 'Ward 5', 'Pabitra Nagar', 'Water Tank Area', 'Shiva Mandir'],
    coordinates: { centerLat: 27.6588, centerLng: 85.3524 }
  },
  {
    id: 'zone-2',
    name: 'Zone 2: Imadol & Sanagaun Sector',
    radiusKm: 4.0,
    baseFee: 30,
    freeDeliveryThreshold: 500,
    estimatedTime: '30-45 mins',
    isActive: true,
    areas: ['Sanagaun', 'Siddhipur Road', 'Krishna Mandir Imadol', 'Bhatkeko Pool', 'Boje Pokhari'],
    coordinates: { centerLat: 27.6625, centerLng: 85.3480 }
  },
  {
    id: 'zone-3',
    name: 'Zone 3: Gwarko & Balkumari Ring Road',
    radiusKm: 6.0,
    baseFee: 50,
    freeDeliveryThreshold: 800,
    estimatedTime: '40-55 mins',
    isActive: true,
    areas: ['Gwarko Flyover', 'Balkumari Chowk', 'KMC Hospital Periphery', 'B & B Hospital Area'],
    coordinates: { centerLat: 27.6680, centerLng: 85.3390 }
  },
  {
    id: 'zone-4',
    name: 'Zone 4: Lubhu & Lamatar Foothills',
    radiusKm: 8.0,
    baseFee: 60,
    freeDeliveryThreshold: 1000,
    estimatedTime: '45-60 mins',
    isActive: true,
    areas: ['Lubhu Bus Park', 'Mahalaxmi Ward 7', 'Lamatar Turning', 'Govindpur'],
    coordinates: { centerLat: 27.6510, centerLng: 85.3720 }
  }
];

// Live dispatch orders with delivery status
const INITIAL_DELIVERY_ORDERS_SEED = [];

// Delivery history logs
const INITIAL_DELIVERY_HISTORY_SEED = [];

let memoryRiders = [...INITIAL_RIDERS_SEED];
let memoryZones = [...INITIAL_ZONES_SEED];
let memoryDeliveries = [...INITIAL_DELIVERY_ORDERS_SEED];
let memoryHistory = [...INITIAL_DELIVERY_HISTORY_SEED];

/**
 * @desc Get Delivery Dashboard stats, active deliveries, riders, and zones
 * @route GET /api/delivery/dashboard
 */
export const getDeliveryDashboard = async (req, res) => {
  try {
    // Sync active orders from MongoDB Order collection if connected
    let combinedDeliveries = [...memoryDeliveries];
    let dbDeliveredToday = 0;

    if (mongoose.connection.readyState === 1) {
      const dbOrders = await Order.find({}).sort({ createdAt: -1 }).lean();
      const todayStr = new Date().toDateString();

      dbOrders.forEach(o => {
        if (o.status === 'Delivered') {
          if (new Date(o.updatedAt || o.createdAt).toDateString() === todayStr) {
            dbDeliveredToday++;
          }
          return;
        }
        if (o.status === 'Cancelled') return;

        const existingIdx = combinedDeliveries.findIndex(
          d => d.orderNumber === o.orderNumber || d.id === o.orderId || d.id === String(o._id)
        );

        const mappedStatus =
          o.status === 'Out for Delivery'
            ? 'Out for Delivery'
            : o.riderName || o.deliveryPerson?.name
            ? 'Assigned'
            : 'Waiting';

        const mappedDelivery = {
          id: o.orderId || String(o._id),
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          deliveryAddress: o.deliveryAddress,
          zone: 'Zone 1: Tikathali & Mahalaxmi Core',
          itemsCount: Array.isArray(o.items) ? o.items.length : 1,
          total: o.total,
          deliveryFee: o.deliveryFee || 0,
          paymentMethod: o.paymentMethod,
          deliveryStatus: mappedStatus,
          assignedRiderId: o.deliveryPerson?.id,
          riderName: o.riderName || o.deliveryPerson?.name,
          riderPhone: o.riderPhone || o.deliveryPerson?.phone,
          createdAt: o.createdAt
        };

        if (existingIdx === -1) {
          combinedDeliveries.push(mappedDelivery);
        } else {
          combinedDeliveries[existingIdx] = { ...combinedDeliveries[existingIdx], ...mappedDelivery };
        }
      });
    }

    const pendingDeliveries = combinedDeliveries.filter(d => d.deliveryStatus === 'Waiting' || d.deliveryStatus === 'Assigned').length;
    const activeDeliveries = combinedDeliveries.filter(d => d.deliveryStatus === 'Picked Up' || d.deliveryStatus === 'Out for Delivery').length;
    const completedToday =
      memoryHistory.filter(h => {
        const isDelivered = h.deliveryStatus === 'Delivered';
        const isToday = new Date(h.deliveredAt).toDateString() === new Date().toDateString();
        return isDelivered && isToday;
      }).length + dbDeliveredToday;
    const availableRiders = memoryRiders.filter(r => r.status === 'Available').length;

    res.json({
      success: true,
      stats: {
        pendingDeliveries,
        activeDeliveries,
        completedToday,
        availableRiders,
        totalRiders: memoryRiders.length,
        totalZones: memoryZones.length
      },
      deliveries: combinedDeliveries,
      riders: memoryRiders,
      zones: memoryZones
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Get all delivery riders
 * @route GET /api/delivery/riders
 */
export const getDeliveryPersons = async (req, res) => {
  try {
    res.json({ success: true, data: memoryRiders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Add new delivery person
 * @route POST /api/delivery/riders
 */
export const createDeliveryPerson = async (req, res) => {
  try {
    const { name, phone, vehicle, avatar } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Name and phone are required' });
    }

    const newRider = {
      id: `rider-${Date.now()}`,
      name: name.trim(),
      phone: phone.trim(),
      vehicle: vehicle?.trim() || 'Motorcycle',
      avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      status: 'Available',
      rating: 5.0,
      currentAssignedOrders: [],
      completedDeliveries: 0,
      coordinates: { lat: 27.6588, lng: 85.3524, lastUpdated: new Date().toISOString() },
      createdAt: new Date().toISOString()
    };

    memoryRiders.push(newRider);
    res.status(201).json({ success: true, data: newRider, message: 'Rider added successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Update delivery person status or details
 * @route PATCH /api/delivery/riders/:id
 */
export const updateDeliveryPerson = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const riderIndex = memoryRiders.findIndex(r => r.id === id);
    if (riderIndex === -1) {
      return res.status(404).json({ success: false, message: 'Delivery person not found' });
    }

    memoryRiders[riderIndex] = { ...memoryRiders[riderIndex], ...updates };
    res.json({ success: true, data: memoryRiders[riderIndex] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Assign delivery person to an order
 * @route POST /api/delivery/assign
 */
export const assignDeliveryPerson = async (req, res) => {
  try {
    const { deliveryId, riderId } = req.body;

    const deliveryIndex = memoryDeliveries.findIndex(d => d.id === deliveryId || d.orderNumber === deliveryId);
    if (deliveryIndex === -1) {
      return res.status(404).json({ success: false, message: 'Delivery order not found' });
    }

    const rider = memoryRiders.find(r => r.id === riderId);
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Delivery person not found' });
    }

    const delivery = memoryDeliveries[deliveryIndex];
    delivery.assignedRiderId = rider.id;
    delivery.riderName = rider.name;
    delivery.riderPhone = rider.phone;
    delivery.deliveryStatus = 'Assigned';
    delivery.assignedAt = new Date().toISOString();

    // Update rider active orders and status
    if (!rider.currentAssignedOrders.includes(delivery.orderNumber)) {
      rider.currentAssignedOrders.push(delivery.orderNumber);
    }
    rider.status = 'On Delivery';

    delivery.pickupAddress = 'Aone Kirana Central Store, Tikathali Chowk, Lalitpur';
    delivery.pickupCoordinates = { lat: 27.6588, lng: 85.3524 };

    memoryDeliveries[deliveryIndex] = delivery;

    // Realtime notification broadcast to Customer, Store Dashboard, Rider App
    broadcastRealtimeEvent('DELIVERY_STATUS_CHANGED', {
      deliveryId: delivery.id,
      orderNumber: delivery.orderNumber,
      status: 'Assigned',
      delivery
    });

    res.json({
      success: true,
      message: `Assigned ${rider.name} to order #${delivery.orderNumber}`,
      data: delivery,
      rider
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Update order delivery status (Waiting -> Assigned -> Picked Up -> Out for Delivery -> Delivered / Failed)
 * @route PATCH /api/delivery/orders/:id/status
 */
export const updateDeliveryStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, failureReason } = req.body;

    const validStatuses = ['Waiting', 'Assigned', 'Picked Up', 'Out for Delivery', 'Delivered', 'Failed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status. Choose from: ${validStatuses.join(', ')}` });
    }

    const deliveryIndex = memoryDeliveries.findIndex(d => d.id === id || d.orderNumber === id);
    if (deliveryIndex === -1) {
      return res.status(404).json({ success: false, message: 'Delivery order not found' });
    }

    const delivery = memoryDeliveries[deliveryIndex];
    delivery.deliveryStatus = status;

    if (status === 'Picked Up') {
      delivery.pickedUpAt = new Date().toISOString();
    } else if (status === 'Delivered' || status === 'Failed') {
      delivery.completedAt = new Date().toISOString();

      // Log into delivery history
      const historyEntry = {
        id: `trip-${Date.now()}`,
        orderNumber: delivery.orderNumber,
        customerName: delivery.customerName,
        customerPhone: delivery.customerPhone,
        deliveryAddress: delivery.deliveryAddress,
        zone: delivery.zone,
        riderName: delivery.riderName || 'Unassigned',
        vehicle: 'Express Partner Bike',
        deliveryStatus: status,
        durationMins: Math.floor(20 + Math.random() * 25),
        deliveryFee: delivery.deliveryFee || 0,
        totalAmount: delivery.total,
        deliveredAt: new Date().toISOString(),
        failureReason: failureReason || ''
      };
      memoryHistory.unshift(historyEntry);

      // Free rider if completed
      if (delivery.assignedRiderId) {
        const rider = memoryRiders.find(r => r.id === delivery.assignedRiderId);
        if (rider) {
          rider.currentAssignedOrders = rider.currentAssignedOrders.filter(o => o !== delivery.orderNumber);
          if (status === 'Delivered') rider.completedDeliveries += 1;
          if (rider.currentAssignedOrders.length === 0) rider.status = 'Available';
        }
      }
    }

    delivery.pickupAddress = 'Aone Kirana Central Store, Tikathali Chowk, Lalitpur';
    delivery.pickupCoordinates = { lat: 27.6588, lng: 85.3524 };

    memoryDeliveries[deliveryIndex] = delivery;

    // Realtime notification broadcast to Customer, Store Dashboard, Rider App
    broadcastRealtimeEvent('DELIVERY_STATUS_CHANGED', {
      deliveryId: delivery.id,
      orderNumber: delivery.orderNumber,
      status: 'Assigned',
      delivery
    });

    res.json({
      success: true,
      message: `Delivery status updated to ${status}`,
      data: delivery
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Get Delivery History
 * @route GET /api/delivery/history
 */
export const getDeliveryHistory = async (req, res) => {
  try {
    res.json({ success: true, data: memoryHistory });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Get Delivery Zones
 * @route GET /api/delivery/zones
 */
export const getDeliveryZones = async (req, res) => {
  try {
    res.json({ success: true, data: memoryZones });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc Update Delivery Zone settings (radius, fee, free delivery threshold)
 * @route PUT /api/delivery/zones/:id
 */
export const updateDeliveryZone = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const zoneIndex = memoryZones.findIndex(z => z.id === id);
    if (zoneIndex === -1) {
      return res.status(404).json({ success: false, message: 'Delivery zone not found' });
    }

    memoryZones[zoneIndex] = { ...memoryZones[zoneIndex], ...updates };
    res.json({ success: true, data: memoryZones[zoneIndex], message: 'Zone settings updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
