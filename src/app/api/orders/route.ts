import { NextResponse } from "next/server";
import { prepareOrderNotification } from "@/lib/database";
import type { CheckoutDetails, CheckoutLine } from "@/lib/orders";
import { isSameOriginRequest } from "@/lib/admin-auth";
import { sendOrderNotification } from "@/lib/order-notifications";

type CheckoutRequest = Omit<CheckoutDetails, "customerName"> & {
  name: string;
  items: CheckoutLine[];
};

function isCheckoutRequest(value: unknown): value is CheckoutRequest {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const body = value as Record<string, unknown>;
  if (
    typeof body.name !== "string" ||
    body.name.trim().length < 2 ||
    body.name.length > 100 ||
    typeof body.phone !== "string" ||
    body.phone.trim().length > 30 ||
    (body.phone.trim() !== "" && !/^[0-9+().\-\s]{7,30}$/.test(body.phone.trim())) ||
    typeof body.address !== "string" ||
    body.address.trim().length < 5 ||
    body.address.length > 500 ||
    typeof body.email !== "string" ||
    body.email.trim().length < 1 ||
    body.email.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
    !Array.isArray(body.items) ||
    body.items.length < 1 ||
    body.items.length > 25
  ) {
    return false;
  }

  const variantIds = new Set<string>();
  return body.items.every((item: unknown) => {
    if (
      typeof item !== "object" ||
      item === null ||
      !("variantId" in item) ||
      typeof item.variantId !== "string" ||
      !/^[\w.:-]{1,100}$/.test(item.variantId) ||
      !("quantity" in item) ||
      !Number.isInteger(item.quantity) ||
      Number(item.quantity) < 1 ||
      Number(item.quantity) > 20 ||
      variantIds.has(item.variantId)
    ) {
      return false;
    }
    variantIds.add(item.variantId);
    return true;
  });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 65536) {
    return NextResponse.json({ error: "The order request is too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter valid delivery details." }, { status: 400 });
  }
  if (!isCheckoutRequest(body)) {
    return NextResponse.json(
      { error: "Enter a valid name, email address, delivery address and cart." },
      { status: 400 },
    );
  }

  let order;
  try {
    order = await prepareOrderNotification(
      {
        customerName: body.name.trim(),
        email: body.email.trim(),
        phone: body.phone.trim(),
        address: body.address.trim(),
      },
      body.items,
    );
  } catch (error) {
    console.error("Could not prepare customer order details.", error);
    return NextResponse.json(
      { error: "Checkout is temporarily unavailable. Please try again shortly." },
      { status: 503 },
    );
  }
  if (!order) {
    return NextResponse.json(
      { error: "A product in your cart is no longer available. Refresh the catalog and try again." },
      { status: 409 },
    );
  }

  try {
    await sendOrderNotification(order);
  } catch (error) {
    console.error("Could not send customer order details by email.", error);
    return NextResponse.json(
      { error: "We could not email your order to the store. Please try again or contact us." },
      { status: 503 },
    );
  }

  return NextResponse.json(
    {
      order: { id: order.id, totalCents: order.totalCents },
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
