"use client";

import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { clearCart, type CartLine } from "@/lib/cart";
import type { Product } from "@/lib/products";
import { isPaymentMethod, paymentMethodLabels, type PaymentMethod } from "@/lib/orders";
import { useCartState } from "@/components/use-cart-state";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function formatPrice(cents: number): string {
  return `Rs.${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

function getErrorMessage(value: unknown): string | null {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return null;
  }
  return typeof value.error === "string" ? value.error : null;
}

function getProductAndVariant(line: CartLine, products: Product[]) {
  const product = products.find((item) => item.id === line.productId);
  const variant = product?.variants.find((item) => item.id === line.variantId);
  return { product, variant };
}

type PlacedOrder = {
  id: string;
  totalCents: number;
  paymentMethod: PaymentMethod;
  notificationSent: boolean;
};

const paymentOptions: {
  value: PaymentMethod;
  title: string;
  description: string;
  Icon: LucideIcon;
  disabled?: boolean;
}[] = [
  {
    value: "cod",
    title: "Cash on delivery",
    description: "Pay the courier when your order arrives.",
    Icon: Truck,
  },
  {
    value: "card",
    title: "Card payment",
    description: "Online card checkout will be available soon.",
    Icon: CreditCard,
    disabled: true,
  },
];

const checkoutSteps = [
  { number: 1, title: "Cart", shortTitle: "Cart", href: "/cart" },
  { number: 2, title: "Details & payment", shortTitle: "Details" },
  { number: 3, title: "Confirmation", shortTitle: "Done" },
] as const;

function readPlacedOrder(value: unknown): PlacedOrder | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("order" in value) ||
    typeof value.order !== "object" ||
    value.order === null ||
    !("id" in value.order) ||
    typeof value.order.id !== "string" ||
    !("totalCents" in value.order) ||
    typeof value.order.totalCents !== "number" ||
    !Number.isSafeInteger(value.order.totalCents) ||
    value.order.totalCents < 0 ||
    !("paymentMethod" in value.order) ||
    typeof value.order.paymentMethod !== "string" ||
    !isPaymentMethod(value.order.paymentMethod) ||
    !("notificationSent" in value.order) ||
    typeof value.order.notificationSent !== "boolean"
  ) {
    return null;
  }
  return {
    id: value.order.id,
    totalCents: value.order.totalCents,
    paymentMethod: value.order.paymentMethod,
    notificationSent: value.order.notificationSent,
  };
}

export function CheckoutPage({ products }: { products: Product[] }) {
  const { lines, ready, error: cartError } = useCartState();
  const [submitting, setSubmitting] = useState(false);
  const [cartClearError, setCartClearError] = useState("");
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const resolvedLines = lines.map((line) => ({
    line,
    ...getProductAndVariant(line, products),
  }));
  const availableLines = resolvedLines.filter(
    (item): item is typeof item & { product: Product; variant: NonNullable<typeof item.variant> } =>
      Boolean(item.product && item.variant),
  );
  const subtotalCents = availableLines.reduce(
    (total, item) => total + item.variant.priceCents * item.line.quantity,
    0,
  );
  const itemCount = availableLines.reduce((total, item) => total + item.line.quantity, 0);
  const hasUnavailableLines = availableLines.length !== lines.length;

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setCartClearError("");

    const formData = new FormData(event.currentTarget);
    const payload = {
      name: String(formData.get("name") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      address: String(formData.get("address") ?? "").trim(),
      paymentMethod: String(formData.get("paymentMethod") ?? ""),
      items: availableLines.map(({ line }) => ({
        variantId: line.variantId,
        quantity: line.quantity,
      })),
    };

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(result) ?? "Your order could not be placed.");
      }

      const order = readPlacedOrder(result);
      if (!order) {
        throw new Error("The order was received, but its confirmation could not be read.");
      }

      setPlacedOrder(order);
      toast.success("Order placed", {
        description: order.notificationSent
          ? "Your order is saved and its details were emailed to the store."
          : "Your order is saved, but the store email notification could not be sent.",
      });
      try {
        clearCart();
      } catch (cause) {
        setCartClearError(
          cause instanceof Error
            ? cause.message
            : "Your order was placed, but this device could not clear the cart.",
        );
      }
    } catch (cause) {
      toast.error("Checkout failed", {
        description: cause instanceof Error ? cause.message : "Checkout could not be completed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-reenz-cream">
      <section className="py-7 sm:py-10 lg:py-12">
        <div className="mx-auto w-full max-w-[1480px] px-4 sm:px-6 lg:px-8">
          <header className="mb-7 flex flex-col gap-6 border-b border-reenz-border/70 pb-6 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <Link
                className="mb-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-reenz-green no-underline hover:text-reenz-forest focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-reenz-green"
                href="/cart"
              >
                <ArrowLeft aria-hidden="true" size={16} />
                Back to cart
              </Link>
              <h1 className="font-heading text-3xl leading-tight text-reenz-forest sm:text-4xl">
                Checkout
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-reenz-muted">
                Add your delivery details and choose how you would like to pay.
              </p>
            </div>

            <nav aria-label="Checkout progress" className="w-full xl:w-auto xl:pb-1">
              <ol className="m-0 flex w-full list-none items-center justify-between gap-1 p-0 sm:justify-start sm:gap-2 xl:w-auto">
                {checkoutSteps.map((step) => {
                  const isComplete =
                    placedOrder !== null || step.number < 2;
                  const isCurrent = placedOrder === null && step.number === 2;

                  return (
                    <li
                      aria-current={isCurrent ? "step" : undefined}
                      className={`flex min-w-0 items-center gap-2 text-xs font-medium sm:text-sm ${
                        isCurrent ? "text-reenz-forest" : "text-reenz-muted"
                      }`}
                      key={step.number}
                    >
                      {step.number > 1 && (
                        <span
                          aria-hidden="true"
                          className={`w-4 border-t sm:w-7 ${
                            isComplete ? "border-reenz-green" : "border-reenz-border"
                          }`}
                        />
                      )}
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs ${
                          isComplete
                            ? "border-reenz-green bg-reenz-green text-white"
                            : isCurrent
                              ? "border-reenz-green bg-reenz-sage text-reenz-forest"
                              : "border-reenz-border bg-reenz-paper text-reenz-muted"
                        }`}
                      >
                        {isComplete ? (
                          <CheckCircle2 aria-hidden="true" size={15} />
                        ) : (
                          step.number
                        )}
                      </span>
                      <span className="hidden whitespace-nowrap sm:inline">{step.title}</span>
                      <span className="whitespace-nowrap sm:hidden">{step.shortTitle}</span>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </header>

          {cartClearError && (
            <p
              className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              role="status"
            >
              {cartClearError}
            </p>
          )}

          {placedOrder ? (
            <Card className="mx-auto max-w-2xl gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-6 text-center shadow-sm sm:p-10">
              <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-reenz-sage text-reenz-green">
                <CheckCircle2 aria-hidden="true" size={27} />
              </div>
              <h2 className="font-heading text-3xl text-reenz-forest">Order received</h2>
              <CardDescription className="mx-auto mt-2 max-w-lg text-sm leading-6 text-reenz-muted">
                {placedOrder.notificationSent
                  ? "Your order is saved. Our team will follow up about delivery."
                  : "Your order is saved, but the store email notification could not be sent. Please contact the store to confirm your order."}
              </CardDescription>
              <p className="mt-5 text-sm text-reenz-muted">
                Order{" "}
                <strong className="font-semibold text-reenz-forest">
                  #{placedOrder.id.slice(0, 8)}
                </strong>
                <span aria-hidden="true"> · </span>
                Total{" "}
                <strong className="font-semibold text-reenz-forest">
                  {formatPrice(placedOrder.totalCents)}
                </strong>
              </p>
              <p className="mt-2 text-sm text-reenz-muted">
                Payment method: {paymentMethodLabels[placedOrder.paymentMethod]}.
              </p>
              <Button
                asChild
                className="mt-7 min-h-11 rounded-full bg-reenz-green px-5 text-white hover:bg-reenz-forest"
              >
                <Link href="/catalog">
                  Continue shopping <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </Button>
            </Card>
          ) : !ready ? (
            <Card className="gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-6 shadow-sm" role="status">
              <CardDescription className="text-sm text-reenz-muted">
                Loading your order…
              </CardDescription>
            </Card>
          ) : cartError ? (
            <Card className="gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-6 shadow-sm">
              <p className="mb-4 text-sm text-red-700" role="alert">{cartError}</p>
              <Link
                className="font-semibold text-reenz-green underline underline-offset-4"
                href="/cart"
              >
                Return to your cart
              </Link>
            </Card>
          ) : !lines.length ? (
            <Card className="gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-6 shadow-sm">
              <p className="mb-4 text-sm text-reenz-muted">
                Your cart is empty. Add products before checking out.
              </p>
              <Link
                className="font-semibold text-reenz-green underline underline-offset-4"
                href="/catalog"
              >
                Browse products
              </Link>
            </Card>
          ) : hasUnavailableLines ? (
            <Card className="gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-6 shadow-sm">
              <p className="mb-4 text-sm text-reenz-muted">
                A product option in your cart is no longer available. Remove it from your cart
                before placing the order.
              </p>
              <Link
                className="font-semibold text-reenz-green underline underline-offset-4"
                href="/cart"
              >
                Review your cart
              </Link>
            </Card>
          ) : (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.85fr)] lg:gap-7">
              <Card className="gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-5 shadow-sm sm:p-7">
                <CardHeader className="mb-6 px-0 pt-0">
                  <h2 className="font-heading text-2xl text-reenz-forest sm:text-3xl">
                    Delivery details
                  </h2>
                  <CardDescription className="mt-2 text-sm leading-6 text-reenz-muted">
                    We’ll use these details to prepare and confirm your order.
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-0 pb-0">
                  <form
                    className="grid gap-6"
                    id="checkout-order-form"
                    onSubmit={submitOrder}
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label className="text-sm font-semibold text-reenz-forest" htmlFor="checkout-name">
                          Full name
                        </Label>
                        <Input
                          autoComplete="name"
                          className="h-12 rounded-xl border-reenz-border bg-white px-4 text-sm focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf/20"
                          id="checkout-name"
                          maxLength={100}
                          minLength={2}
                          name="name"
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-sm font-semibold text-reenz-forest" htmlFor="checkout-email">
                          Email address
                        </Label>
                        <Input
                          autoComplete="email"
                          className="h-12 rounded-xl border-reenz-border bg-white px-4 text-sm focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf/20"
                          id="checkout-email"
                          maxLength={254}
                          name="email"
                          required
                          type="email"
                        />
                      </div>
                      <div className="grid gap-2 sm:col-span-2">
                        <Label className="text-sm font-semibold text-reenz-forest" htmlFor="checkout-phone">
                          Phone number <span className="font-normal text-reenz-muted">(optional)</span>
                        </Label>
                        <Input
                          autoComplete="tel"
                          className="h-12 rounded-xl border-reenz-border bg-white px-4 text-sm focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf/20"
                          id="checkout-phone"
                          maxLength={30}
                          name="phone"
                          type="tel"
                        />
                      </div>
                      <div className="grid gap-2 sm:col-span-2">
                        <Label className="text-sm font-semibold text-reenz-forest" htmlFor="checkout-address">
                          Delivery address
                        </Label>
                        <Textarea
                          autoComplete="street-address"
                          className="min-h-24 resize-y rounded-xl border-reenz-border bg-white px-4 py-3 text-sm focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf/20"
                          id="checkout-address"
                          maxLength={500}
                          minLength={5}
                          name="address"
                          required
                          rows={3}
                        />
                      </div>
                    </div>

                    <fieldset className="grid min-w-0 gap-3 border-t border-reenz-border pt-6">
                      <legend className="mb-1 p-0 font-heading text-xl text-reenz-forest">
                        Payment method
                      </legend>
                      {paymentOptions.map(({ value, title, description, Icon, disabled }) => (
                        <label
                          aria-disabled={disabled || undefined}
                          className={`group relative flex items-start gap-3 rounded-xl border border-reenz-border p-4 transition-colors ${
                            disabled
                              ? "cursor-not-allowed bg-reenz-cream/60 opacity-75"
                              : "cursor-pointer bg-white hover:border-reenz-leaf/70 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-reenz-green"
                          } has-[:checked]:border-reenz-green has-[:checked]:bg-reenz-sage/40`}
                          key={value}
                        >
                          <input
                            className="peer sr-only"
                            defaultChecked={value === "cod"}
                            disabled={disabled}
                            name="paymentMethod"
                            required={!disabled}
                            type="radio"
                            value={value}
                          />
                          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-reenz-cream text-reenz-green">
                            <Icon aria-hidden="true" size={19} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-reenz-forest">
                              {title}
                            </span>
                            <span className="mt-1 block text-xs leading-5 text-reenz-muted">
                              {description}
                            </span>
                          </span>
                          {disabled && (
                            <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-reenz-muted">
                              Coming soon
                            </span>
                          )}
                          <CheckCircle2
                            aria-hidden="true"
                            className="hidden shrink-0 text-reenz-green peer-checked:block"
                            size={18}
                          />
                        </label>
                      ))}
                    </fieldset>
                    <p className="-mt-3 text-xs leading-5 text-reenz-muted">
                      Your cash-on-delivery order details will be emailed to our store. Card
                      checkout will be enabled once the payment provider is connected.
                    </p>
                  </form>
                </CardContent>
              </Card>

              <aside aria-labelledby="order-summary-title" className="lg:sticky lg:top-24">
                <Card className="gap-0 rounded-2xl border-reenz-border bg-reenz-paper p-5 shadow-sm sm:p-6">
                  <CardHeader className="mb-5 px-0 pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2
                          className="font-heading text-2xl text-reenz-forest"
                          id="order-summary-title"
                        >
                          Your order
                        </h2>
                        <CardDescription className="mt-1 text-sm text-reenz-muted">
                          {itemCount} {itemCount === 1 ? "item" : "items"}
                        </CardDescription>
                      </div>
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-reenz-sage text-sm font-semibold text-reenz-forest">
                        {itemCount}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="px-0 pb-0">
                    <ul className="m-0 grid list-none gap-4 border-b border-reenz-border p-0 pb-5">
                      {availableLines.map(({ line, product, variant }) => (
                        <li
                          className="flex items-center gap-3"
                          key={`${line.productId}:${line.variantId}`}
                        >
                          <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-reenz-cream">
                            {product.image ? (
                              <Image
                                alt={product.alt}
                                className="object-cover"
                                fill
                                sizes="64px"
                                src={product.image}
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="grid size-full place-items-center text-xs text-reenz-muted"
                              >
                                Item
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-semibold leading-5 text-reenz-forest">
                              {product.name.replace(/^(?:REENZ\s+|Imperial\s+)/i, "")}
                            </p>
                            <p className="mt-1 text-xs text-reenz-muted">
                              {variant.title} <span aria-hidden="true">·</span> Qty {line.quantity}
                            </p>
                          </div>
                          <strong className="shrink-0 text-sm font-semibold text-reenz-forest">
                            {formatPrice(variant.priceCents * line.quantity)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                    <div className="grid gap-3 border-b border-reenz-border py-5 text-sm">
                      <div className="flex items-center justify-between text-reenz-muted">
                        <span>Subtotal</span>
                        <span className="font-medium text-reenz-forest">
                          {formatPrice(subtotalCents)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-end justify-between gap-3 py-5">
                      <div>
                        <p className="font-semibold text-reenz-forest">Total</p>
                        <p className="mt-1 text-xs text-reenz-muted">Product total</p>
                      </div>
                      <strong className="font-heading text-2xl text-reenz-green">
                        {formatPrice(subtotalCents)}
                      </strong>
                    </div>
                    <Button
                      className="h-12 w-full justify-between rounded-full bg-reenz-green px-5 text-sm font-semibold text-white hover:bg-reenz-forest"
                      disabled={submitting}
                      form="checkout-order-form"
                      type="submit"
                    >
                      <span>{submitting ? "Placing order…" : "Place COD order"}</span>
                      {!submitting && (
                        <span className="flex items-center gap-2">
                          {formatPrice(subtotalCents)}
                          <ArrowRight aria-hidden="true" size={17} />
                        </span>
                      )}
                    </Button>
                    <p className="mt-4 text-center text-xs leading-5 text-reenz-muted">
                      We’ll email your order details to the store and follow up to confirm delivery.
                    </p>
                  </CardContent>
                </Card>
              </aside>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
