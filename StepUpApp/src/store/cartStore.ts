import { create } from 'zustand';
import { api } from '../lib/api';
import type { AppliedCoupon, CartItem } from '../types/api';

interface CartState {
  cartId: string | null;
  items: CartItem[];
  subtotal: number;
  isLoading: boolean;
  fetchCart: () => Promise<void>;
  addItem: (productId: string, variantId: string, quantity?: number) => Promise<void>;
  updateQuantity: (cartItemId: string, quantity: number) => Promise<void>;
  removeItem: (cartItemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<AppliedCoupon>;
  resetLocal: () => void;
}

function computeSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
}

export const useCartStore = create<CartState>((set) => ({
  cartId: null,
  items: [],
  subtotal: 0,
  isLoading: false,

  fetchCart: async () => {
    set({ isLoading: true });
    try {
      const res = await api.get<{
        success: boolean;
        data: { cartId: string; items: CartItem[]; subtotal: number };
      }>('/cart');
      const items = res.data.data.items || [];
      set({
        cartId: res.data.data.cartId,
        items,
        subtotal: Number(res.data.data.subtotal ?? computeSubtotal(items)),
      });
    } finally {
      set({ isLoading: false });
    }
  },

  addItem: async (productId, variantId, quantity = 1) => {
    const res = await api.post<{ success: boolean; data: CartItem[] }>('/cart/items', {
      product_id: productId,
      variant_id: variantId,
      quantity,
    });
    const items = res.data.data || [];
    set({ items, subtotal: computeSubtotal(items) });
  },

  updateQuantity: async (cartItemId, quantity) => {
    const res = await api.patch<{ success: boolean; data: CartItem[] }>(`/cart/items/${cartItemId}`, {
      quantity,
    });
    const items = res.data.data || [];
    set({ items, subtotal: computeSubtotal(items) });
  },

  removeItem: async (cartItemId) => {
    const res = await api.delete<{ success: boolean; data: CartItem[] }>(`/cart/items/${cartItemId}`);
    const items = res.data.data || [];
    set({ items, subtotal: computeSubtotal(items) });
  },

  clearCart: async () => {
    await api.delete('/cart');
    set({ items: [], subtotal: 0 });
  },

  applyCoupon: async (code) => {
    const res = await api.post<{ success: boolean; data: AppliedCoupon }>('/cart/apply-coupon', {
      code: code.trim().toUpperCase(),
    });
    return res.data.data;
  },

  resetLocal: () => {
    set({ cartId: null, items: [], subtotal: 0 });
  },
}));
