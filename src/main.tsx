import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// One-time cleanup of previously cached dummy products, cart, riders, inventory, and delivery data from localStorage
if (typeof window !== 'undefined' && !localStorage.getItem('aone_dummy_data_purged_v4')) {
  localStorage.removeItem('aone_kirana_products');
  localStorage.removeItem('aone_kirana_cart_v2');
  localStorage.removeItem('aone_delivery_riders_v1');
  localStorage.removeItem('aone_inventory_items_v1');
  localStorage.removeItem('aone_inventory_transactions_v1');
  localStorage.removeItem('aone_delivery_orders_v1');
  localStorage.removeItem('aone_delivery_history_v1');
  localStorage.removeItem('aone_admin_jwt_token');
  localStorage.removeItem('aone_admin_user_data');
  localStorage.removeItem('aone_admin_is_authenticated');
  localStorage.setItem('aone_dummy_data_purged_v4', 'true');
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
