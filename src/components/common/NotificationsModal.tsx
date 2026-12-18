import React from 'react';
import { X, Bell, ShoppingBag } from 'lucide-react';
import { useOrders } from '../../context/OrderContext';
import { useAuth } from '../../context/AuthContext';

export const NotificationsModal: React.FC = () => {
  const { isNotificationsOpen, setIsNotificationsOpen, orders } = useOrders();
  const { user, profile } = useAuth();

  if (!isNotificationsOpen) return null;

  const activePhone = (profile?.phone || localStorage.getItem('aone_customer_phone') || '')
    .replace(/\D/g, '')
    .slice(-10);

  const userOrders = orders.filter(o => {
    if (user?.id && (o as any).userId === user.id) return true;
    const orderPhone = (o.customerPhone || '').replace(/\D/g, '').slice(-10);
    return Boolean(activePhone && orderPhone && activePhone === orderPhone);
  });

  return (
    <div className="fixed inset-0 z-modal flex items-start sm:items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn" style={{ zIndex: 1000 }}>
      <div className="w-full sm:max-w-md bg-white rounded-2xl p-5 shadow-2xl mt-12 sm:mt-0 transition-all">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-brand-50 flex items-center justify-center text-brand-700">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Notifications</h3>
              <p className="text-xs text-slate-500">Updates & Store Announcements</p>
            </div>
          </div>
          <button
            onClick={() => setIsNotificationsOpen(false)}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 max-h-[360px] overflow-y-auto">
          {userOrders.length > 0 ? (
            userOrders.slice(0, 5).map(o => (
              <div key={o.id} className="p-3 bg-brand-50/60 border border-brand-200 rounded-xl flex gap-3">
                <div className="w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center flex-shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div className="text-xs flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-brand-900">Order {o.orderNumber} Status</span>
                    <span className="text-[10px] text-slate-400">Live</span>
                  </div>
                  <p className="text-slate-600 mt-0.5">
                    Your grocery delivery is currently <span className="font-semibold text-brand-700">{o.status}</span>.
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400">
              <Bell className="w-7 h-7 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-semibold text-slate-600">No notifications yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Order updates will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
