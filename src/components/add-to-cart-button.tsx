"use client";

import type { ReactNode } from "react";
import { addCartLine } from "@/lib/cart";
import { toast } from "sonner";

export function AddToCartButton({
  productId,
  variantId,
  productName,
  className,
  children = "Add to cart",
}: {
  productId: string;
  variantId: string;
  productName: string;
  className: string;
  children?: ReactNode;
}) {
  function addToCart() {
    try {
      addCartLine(productId, variantId, 1);
      toast.success("Added to cart", {
        description: `${productName} was added to your cart.`,
      });
    } catch (cause) {
      toast.error("Could not add item", {
        description: cause instanceof Error ? cause.message : "The item could not be added.",
      });
    }
  }

  return (
    <button className={className} type="button" onClick={addToCart}>
      {children}
    </button>
  );
}
