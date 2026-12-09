import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Product } from "./types";

export interface CartLine {
  product: Product;
  quantity: number;
}

export interface CartPharmacy {
  id: string;
  name: string;
  delivery_fee: number;
  min_order: number;
}

interface CartState {
  pharmacy: CartPharmacy | null;
  lines: CartLine[];
  count: number;
  subtotal: number;
  /** Kthen false nëse shporta ka produkte nga një farmaci tjetër. */
  add: (pharmacy: CartPharmacy, product: Product) => boolean;
  setQuantity: (productId: string, quantity: number) => void;
  quantityOf: (productId: string) => number;
  clear: () => void;
}

const CartContext = createContext<CartState | null>(null);

// Një porosi = një farmaci. Shporta mban produkte vetëm nga një farmaci.
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [pharmacy, setPharmacy] = useState<CartPharmacy | null>(null);
  const [lines, setLines] = useState<CartLine[]>([]);

  const add = useCallback(
    (ph: CartPharmacy, product: Product) => {
      if (pharmacy && pharmacy.id !== ph.id && lines.length > 0) return false;
      setPharmacy(ph);
      setLines((prev) => {
        const existing = prev.find((l) => l.product.id === product.id);
        if (existing) {
          return prev.map((l) =>
            l.product.id === product.id ? { ...l, quantity: Math.min(l.quantity + 1, product.stock) } : l,
          );
        }
        return [...prev, { product, quantity: 1 }];
      });
      return true;
    },
    [pharmacy, lines.length],
  );

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setLines((prev) =>
      prev
        .map((l) => (l.product.id === productId ? { ...l, quantity: Math.min(quantity, l.product.stock) } : l))
        .filter((l) => l.quantity > 0),
    );
  }, []);

  const quantityOf = useCallback(
    (productId: string) => lines.find((l) => l.product.id === productId)?.quantity ?? 0,
    [lines],
  );

  const clear = useCallback(() => {
    setLines([]);
    setPharmacy(null);
  }, []);

  const value = useMemo<CartState>(
    () => ({
      pharmacy: lines.length ? pharmacy : null,
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: lines.reduce((s, l) => s + Number(l.product.price) * l.quantity, 0),
      add,
      setQuantity,
      quantityOf,
      clear,
    }),
    [pharmacy, lines, add, setQuantity, quantityOf, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart duhet përdorur brenda CartProvider");
  return ctx;
}
