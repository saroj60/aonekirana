import React, { useState } from 'react';
import { X, CheckCircle2, Clock, Phone, MapPin, Truck, Package, ShoppingBag, ShieldCheck, ChevronDown, ChevronUp, Bike, Sparkles, Map } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';
import { Order } from '../../data/mockData';
import { LiveDeliveryMap } from './LiveDeliveryMap';
import { GoogleDeliveryMap } from './GoogleDeliveryMap';

interface OrderTrackingModalProps {
  order: Order;
  onClose: () => void;
}

export const OrderTrackingModal: React.FC<OrderTrackingModalProps> = ({ order, onClose }) => {
  const { orders } = useOrders();
  const [isItemsExpanded, setIsItemsExpanded] = useState(false);
  const [forceOsmFallback, setForceOsmFallback] = useState(false);

  const hasGoogleMapsKey = Boolean(
    (typeof window !== 'undefined' && localStorage.getItem('aone_google_maps_api_key')) ||
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  );
  const useGoogleMap = hasGoogleMapsKey && !forceOsmFallback;

  // Always resolve the latest order state so real-time updates reflect immediately
  const liveOrder = orders.find(o => o.id === order.id) || order;

  const assignedRiderName = liveOrder.deliveryPerson?.name || liveOrder.riderName;
  const assignedRiderPhone = liveOrder.deliveryPerson?.phone || liveOrder.riderPhone;
  const isRiderTrackingLive =
    Boolean(assignedRiderName) && liveOrder.status === 'Out for Delivery';

  const steps: { title: string; desc: string; key: Order['status'] }[] = [
    { title: 'Order Placed', desc: 'Received at Aone Kirana Hub', key: 'Placed' },
    { title: 'Packed & Sorted', desc: 'Fresh groceries verified & packed', key: 'Packed' },
    { title: 'Out for Delivery', desc: 'Rider en route from Tikathali', key: 'Out for Delivery' },
    { title: 'Delivered', desc: 'Handed over safely at doorstep', key: 'Delivered' }
  ];

  const getStepIndex = (status: Order['status']) => {
    switch (status) {
      case 'Placed':
      case 'New':
      case 'Confirmed':
        return 0;
      case 'Packed':
      case 'Preparing':
      case 'Ready for Delivery':
        return 1;
      case 'Out for Delivery':
        return 2;
      case 'Delivered':
        return 3;
      default:
        return 0;
    }
  };

  const currentIdx = getStepIndex(liveOrder.status);

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center p-3 sm:p-4 bg-slate-900/80 backdrop-blur-md animate-fadeIn"
      style={{ zIndex: 1000 }}
    >
      <div className="w-full max-w-2xl bg-white rounded-3xl p-5 sm:p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pr-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-100 flex items-center justify-center text-brand-700 shadow-xs flex-shrink-0">
              <Truck className="w-6 h-6 text-brand-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-slate-900">
                  Live Order #{liveOrder.orderNumber}
                </h3>
                <span className="inline-flex items-center gap-1 bg-purple-100 text-brand-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3 text-brand-700" />
                  {isRiderTrackingLive ? 'GPS TRACKING' : 'REAL-TIME STATUS'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                {liveOrder.assignedStore ? `${liveOrder.assignedStore.storeName} (${liveOrder.assignedStore.distanceKm} km away) • Express Delivery` : 'Tikathali Central Store • Express Delivery in 20–35 Mins'}
              </p>
            </div>
          </div>

          {/* Live Status / Map Badge */}
          {isRiderTrackingLive ? (
            <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl text-[11px] font-bold self-start sm:self-auto shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              <span>{useGoogleMap ? 'Google Maps Live' : 'OpenStreetMap Live'}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-xl text-[11px] font-bold self-start sm:self-auto shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span>{liveOrder.status}</span>
            </div>
          )}
        </div>

        {/* 🗺️ LIVE GPS MAP (Only when assigned to rider & Out for Delivery) OR REAL-TIME PROCESS STATUS */}
        <div className="mb-5">
          {isRiderTrackingLive ? (
            useGoogleMap ? (
              <GoogleDeliveryMap
                order={liveOrder}
                onFallbackToOSM={() => setForceOsmFallback(true)}
              />
            ) : (
              <LiveDeliveryMap order={liveOrder} />
            )
          ) : liveOrder.status === 'Delivered' ? (
            <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 text-center shadow-xs">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-black text-slate-900">Order Delivered Safely!</h4>
              <p className="text-xs text-slate-600 mt-1">
                Delivered to <span className="font-semibold text-slate-800">{liveOrder.deliveryAddress}</span>
              </p>
              {assignedRiderName && (
                <p className="text-[11px] text-emerald-700 font-semibold mt-2">
                  Delivered by {assignedRiderName}
                </p>
              )}
            </div>
          ) : liveOrder.status === 'Cancelled' ? (
            <div className="rounded-3xl border border-red-200 bg-red-50/70 p-6 text-center">
              <h4 className="text-base font-black text-red-900">Order Cancelled</h4>
              <p className="text-xs text-red-700 mt-1">
                {liveOrder.cancellationReason || 'This order has been cancelled.'}
              </p>
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-purple-50/70 via-white to-slate-50 p-5 sm:p-6 shadow-xs">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-brand-700 text-white flex items-center justify-center shadow-md flex-shrink-0">
                  {currentIdx === 0 ? (
                    <Clock className="w-6 h-6 animate-pulse" />
                  ) : (
                    <ShoppingBag className="w-6 h-6 animate-bounce" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm sm:text-base font-black text-slate-900">
                      {currentIdx === 0
                        ? 'Order Received at Store'
                        : assignedRiderName
                        ? `Rider Assigned (${assignedRiderName}) • Preparing Dispatch`
                        : 'Packing & Quality Check in Progress'}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {currentIdx === 0
                      ? 'Your order has been received at Aone Kirana Hub. Our store team is verifying your items before packing.'
                      : assignedRiderName
                      ? `${assignedRiderName} has been assigned to your order and will pick it up from the store shortly.`
                      : 'Your fresh groceries are being packed and sorted. A delivery rider will be assigned shortly.'}
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-brand-800 bg-purple-100/70 border border-purple-200/80 rounded-xl px-3 py-2">
                    <MapPin className="w-3.5 h-3.5 text-brand-700 flex-shrink-0" />
                    <span>
                      Live GPS driver location will appear here automatically once a rider is assigned and out for delivery.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Single-Bar Animated Order Fulfillment Progress */}
        <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 sm:p-5 mb-4">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Order Fulfillment Progress
            </h4>
            <span
              className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                liveOrder.status === 'Cancelled'
                  ? 'bg-rose-100 text-rose-700'
                  : liveOrder.status === 'Delivered'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-purple-100 text-brand-800'
              }`}
            >
              {liveOrder.status === 'Cancelled'
                ? 'Cancelled'
                : `Step ${currentIdx + 1} of ${steps.length} • ${steps[currentIdx]?.title}`}
            </span>
          </div>

          {/* Horizontal Progress Track & Step Circles */}
          <div className="relative px-2 sm:px-4">
            {/* Base Track */}
            <div className="absolute top-4 sm:top-5 left-8 right-8 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              {/* Animated Active Fill */}
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out ${
                  liveOrder.status === 'Cancelled'
                    ? 'bg-rose-400'
                    : liveOrder.status === 'Delivered'
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-brand-700 via-purple-600 to-brand-500'
                }`}
                style={{
                  width:
                    liveOrder.status === 'Cancelled'
                      ? '0%'
                      : `${(currentIdx / (steps.length - 1)) * 100}%`
                }}
              />
            </div>

            {/* 4 Step Nodes */}
            <div className="relative z-10 grid grid-cols-4 gap-1">
              {steps.map((s, idx) => {
                const isCancelled = liveOrder.status === 'Cancelled';
                const isCompleted = !isCancelled && (idx < currentIdx || liveOrder.status === 'Delivered');
                const isCurrent = !isCancelled && idx === currentIdx && liveOrder.status !== 'Delivered';

                return (
                  <div key={s.key} className="flex flex-col items-center text-center">
                    <div className="relative">
                      {/* Pulsing Halo on Active Step */}
                      {isCurrent && (
                        <span className="absolute inset-0 rounded-full bg-brand-500/40 animate-ping" />
                      )}
                      <div
                        className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all duration-500 ${
                          isCancelled
                            ? 'bg-rose-50 border-2 border-rose-200 text-rose-400'
                            : isCompleted
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : isCurrent
                            ? 'bg-brand-700 text-white ring-4 ring-purple-200 shadow-md scale-105'
                            : 'bg-white border-2 border-slate-200 text-slate-400'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : idx === 0 ? (
                          <Clock className={`w-4 h-4 ${isCurrent ? 'animate-pulse' : ''}`} />
                        ) : idx === 1 ? (
                          <Package className={`w-4 h-4 ${isCurrent ? 'animate-bounce' : ''}`} />
                        ) : idx === 2 ? (
                          <Bike className={`w-4 h-4 ${isCurrent ? 'animate-pulse' : ''}`} />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                      </div>
                    </div>

                    <span
                      className={`mt-2 text-[10px] sm:text-[11px] font-bold leading-tight ${
                        isCurrent
                          ? 'text-brand-900'
                          : isCompleted
                          ? 'text-slate-800'
                          : 'text-slate-400'
                      }`}
                    >
                      {s.title}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Stage Description */}
          {liveOrder.status !== 'Cancelled' && (
            <p className="mt-3 pt-2.5 border-t border-slate-200/70 text-[11px] text-slate-600 text-center font-medium">
              {steps[currentIdx]?.desc}
            </p>
          )}
        </div>

        {/* Order Items Accordion / Summary */}
        <div className="border border-slate-200/90 rounded-2xl overflow-hidden bg-white shadow-2xs">
          <button
            type="button"
            onClick={() => setIsItemsExpanded(!isItemsExpanded)}
            className="w-full p-3.5 px-4 bg-slate-50 hover:bg-slate-100 flex items-center justify-between transition text-left"
          >
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-brand-700" />
              <span className="text-xs font-bold text-slate-800">
                Package Contents ({liveOrder.items.length} Items)
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <span>Rs. {liveOrder.total}</span>
              {isItemsExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </div>
          </button>

          {isItemsExpanded && (
            <div className="p-4 space-y-2 border-t border-slate-100 max-h-48 overflow-y-auto">
              {liveOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs text-slate-600">
                  <span className="truncate max-w-[260px]">
                    {item.quantity}x {item.product.name} ({item.product.unit})
                  </span>
                  <span className="font-semibold text-slate-900">
                    Rs. {item.product.price * item.quantity}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs font-extrabold text-slate-900">
                <span>Total Amount Paid ({liveOrder.paymentMethod}):</span>
                <span className="text-brand-700 font-black text-sm">Rs. {liveOrder.total}</span>
              </div>
            </div>
          )}
        </div>

        {/* Instant Support & Rider Contact Bar */}
        <div className="mt-4 p-3 bg-slate-50 border border-slate-200/90 rounded-2xl flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-brand-700 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-slate-800 block text-[11px]">Need help with this order?</span>
              <span className="text-[10px] text-slate-500">Tikathali Central Store Support</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {assignedRiderPhone && liveOrder.status !== 'Cancelled' && (
              <a
                href={`tel:${assignedRiderPhone}`}
                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-[11px] transition shadow-xs flex items-center gap-1"
              >
                <Phone className="w-3 h-3" />
                <span>Call Rider</span>
              </a>
            )}
            <a
              href="tel:9841234567"
              className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-xl text-[11px] transition"
            >
              Call Store
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
