export const orderStatuses = ["pending", "confirmed", "dispatched", "cancelled", "completed"] as const;
export type OrderStatus = (typeof orderStatuses)[number];

export function isOrderStatus(value: string): value is OrderStatus {
  return orderStatuses.some((status) => status === value);
}

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  dispatched: "Dispatched",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const paymentMethods = ["cod", "bank_transfer", "card"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const checkoutPaymentMethods = ["cod"] as const;
export type CheckoutPaymentMethod = (typeof checkoutPaymentMethods)[number];

export function isPaymentMethod(value: string): value is PaymentMethod {
  return paymentMethods.some((method) => method === value);
}

export function isCheckoutPaymentMethod(value: string): value is CheckoutPaymentMethod {
  return checkoutPaymentMethods.some((method) => method === value);
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  cod: "Cash on delivery (COD)",
  bank_transfer: "Bank transfer",
  card: "Card payment (not processed online)",
};

export type OrderItem = {
  productId: string;
  variantId: string;
  name: string;
  option: string;
  image: string;
  quantity: number;
  unitPriceCents: number;
};

export type CustomerOrder = {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  items: OrderItem[];
  totalCents: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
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
  paymentMethod: CheckoutPaymentMethod;
};
