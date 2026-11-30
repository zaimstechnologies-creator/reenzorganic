"use client";

import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { addCartLine } from "@/lib/cart";
import type { Product } from "@/lib/products";
import { toast } from "sonner";

function formatPrice(cents: number): string {
  return `Rs.${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

export function ProductPurchaseControls({ product }: { product: Product }) {
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ??
    product.variants[0];
  const optionId = `product-option-${product.id}`;

  function addToCart() {
    try {
      addCartLine(product.id, selectedVariant.id, quantity);
      toast.success("Added to cart", {
        description: `${quantity} ${quantity === 1 ? "item" : "items"} of ${product.name} added.`,
      });
    } catch (cause) {
      toast.error("Could not add item", {
        description: cause instanceof Error ? cause.message : "The item could not be added.",
      });
    }
  }

  return (
    <Card className="gap-0 rounded-2xl border border-reenz-border bg-reenz-paper py-0 text-reenz-ink ring-0 shadow-sm">
      <CardContent className="grid gap-5 p-5 sm:p-6">
        <div className="grid gap-2">
          <label className="text-sm font-semibold text-reenz-green" htmlFor={optionId}>
            Choose an option
          </label>
          <Select value={selectedVariant.id} onValueChange={setSelectedVariantId}>
            <SelectTrigger
              id={optionId}
              className="min-h-11 w-full rounded-xl border-reenz-border bg-reenz-paper px-3 text-reenz-ink focus-visible:border-reenz-leaf focus-visible:ring-reenz-leaf/20"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              className="max-h-60 rounded-xl border-reenz-border bg-reenz-paper text-reenz-ink"
            >
              {product.variants.map((variant) => (
                <SelectItem
                  key={variant.id}
                  value={variant.id}
                  className="rounded-lg focus:bg-reenz-sage focus:text-reenz-forest"
                >
                  {variant.title || "Available option"} — {formatPrice(variant.priceCents)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between border-t border-reenz-border pt-4">
          <span className="text-sm text-reenz-muted">Unit price</span>
          <strong className="font-semibold text-reenz-green">
            {formatPrice(selectedVariant.priceCents)}
          </strong>
        </div>

        <div className="grid gap-2">
          <span className="text-sm font-semibold text-reenz-green" id={`${optionId}-quantity-label`}>
            Quantity
          </span>
          <div className="flex items-center justify-between gap-4">
            <div
              className="inline-flex min-h-11 items-center rounded-full border border-reenz-border bg-reenz-paper"
              aria-labelledby={`${optionId}-quantity-label`}
            >
              <button
                type="button"
                aria-label={`Decrease ${product.name} quantity`}
                disabled={quantity <= 1}
                className="grid size-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-reenz-green transition hover:bg-reenz-sage disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >
                <Minus aria-hidden="true" size={16} />
              </button>
              <output
                className="min-w-8 text-center text-sm font-semibold tabular-nums text-reenz-forest"
                aria-live="polite"
                aria-label="Quantity"
              >
                {quantity}
              </output>
              <button
                type="button"
                aria-label={`Increase ${product.name} quantity`}
                disabled={quantity >= 20}
                className="grid size-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-reenz-green transition hover:bg-reenz-sage disabled:cursor-not-allowed disabled:opacity-40"
                onClick={() => setQuantity((current) => Math.min(20, current + 1))}
              >
                <Plus aria-hidden="true" size={16} />
              </button>
            </div>
            <span className="text-right text-xs text-reenz-muted">
              Subtotal
              <strong className="mt-1 block text-sm font-semibold text-reenz-forest">
                {formatPrice(selectedVariant.priceCents * quantity)}
              </strong>
            </span>
          </div>
        </div>

        <button
          className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-reenz-green px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-reenz-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-gold"
          type="button"
          onClick={addToCart}
        >
          <ShoppingBag aria-hidden="true" size={17} />
          Add to cart
        </button>
      </CardContent>
    </Card>
  );
}
