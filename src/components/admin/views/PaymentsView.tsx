import React from 'react';
import { CreditCard } from 'lucide-react';
import { useOrders } from '../../../context/OrderContext';

export const PaymentsView: React.FC = () => {
  const { orders } = useOrders();

  const activeOrders = orders.filter(o => o.status !== 'Cancelled');

  const esewaTotal = activeOrders
    .filter(o => o.paymentMethod === 'eSewa')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const fonepayTotal = activeOrders
    .filter(o => o.paymentMethod === 'Fonepay')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const khaltiTotal = activeOrders
    .filter(o => o.paymentMethod === 'Khalti')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const codPendingTotal = activeOrders
    .filter(o => o.paymentMethod === 'COD' && o.status !== 'Delivered' && o.paymentStatus !== 'Paid')
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const transactions = activeOrders.map(o => ({
    id: `txn-${o.id.slice(-6)}`,
    order: o.orderNumber,
    method: o.paymentMethod === 'COD' ? 'Cash on Delivery' : o.paymentMethod,
    amount: o.total,
    status:
      o.paymentMethod === 'COD' && o.status !== 'Delivered' && o.paymentStatus !== 'Paid'
        ? 'Pending Collection'
        : 'Settled',
    time: o.createdAt,
    ref: `${o.paymentMethod.toUpperCase()}-${o.orderNumber}`
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-brand-700" />
            <span>Payments & Gateway Settlements</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Live settlements across eSewa, Khalti, Fonepay, and COD</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold block">eSewa Received</span>
          <span className="text-xl font-black text-emerald-700 mt-1 block">Rs. {esewaTotal.toLocaleString()}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold block">Fonepay Received</span>
          <span className="text-xl font-black text-blue-700 mt-1 block">Rs. {fonepayTotal.toLocaleString()}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold block">Khalti Received</span>
          <span className="text-xl font-black text-purple-700 mt-1 block">Rs. {khaltiTotal.toLocaleString()}</span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-400 font-bold block">COD Pending</span>
          <span className="text-xl font-black text-amber-700 mt-1 block">Rs. {codPendingTotal.toLocaleString()}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs overflow-x-auto">
        {transactions.length === 0 ? (
          <div className="py-10 text-center text-slate-400">
            <CreditCard className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm font-semibold text-slate-600">No payment transactions yet</p>
            <p className="text-xs text-slate-400 mt-0.5">Live customer order payments will appear here.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="pb-3 pr-3 font-semibold">Txn ID</th>
                <th className="pb-3 px-3 font-semibold">Order</th>
                <th className="pb-3 px-3 font-semibold">Payment Gateway</th>
                <th className="pb-3 px-3 font-semibold text-right">Amount</th>
                <th className="pb-3 px-3 font-semibold text-center">Status</th>
                <th className="pb-3 pl-3 font-semibold text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {transactions.map(t => (
                <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 pr-3 font-bold text-slate-900 font-mono">{t.id}</td>
                  <td className="py-3 px-3 font-bold text-brand-800">#{t.order}</td>
                  <td className="py-3 px-3">
                    <span className="font-bold text-slate-800">{t.method}</span>
                    <span className="text-[10px] text-slate-400 block font-mono">{t.ref}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-black text-slate-900">
                    Rs. {t.amount}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      t.status === 'Settled' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                    }`}>
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-right text-slate-500 text-[11px]">{t.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
