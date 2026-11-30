import React from 'react';
import { Heart, Plus, Minus, Clock, Star } from 'lucide-react';
import { Product } from '../../data/mockData';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';

interface ProductCardProps {
  product: Product;
  onOpenDetails?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onOpenDetails }) => {
  const { addToCart, updateQuantity, getItemQuantity } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();

  const qty = getItemQuantity(product.id);
  const isLiked = isWishlisted(product.id);
  const isOutOfStock = product.inStock === false;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/85 p-2 sm:p-3 shadow-2xs hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col justify-between relative group overflow-hidden">
      {/* Product Image Stage with Floating Badges */}
      <div
        className="relative w-full h-24 sm:h-36 flex items-center justify-center cursor-pointer rounded-xl bg-slate-50/80 p-2 pt-5 sm:p-2.5 overflow-hidden"
        onClick={() => onOpenDetails?.(product)}
      >
        {/* Blinkit-style Top-Left Discount Ribbon */}
        {product.discountPercentage ? (
          <span className="absolute top-0 left-2 z-10 bg-blue-600 text-white text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 sm:py-1 rounded-b-md leading-none tracking-tight shadow-xs">
            {product.discountPercentage}%
            <span className="block text-[7px] sm:text-[8px] font-bold opacity-90 mt-0.5">OFF</span>
          </span>
        ) : null}

        {/* Floating Top-Right Wishlist Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className="absolute top-1.5 right-1.5 z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/90 backdrop-blur-xs border border-slate-200/70 hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition active:scale-90 shadow-2xs"
          aria-label="Wishlist"
        >
          <Heart
            className={`w-3.5 h-3.5 transition-colors ${
              isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
            }`}
          />
        </button>

        <img
          src={product.image}
          alt={product.name}
          className={`w-full h-full max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300 ${
            isOutOfStock ? 'opacity-50 grayscale' : ''
          }`}
          loading="lazy"
        />

        {isOutOfStock && (
          <span className="absolute inset-x-2 bottom-2 text-center bg-slate-900/75 text-white text-[10px] font-bold py-0.5 rounded-md">
            Out of Stock
          </span>
        )}
      </div>

      {/* Delivery ETA & Rating Row */}
      <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded">
          <Clock className="w-2.5 h-2.5 text-slate-500" />
          <span>30 MINS</span>
        </span>
        {product.rating ? (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-600 shrink-0">
            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
            <span>{product.rating.toFixed(1)}</span>
          </span>
        ) : null}
      </div>

      {/* Product Title & Unit */}
      <div className="mt-1 sm:mt-1.5 cursor-pointer flex-1" onClick={() => onOpenDetails?.(product)}>
        <h4
          className="text-[11px] sm:text-[13px] font-bold text-slate-900 leading-snug line-clamp-2 min-h-[1.85rem] sm:min-h-[2.25rem]"
          title={product.name}
        >
          {product.name}
        </h4>
        <p className="text-[10px] sm:text-[11px] text-slate-500 font-medium mt-0.5 truncate">{product.unit}</p>
      </div>

      {/* Bottom Row: Stacked on mobile so price is never hidden; side-by-side on sm+ */}
      <div className="mt-2 pt-1.5 sm:pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
        <div className="flex items-baseline sm:flex-col gap-1.5 sm:gap-0 leading-tight min-w-0">
          <span className="text-xs sm:text-sm font-black text-slate-900 whitespace-nowrap">
            Rs. {product.price}
          </span>
          {product.originalPrice && product.originalPrice > product.price ? (
            <span className="text-[10px] text-slate-400 line-through whitespace-nowrap">
              Rs. {product.originalPrice}
            </span>
          ) : null}
        </div>

        {/* Purple Outlined ADD Button or Solid Stepper */}
        {isOutOfStock ? (
          <button
            disabled
            className="w-full sm:w-auto px-2.5 py-1.5 bg-slate-100 text-slate-400 border border-slate-200 rounded-lg text-[10px] font-bold uppercase cursor-not-allowed shrink-0"
          >
            Sold Out
          </button>
        ) : qty === 0 ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              addToCart(product);
            }}
            className="w-full sm:w-auto px-3 sm:px-4 py-1.5 bg-brand-50 hover:bg-brand-700 text-brand-700 hover:text-white border border-brand-700 rounded-lg text-[11px] sm:text-xs font-extrabold uppercase tracking-wide active:scale-95 transition-all shrink-0 shadow-2xs"
          >
            Add
          </button>
        ) : (
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:w-auto flex items-center justify-between bg-brand-700 text-white rounded-lg p-0.5 shadow-xs shrink-0 sm:min-w-[80px]"
          >
            <button
              onClick={() => updateQuantity(product.id, -1)}
              className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-brand-800 active:scale-90 transition text-white"
              aria-label="Decrease quantity"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-[11px] sm:text-xs font-extrabold px-1">{qty}</span>
            <button
              onClick={() => updateQuantity(product.id, 1)}
              className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-brand-800 active:scale-90 transition text-white"
              aria-label="Increase quantity"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
