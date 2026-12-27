import type { KvStore } from '@/storage/kv-store';
import { createStore, type ReadableStore } from './store';

export interface Cart {
  /** Será el id del pedido. Nace con el carrito para que un doble toque no cree dos. */
  draftId: string;
  customerId: string | null;
  quantities: Record<string, number>;
}

export class CartStore implements ReadableStore<Cart> {
  private readonly cart;
  private storageKey: string | null = null;

  constructor(
    private readonly kv: KvStore,
    private readonly newId: () => string,
  ) {
    this.cart = createStore<Cart>(this.emptyCart());
  }

  get = () => this.cart.get();
  subscribe = (listener: () => void) => this.cart.subscribe(listener);

  async openFor(userId: string | null): Promise<void> {
    this.storageKey = userId ? `cart:${userId}` : null;
    const saved = this.storageKey ? await this.kv.get<Cart>(this.storageKey) : null;
    this.cart.set(saved ?? this.emptyCart());
  }

  setCustomer(customerId: string): Promise<void> {
    return this.save({ ...this.get(), customerId });
  }

  setQuantity(productId: string, quantity: number): Promise<void> {
    const { [productId]: _, ...others } = this.get().quantities;
    return this.save({ ...this.get(), quantities: quantity > 0 ? { ...others, [productId]: quantity } : others });
  }

  clear(): Promise<void> {
    return this.save(this.emptyCart());
  }

  private emptyCart(): Cart {
    return { draftId: this.newId(), customerId: null, quantities: {} };
  }

  private async save(cart: Cart): Promise<void> {
    this.cart.set(cart);
    if (this.storageKey) await this.kv.set(this.storageKey, cart);
  }
}
