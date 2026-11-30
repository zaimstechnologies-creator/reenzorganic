export type OrderItem = {
  productId: string;
  variantId: string;
  name: string;
  option: string;
  image: string;
  quantity: number;
  unitPriceCents: number;
};

export type OrderNotification = {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  items: OrderItem[];
  totalCents: number;
};

export type CheckoutLine = {
  variantId: string;
  quantity: number;
};

export type CheckoutDetails = {
  customerName: string;
  email: string;
  phone: string;
  address: string;
};
