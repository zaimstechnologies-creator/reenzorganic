"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Archive,
  CheckCircle2,
  LayoutDashboard,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  productCategories,
  productCategoryLabel,
  type Product,
  type ProductCategory,
} from "@/lib/products";
import {
  isOrderStatus,
  orderStatuses,
  orderStatusLabels,
  paymentMethodLabels,
  type CustomerOrder,
} from "@/lib/orders";
import { toast } from "sonner";
import { resolveStoreImage } from "@/lib/store-images";

type VariantForm = {
  id: string;
  title: string;
  price: string;
};

type ProductForm = {
  name: string;
  category: ProductCategory;
  description: string;
  videoUrl: string;
  image: string;
  published: boolean;
  variants: VariantForm[];
};

type ProductResponse = { product: Product };
type ProductListResponse = { products: Product[]; error?: string };
type OrderResponse = { order: CustomerOrder; notificationSent: boolean; changed: boolean };
type OrderListResponse = { orders: CustomerOrder[] };
export type AdminSection = "overview" | "products" | "orders";

const blankForm: ProductForm = {
  name: "",
  category: "dry-fruits",
  description: "",
  videoUrl: "",
  image: "",
  published: true,
  variants: [{ id: "", title: "", price: "" }],
};

function formFromProduct(product: Product): ProductForm {
  return {
    name: product.name,
    category: product.category,
    description: product.description,
    videoUrl: product.videoUrl ?? "",
    image: product.image,
    published: product.published,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      title: variant.title,
      price: (variant.priceCents / 100).toFixed(2),
    })),
  };
}

function formatPriceRange(product: Product): string {
  const prices = product.variants.map((variant) => variant.priceCents);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high
    ? formatPrice(low)
    : `${formatPrice(low)} – ${formatPrice(high)}`;
}

function formatPrice(cents: number): string {
  return `Rs.${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

function formatOrderDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-PK", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

async function responseError(response: Response): Promise<string> {
  try {
    const result: { error?: string } = await response.json();
    return result.error ?? `The request failed (${response.status}).`;
  } catch {
    return `The request failed (${response.status}). Check the server connection and try again.`;
  }
}

type ProductDescriptionInput = {
  name: string;
  category: ProductCategory;
};

async function requestProductDescription(
  input: ProductDescriptionInput,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch("/api/admin/ai/product-description", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  if (!response.ok) {
    throw new Error(await responseError(response));
  }

  const result: { description?: unknown } = await response.json();
  const lines =
    typeof result.description === "string"
      ? result.description.split(/\r?\n/).map((line) => line.trim())
      : [];
  if (lines.length !== 2 || lines.some((line) => !line || line.length > 180)) {
    throw new Error("The generated description was not exactly two lines. Please try again.");
  }
  return lines.join("\n");
}

function isProductCategory(value: string): value is ProductCategory {
  return productCategories.some((category) => category.value === value);
}

function ProductEditor({
  product,
  saving,
  onCancel,
  onSave,
}: {
  product: Product | null;
  saving: boolean;
  onCancel: () => void;
  onSave: (form: ProductForm, imageFile: File | null, removeImage: boolean) => Promise<void>;
}) {
  const [form, setForm] = useState<ProductForm>(product ? formFromProduct(product) : blankForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [generatingDescription, setGeneratingDescription] = useState(false);
  const [descriptionStatus, setDescriptionStatus] = useState("");
  const [descriptionMode, setDescriptionMode] = useState<"auto" | "generated" | "manual">(
    product?.description.trim() ? "manual" : "auto",
  );
  const generatedDescriptionKey = useRef("");
  const descriptionRequestId = useRef(0);

  function invalidateDescriptionRequest() {
    descriptionRequestId.current += 1;
    setGeneratingDescription(false);
  }

  function setField<K extends keyof ProductForm>(key: K, value: ProductForm[K]) {
    if (key === "name" || key === "category") {
      invalidateDescriptionRequest();
    }
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setVariant(index: number, patch: Partial<VariantForm>) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, itemIndex) =>
        itemIndex === index ? { ...variant, ...patch } : variant,
      ),
    }));
  }

  const generateDescription = useCallback(async (automatic = false, signal?: AbortSignal) => {
    const requestId = ++descriptionRequestId.current;
    const productName = form.name.trim();
    const key = JSON.stringify([productName, form.category]);
    if (!productName) {
      if (!automatic) setDescriptionStatus("Enter a product name first.");
      return;
    }
    if (automatic && (descriptionMode === "manual" || generatedDescriptionKey.current === key)) {
      return;
    }

    setGeneratingDescription(true);
    setDescriptionStatus(automatic ? "Creating a two-line suggestion…" : "");
    try {
      const description = await requestProductDescription(
        {
          name: productName,
          category: form.category,
        },
        signal,
      );
      if (signal?.aborted || descriptionRequestId.current !== requestId) {
        return;
      }

      generatedDescriptionKey.current = key;
      setForm((current) => ({ ...current, description }));
      setDescriptionMode("generated");
      setDescriptionStatus("AI suggestion ready. Review it before saving.");
    } catch (cause) {
      if (signal?.aborted || descriptionRequestId.current !== requestId) return;
      setDescriptionStatus(
        cause instanceof Error ? cause.message : "The description could not be generated.",
      );
    } finally {
      if (descriptionRequestId.current === requestId) {
        setGeneratingDescription(false);
      }
    }
  }, [descriptionMode, form.category, form.name]);

  useEffect(() => {
    if (!form.name.trim() || descriptionMode === "manual") return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void generateDescription(true, controller.signal);
    }, 800);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      descriptionRequestId.current += 1;
    };
  }, [descriptionMode, form.category, form.name, generateDescription]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSave(form, imageFile, removeImage);
  }

  return (
    <form className="grid gap-5" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label className="text-sm font-semibold text-reenz-green" htmlFor="product-name">Product name</Label>
          <Input
            id="product-name"
            value={form.name}
            onChange={(event) => setField("name", event.target.value)}
            required
            maxLength={160}
          />
        </div>
        <div className="grid gap-2">
          <Label className="text-sm font-semibold text-reenz-green" htmlFor="product-category">Category</Label>
          <Select
            value={form.category}
            onValueChange={(value) => {
              if (value && isProductCategory(value)) {
                setField("category", value);
              }
            }}
          >
            <SelectTrigger id="product-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {productCategories.map((category) => (
                <SelectItem key={category.value} value={category.value}>
                  {category.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <Label className="text-sm font-semibold text-reenz-green" htmlFor="product-description">Description</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void generateDescription()}
            disabled={generatingDescription}
          >
            <Sparkles aria-hidden="true" size={16} />
            {generatingDescription ? "Writing..." : "Write with AI"}
          </Button>
        </div>
        <Textarea
          id="product-description"
          value={form.description}
          onChange={(event) => {
            invalidateDescriptionRequest();
            setField("description", event.target.value);
            setDescriptionMode("manual");
            setDescriptionStatus("");
          }}
          rows={3}
          maxLength={5000}
        />
        <p className="text-xs leading-relaxed text-reenz-muted" role="status" aria-live="polite">
          {descriptionStatus || "Gemini suggests two friendly, easy-to-read lines from the product name. Weight and size details are left out. Edit the draft as needed."}
        </p>
      </div>

      <div className="grid gap-2">
        <Label className="text-sm font-semibold text-reenz-green" htmlFor="product-video-url">
          Product video URL (optional)
        </Label>
        <Input
          id="product-video-url"
          name="videoUrl"
          type="url"
          autoComplete="url"
          maxLength={2048}
          value={form.videoUrl}
          onChange={(event) => setField("videoUrl", event.target.value)}
          aria-describedby="product-video-help"
          placeholder="https://youtu.be/… or https://example.com/video.mp4"
        />
        <p id="product-video-help" className="text-xs leading-relaxed text-reenz-muted">
          Use a secure YouTube, Vimeo, MP4 or WebM URL. It will appear on the product page.
        </p>
      </div>

      <div className="grid gap-2">
        <Label className="text-sm font-semibold text-reenz-green" htmlFor="product-image-file">Product photo (optional)</Label>
        <Input
          id="product-image-file"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            setImageFile(file);
            if (file) setRemoveImage(false);
          }}
        />
        <p className="text-xs leading-relaxed text-reenz-muted">
          Images are stored in the database. Upload JPEG, PNG or WebP up to 4 MB.
        </p>
        {form.image && !imageFile && !removeImage && (
          <div className="grid gap-2">
            <p className="text-xs leading-relaxed text-reenz-muted">This product has an image stored in the database.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => setRemoveImage(true)}>
              Remove current image
            </Button>
          </div>
        )}
        {form.image && removeImage && (
          <div className="grid gap-2">
            <p className="text-xs leading-relaxed text-reenz-muted">The current image will be removed when you save.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => setRemoveImage(false)}>
              Keep current image
            </Button>
          </div>
        )}
        {form.image && imageFile && (
          <p className="text-xs leading-relaxed text-reenz-muted">The uploaded image will replace the current image when saved.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <span className="text-sm font-semibold text-reenz-green">Options and pricing</span>
          <p className="text-xs leading-relaxed text-reenz-muted">Add a size or leave its name blank for a single price.</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setForm((current) => ({
              ...current,
              variants: [...current.variants, { id: "", title: "", price: "" }],
            }))
          }
          disabled={form.variants.length >= 20}
        >
          Add option
        </Button>
      </div>
      {form.variants.map((variant, index) => (
        <div className="grid items-end gap-3 border-t border-reenz-border pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]" key={variant.id || `new-${index}`}>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold text-reenz-green" htmlFor={`variant-title-${index}`}>Option name</Label>
            <Input
              id={`variant-title-${index}`}
              value={variant.title}
              onChange={(event) => setVariant(index, { title: event.target.value })}
              maxLength={100}
              placeholder="250g"
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-sm font-semibold text-reenz-green" htmlFor={`variant-price-${index}`}>Price (PKR)</Label>
            <Input
              id={`variant-price-${index}`}
              value={variant.price}
              onChange={(event) => setVariant(index, { price: event.target.value })}
              inputMode="decimal"
              pattern="[0-9]+([.][0-9]{1,2})?"
              required
              placeholder="0.00"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Remove option ${index + 1}`}
            className="max-sm:justify-self-end"
            onClick={() =>
              setForm((current) => ({
                ...current,
                variants: current.variants.filter((_, itemIndex) => itemIndex !== index),
              }))
            }
            disabled={form.variants.length === 1}
          >
            Remove
          </Button>
        </div>
      ))}

      <label className="flex items-center gap-2.5 text-sm text-reenz-ink">
        <input
          type="checkbox"
          checked={form.published}
          onChange={(event) => setField("published", event.target.checked)}
        />
        Publish this product on the storefront
      </label>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : product ? "Save changes" : "Create product"}
        </Button>
      </div>
    </form>
  );
}

export function AdminDashboard({ section }: { section: AdminSection }) {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataReady, setDataReady] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [productSearch, setProductSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const loadProducts = useCallback(async () => {
    const response = await fetch("/api/admin/products", { cache: "no-store" });
    if (response.status === 401) {
      router.replace("/admin/login");
      return;
    }
    if (!response.ok) {
      throw new Error(await responseError(response));
    }
    const result: ProductListResponse = await response.json();
    setProducts(result.products);
  }, [router]);

  const loadOrders = useCallback(async () => {
    const response = await fetch("/api/admin/orders", { cache: "no-store" });
    if (response.status === 401) {
      router.replace("/admin/login");
      return;
    }
    if (!response.ok) {
      throw new Error(await responseError(response));
    }
    const result: OrderListResponse = await response.json();
    setOrders(result.orders);
  }, [router]);

  const loadSectionData = useCallback(async () => {
    if (section === "orders") {
      await loadOrders();
    } else {
      await loadProducts();
    }
  }, [loadOrders, loadProducts, section]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await responseError(response));
        }
        const result: { authenticated: boolean } = await response.json();
        if (!result.authenticated) {
          router.replace("/admin/login");
          return;
        }
        await loadSectionData();
        if (active) {
          setDataReady(true);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "The product list could not be loaded.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadSectionData, router]);

  useEffect(() => {
    if (!dataReady || section !== "orders") {
      return;
    }

    const interval = window.setInterval(() => {
      void loadOrders().catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Orders could not be refreshed.");
      });
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [dataReady, loadOrders, section]);

  const visibleProducts = useMemo(
    () =>
      products.filter((product) =>
        (statusFilter === "all" ||
          (statusFilter === "published" && product.published) ||
          (statusFilter === "draft" && !product.published)) &&
        `${product.name} ${productCategoryLabel(product.category)}`
          .toLowerCase()
          .includes(productSearch.trim().toLowerCase()),
      ),
    [productSearch, products, statusFilter],
  );
  const visibleOrders = useMemo(
    () =>
      orders.filter((order) => {
        const matchesStatus = orderStatusFilter === "all" || order.status === orderStatusFilter;
        const searchText = [
          order.id,
          order.customerName,
          order.email,
          order.phone,
          order.address,
          ...order.items.map((item) => item.name),
        ]
          .join(" ")
          .toLowerCase();
        return matchesStatus && searchText.includes(orderSearch.trim().toLowerCase());
      }),
    [orderSearch, orderStatusFilter, orders],
  );
  const orderStatusCounts = useMemo(() => {
    const counts = {
      pending: 0,
      confirmed: 0,
      dispatched: 0,
      cancelled: 0,
      completed: 0,
    };
    for (const order of orders) {
      counts[order.status] += 1;
    }
    return counts;
  }, [orders]);
  const publishedCount = products.filter((product) => product.published).length;
  const draftCount = products.length - publishedCount;

  async function saveProduct(
    form: ProductForm,
    imageFile: File | null,
    removeImage: boolean,
  ) {
    setSaving(true);

    try {
      const product = {
        name: form.name,
        category: form.category,
        description: form.description,
        videoUrl: form.videoUrl.trim(),
        alt: form.name,
        published: form.published,
        variants: form.variants.map((variant) => ({
          id: variant.id || undefined,
          title: variant.title,
          priceCents: Math.round(Number(variant.price) * 100),
        })),
      };
      const body = new FormData();
      body.set("product", JSON.stringify(product));
      if (imageFile) body.set("image", imageFile);
      if (removeImage) body.set("removeImage", "true");

      const endpoint = editingProduct
        ? `/api/admin/products/${encodeURIComponent(editingProduct.id)}`
        : "/api/admin/products";
      const response = await fetch(endpoint, {
        method: editingProduct ? "PUT" : "POST",
        body,
      });
      if (!response.ok) {
        throw new Error(await responseError(response));
      }

      const result: ProductResponse = await response.json();
      setProducts((current) =>
        editingProduct
          ? current.map((product) => (product.id === result.product.id ? result.product : product))
          : [...current, result.product],
      );
      toast.success(editingProduct ? "Product updated" : "Product created", {
        description: editingProduct ? "Product changes saved." : "The new product is ready.",
      });
      setDialogOpen(false);
    } catch (cause) {
      toast.error("Product not saved", {
        description: cause instanceof Error ? cause.message : "The product could not be saved.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(product: Product) {
    try {
      const body = new FormData();
      body.set(
        "product",
        JSON.stringify({
          name: product.name,
          category: product.category,
          description: product.description,
          videoUrl: product.videoUrl ?? "",
          alt: product.alt,
          published: !product.published,
          variants: product.variants,
        }),
      );
      const response = await fetch(`/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: "PUT",
        body,
      });
      if (!response.ok) {
        throw new Error(await responseError(response));
      }
      const result: ProductResponse = await response.json();
      setProducts((current) =>
        current.map((item) => (item.id === result.product.id ? result.product : item)),
      );
      toast.success(result.product.published ? "Product published" : "Product unpublished", {
        description: result.product.published
          ? `${result.product.name} is now visible in the storefront.`
          : `${result.product.name} is hidden from the storefront.`,
      });
    } catch (cause) {
      toast.error("Product status not changed", {
        description:
          cause instanceof Error ? cause.message : "The product status could not be changed.",
      });
    }
  }

  async function deleteProduct() {
    if (!deletingProduct) {
      return;
    }
    try {
      const response = await fetch(
        `/api/admin/products/${encodeURIComponent(deletingProduct.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(await responseError(response));
      }
      setProducts((current) => current.filter((product) => product.id !== deletingProduct.id));
      toast.success("Product removed", {
        description: `${deletingProduct.name} was removed from the storefront.`,
      });
      setDeletingProduct(null);
    } catch (cause) {
      toast.error("Product not removed", {
        description: cause instanceof Error ? cause.message : "The product could not be removed.",
      });
    }
  }

  async function changeOrderStatus(order: CustomerOrder, status: CustomerOrder["status"]) {
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        throw new Error(await responseError(response));
      }
      const result: OrderResponse = await response.json();
      setOrders((current) =>
        current.map((item) => (item.id === result.order.id ? result.order : item)),
      );
      toast.success("Order status updated", {
        description: !result.changed
          ? `Order is already ${orderStatusLabels[status].toLowerCase()}.`
          : result.notificationSent
            ? `Customer emailed: ${orderStatusLabels[status]}.`
            : "Status saved, but the customer email notification could not be sent.",
      });
    } catch (cause) {
      toast.error("Order status not changed", {
        description: cause instanceof Error ? cause.message : "The order status could not be changed.",
      });
    }
  }

  async function signOut() {
    try {
      const response = await fetch("/api/admin/session", { method: "DELETE" });
      if (!response.ok) {
        throw new Error(await responseError(response));
      }
      router.replace("/admin/login");
    } catch (cause) {
      toast.error("Sign out failed", {
        description: cause instanceof Error ? cause.message : "Please try again.",
      });
    }
  }

  async function retryLoading() {
    setLoading(true);
    setError("");
    try {
      await loadSectionData();
      setDataReady(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Store data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  function openCreateDialog() {
    setError("");
    setEditingProduct(null);
    setDialogOpen(true);
  }

  function openEditDialog(product: Product) {
    setError("");
    setEditingProduct(product);
    setDialogOpen(true);
  }

  return (
    <main className="grid min-h-screen grid-cols-1 bg-reenz-cream font-sans text-reenz-ink [--border:var(--color-reenz-border)] [--input:var(--color-reenz-border)] [--primary:var(--color-reenz-green)] [--primary-foreground:var(--color-reenz-paper)] [--ring:var(--color-reenz-leaf)] min-[761px]:grid-cols-[clamp(190px,13vw,240px)_minmax(0,1fr)]">
      <aside className="sticky top-0 flex h-screen min-h-[620px] flex-col gap-8 bg-reenz-green px-3 py-3 text-reenz-paper max-[760px]:relative max-[760px]:h-auto max-[760px]:min-h-0 max-[760px]:gap-4 max-[760px]:px-4 max-[760px]:pt-4" aria-label="Admin navigation">
        <Link className="flex min-h-[60px] w-fit items-center px-0.5 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-reenz-gold" href="/" aria-label="Reenz Organic home">
          <Image
            src={resolveStoreImage("/assets/images/logo.png")}
            alt="Reenz Organic"
            width={137}
            height={55}
            className="h-auto w-[130px] object-contain"
            priority
          />
        </Link>
        <div className="grid gap-3 max-[760px]:gap-0">
          <p className="m-0 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-reenz-paper/55 max-[760px]:hidden">Workspace</p>
          <nav className="grid gap-1 max-[760px]:flex max-[760px]:gap-1.5 max-[760px]:overflow-x-auto max-[760px]:pb-3" aria-label="Dashboard sections">
            <Link
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-md border px-3 text-sm font-medium text-reenz-paper/75 no-underline transition-colors hover:bg-white/10 hover:text-reenz-paper focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-reenz-gold max-[760px]:min-h-10 max-[760px]:px-2.5 max-[760px]:text-xs ${section === "overview" ? "border-reenz-gold/20 bg-white/10 text-reenz-paper shadow-[inset_3px_0_#d4a359]" : "border-transparent"}`}
              href="/admin"
              aria-current={section === "overview" ? "page" : undefined}
            >
              <LayoutDashboard aria-hidden="true" className={`size-4 shrink-0 ${section === "overview" ? "text-reenz-gold" : "text-reenz-paper/70"}`} />
              Overview
            </Link>
            <Link
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-md border px-3 text-sm font-medium text-reenz-paper/75 no-underline transition-colors hover:bg-white/10 hover:text-reenz-paper focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-reenz-gold max-[760px]:min-h-10 max-[760px]:px-2.5 max-[760px]:text-xs ${section === "products" ? "border-reenz-gold/20 bg-white/10 text-reenz-paper shadow-[inset_3px_0_#d4a359]" : "border-transparent"}`}
              href="/admin/products"
              aria-current={section === "products" ? "page" : undefined}
            >
              <Package aria-hidden="true" className={`size-4 shrink-0 ${section === "products" ? "text-reenz-gold" : "text-reenz-paper/70"}`} />
              Products
            </Link>
            <Link
              className={`flex min-h-11 shrink-0 items-center gap-3 rounded-md border px-3 text-sm font-medium text-reenz-paper/75 no-underline transition-colors hover:bg-white/10 hover:text-reenz-paper focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-reenz-gold max-[760px]:min-h-10 max-[760px]:px-2.5 max-[760px]:text-xs ${section === "orders" ? "border-reenz-gold/20 bg-white/10 text-reenz-paper shadow-[inset_3px_0_#d4a359]" : "border-transparent"}`}
              href="/admin/orders"
              aria-current={section === "orders" ? "page" : undefined}
            >
              <ShoppingBag aria-hidden="true" className={`size-4 shrink-0 ${section === "orders" ? "text-reenz-gold" : "text-reenz-paper/70"}`} />
              Orders
            </Link>
          </nav>
        </div>
        <div className="mt-auto grid gap-3 border-t border-reenz-paper/15 pt-5 max-[760px]:hidden">
          <span className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-reenz-paper/55">Reenz Organic</span>
          <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-reenz-gold no-underline hover:text-reenz-paper focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-reenz-gold" href="/" target="_blank" rel="noreferrer">
            View storefront
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </aside>
      <div className="min-h-screen min-w-0 bg-reenz-cream">
      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-4 border-b border-reenz-border bg-reenz-paper/95 px-[clamp(1rem,2.8vw,2.75rem)] backdrop-blur-md max-[760px]:relative max-[760px]:min-h-[60px] max-[760px]:px-4 max-[520px]:flex-wrap max-[520px]:py-3">
        <p className="m-0 text-xs text-reenz-muted max-[420px]:text-[0.68rem]">
          Store management <span className="px-1.5 text-reenz-muted/60">/</span> <strong className="font-semibold text-reenz-ink">{section.charAt(0).toUpperCase() + section.slice(1)}</strong>
        </p>
        <div className="flex items-center gap-4 max-[420px]:gap-2">
          <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-reenz-green no-underline hover:text-reenz-leaf focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-reenz-leaf max-[420px]:text-xs" href="/" target="_blank" rel="noreferrer">
            View store <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
          <Button variant="outline" size="sm" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </header>

      <section className={`mx-auto w-full max-w-[1480px] px-[clamp(1.25rem,3.2vw,3.5rem)] py-[clamp(2rem,3.2vw,3.5rem)] pb-16 text-reenz-ink max-[980px]:px-6 max-[760px]:px-4 max-[760px]:py-7 max-[760px]:pb-12 ${section === "products" ? "min-[761px]:pb-6" : ""}`} id={section}>
        <div className="mb-7 flex items-end justify-between gap-6 max-[760px]:items-start max-[760px]:flex-col">
          <div>
            <p className="m-0 text-sm font-semibold text-reenz-leaf">Your organic storefront</p>
            <h1 className="mt-2 mb-0 font-heading text-[clamp(2.15rem,3.4vw,3rem)] font-medium leading-tight tracking-[-0.035em] text-reenz-ink">
              {section === "overview"
                ? "Store overview"
                : section === "products"
                  ? "Products"
                  : "Orders"}
            </h1>
            <p className="mt-2 mb-0 max-w-xl text-sm leading-6 text-reenz-muted">
              {section === "overview"
                ? "A clear view of your catalog and order email setup."
                : section === "products"
                  ? "Manage product details, pricing, availability and storefront visibility."
                  : "Review customer orders and update their status."}
            </p>
          </div>
          {section !== "orders" && (
            <Button className="h-11 gap-2 px-4 shadow-md shadow-reenz-green/10 max-[760px]:w-full" onClick={openCreateDialog}>
              <Package aria-hidden="true" />
              Add product
            </Button>
          )}
        </div>

        {error && (
          <div className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 max-[760px]:items-start max-[760px]:flex-col" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void retryLoading()} disabled={loading}>
              {loading ? "Retrying…" : "Try again"}
            </Button>
          </div>
        )}
        {section === "overview" ? (
          <>
            <div className="my-8 grid grid-cols-2 gap-3 min-[981px]:grid-cols-4">
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-sage text-reenz-green max-[760px]:size-[38px]"><Package aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? products.length : "—"}</strong><span className="text-xs text-reenz-muted">Products</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Catalog</span>
              </div>
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-sage/70 text-reenz-leaf max-[760px]:size-[38px]"><CheckCircle2 aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? publishedCount : "—"}</strong><span className="text-xs text-reenz-muted">Published</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Live</span>
              </div>
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-gold/20 text-[#80602d] max-[760px]:size-[38px]"><Archive aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? draftCount : "—"}</strong><span className="text-xs text-reenz-muted">Unpublished</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Drafts</span>
              </div>
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-sage text-reenz-green max-[760px]:size-[38px]"><Package aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? products.reduce((total, product) => total + product.variants.length, 0) : "—"}</strong><span className="text-xs text-reenz-muted">Options</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Variants</span>
              </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-5 min-[981px]:grid-cols-2">
              <Card className="min-w-0 rounded-xl border-reenz-border bg-reenz-paper p-5 shadow-sm max-[760px]:p-4">
                <CardContent className="p-0">
                  <div className="flex items-end justify-between gap-3 border-b border-reenz-border pb-4">
                    <div className="flex min-w-0 flex-col gap-1"><p className="m-0 text-xs font-semibold text-reenz-leaf">Checkout</p><h2 className="m-0 font-sans text-base font-bold text-reenz-ink">Order emails</h2></div>
                  </div>
                  <p className="m-0 pt-5 text-sm leading-relaxed text-reenz-muted">
                    New checkout details are emailed to the configured company inbox. Customer email is
                    the reply-to address; manage saved orders in the Orders section.
                  </p>
                </CardContent>
              </Card>

              <Card className="min-w-0 rounded-xl border-reenz-border bg-reenz-paper p-5 shadow-sm max-[760px]:p-4">
                <CardContent className="p-0">
                  <div className="flex items-end justify-between gap-3 border-b border-reenz-border pb-4">
                    <div className="flex min-w-0 flex-col gap-1"><p className="m-0 text-xs font-semibold text-reenz-leaf">Catalog health</p><h2 className="m-0 font-sans text-base font-bold text-reenz-ink">Recent products</h2></div>
                    <Link className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-reenz-green no-underline hover:text-reenz-leaf" href="/admin/products">Manage products <ArrowUpRight aria-hidden="true" className="size-3.5" /></Link>
                  </div>
                  {loading ? (
                    <p className="m-0 pt-5 text-sm leading-relaxed text-reenz-muted">Loading products…</p>
                  ) : !dataReady ? (
                    <p className="m-0 pt-5 text-sm leading-relaxed text-reenz-muted">Product data is unavailable until the database connection is restored.</p>
                  ) : products.length ? (
                    <ul className="m-0 grid list-none p-0">
                      {products.slice(0, 5).map((product) => (
                        <li className="flex min-w-0 items-center justify-between gap-3 border-b border-reenz-border/70 py-3 last:border-0 last:pb-0" key={product.id}>
                          <div className="flex min-w-0 items-center gap-3">
                            {product.image ? (
                              <Image
                                src={product.image}
                                alt=""
                                width={44}
                                height={44}
                                sizes="44px"
                                unoptimized
                                className="size-11 shrink-0 rounded-md border border-reenz-border object-cover"
                              />
                            ) : <span className="size-11 shrink-0 rounded-md border border-reenz-border bg-reenz-cream" aria-hidden="true" />}
                            <div className="grid min-w-0 gap-1">
                              <strong className="truncate text-sm text-reenz-ink">{product.name}</strong>
                              <span className="truncate text-xs text-reenz-muted">{productCategoryLabel(product.category)} · {product.variants.length} option{product.variants.length === 1 ? "" : "s"}</span>
                            </div>
                          </div>
                          <Badge variant={product.published ? "default" : "secondary"}>
                            {product.published ? "Live" : "Draft"}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="m-0 pt-5 text-sm leading-relaxed text-reenz-muted">Your catalog is empty. Add a product to get started.</p>
                  )}
                </CardContent>
              </Card>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-reenz-muted">
              Checkout uses cash on delivery, bank transfer, or card preference. Manage order status here and check email in the company webmail.
            </p>
          </>
        ) : section === "products" ? (
          <>
            <div className="my-8 grid grid-cols-2 gap-3 min-[761px]:grid-cols-3">
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-sage text-reenz-green max-[760px]:size-[38px]"><Package aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? products.length : "—"}</strong><span className="text-xs text-reenz-muted">All products</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Catalog</span>
              </div>
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-sage/70 text-reenz-leaf max-[760px]:size-[38px]"><CheckCircle2 aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? publishedCount : "—"}</strong><span className="text-xs text-reenz-muted">Published</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Live</span>
              </div>
              <div className="grid min-h-[88px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-reenz-border bg-reenz-paper p-4 shadow-sm max-[760px]:min-h-[78px] max-[760px]:grid-cols-[38px_minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-3">
                <span className="grid size-11 place-items-center rounded-lg bg-reenz-gold/20 text-[#80602d] max-[760px]:size-[38px]"><Archive aria-hidden="true" className="size-5" /></span>
                <span className="grid gap-1"><strong className="text-2xl leading-none text-reenz-ink">{dataReady ? draftCount : "—"}</strong><span className="text-xs text-reenz-muted">Unpublished</span></span>
                <span className="text-[0.65rem] font-semibold tracking-wide text-reenz-muted max-[760px]:hidden">Drafts</span>
              </div>
            </div>

            <Card className="overflow-hidden rounded-xl border-reenz-border bg-reenz-paper py-0 shadow-sm">
              <CardContent className="p-0">
              <div className="flex items-center justify-between gap-5 border-b border-reenz-border px-5 py-4 max-[980px]:items-start max-[980px]:flex-col max-[760px]:px-4">
                <div className="min-w-0">
                  <h2 className="m-0 font-sans text-base font-bold text-reenz-ink">Product catalog</h2>
                  <p className="mt-1 mb-0 text-xs text-reenz-muted">{dataReady ? `${visibleProducts.length} of ${products.length} products` : loading ? "Loading products…" : "Product data unavailable"}</p>
                </div>
                <div className="flex w-full max-w-[520px] items-center gap-2.5 max-[760px]:flex-col">
                  <div className="relative min-w-0 flex-1 max-[760px]:w-full">
                    <Search aria-hidden="true" className="absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-reenz-muted" />
                    <Input
                      className="h-10 border-reenz-border bg-reenz-paper pl-10"
                      type="search"
                      placeholder="Search name or category"
                      aria-label="Search products"
                      value={productSearch}
                      onChange={(event) => setProductSearch(event.target.value)}
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-10 w-full border-reenz-border bg-reenz-paper sm:w-40" aria-label="Filter products by status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All products</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                      <SelectItem value="draft">Unpublished</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

                  <Table
                    className="min-w-[900px]"
                    containerClassName="min-h-56 max-h-[calc(100dvh_-_32.5rem)] overflow-y-auto overscroll-y-contain focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-reenz-leaf max-[760px]:min-h-0 max-[760px]:max-h-none max-[760px]:overflow-y-visible min-[981px]:max-h-[calc(100dvh_-_30.5rem)]"
                    containerProps={{
                      role: "region",
                      tabIndex: 0,
                      "aria-label": "Product catalog table",
                    }}
                  >
                    <TableHeader>
                      <TableRow className="border-b border-reenz-border bg-reenz-sage/70 hover:bg-reenz-sage/70">
                        <TableHead className="sticky top-0 z-10 h-12 bg-reenz-sage/70 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Product</TableHead>
                        <TableHead className="sticky top-0 z-10 h-12 bg-reenz-sage/70 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Category</TableHead>
                        <TableHead className="sticky top-0 z-10 h-12 bg-reenz-sage/70 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Price range</TableHead>
                        <TableHead className="sticky top-0 z-10 h-12 bg-reenz-sage/70 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Status</TableHead>
                        <TableHead className="sticky top-0 z-10 h-12 bg-reenz-sage/70 px-4 text-right text-xs font-semibold tracking-wide text-reenz-muted">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow><TableCell colSpan={5} className="px-4 py-12 text-center text-sm text-reenz-muted">Loading products…</TableCell></TableRow>
                      ) : visibleProducts.length ? (
                        visibleProducts.map((product) => (
                          <TableRow className="border-b border-reenz-border/70 hover:bg-reenz-cream/70" key={product.id}>
                            <TableCell className="px-4 py-3 text-sm text-reenz-ink">
                              <div className="flex items-center gap-3">
                                {product.image ? (
                                  <Image
                                    className="size-12 shrink-0 rounded-lg border border-reenz-border object-cover"
                                    src={product.image}
                                    alt=""
                                    width={52}
                                    height={52}
                                    sizes="52px"
                                    unoptimized
                                  />
                                ) : <div className="size-12 shrink-0 rounded-lg border border-reenz-border bg-reenz-cream" aria-hidden="true" />}
                                <div className="grid min-w-0 gap-1">
                                  <strong className="max-w-72 truncate text-sm font-semibold text-reenz-ink">{product.name}</strong>
                                  <span className="text-xs text-reenz-muted">{product.variants.length} option{product.variants.length === 1 ? "" : "s"}</span>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="px-4 py-3 text-sm text-reenz-muted">{productCategoryLabel(product.category)}</TableCell>
                            <TableCell className="whitespace-nowrap px-4 py-3 text-sm font-medium text-reenz-ink">{formatPriceRange(product)}</TableCell>
                            <TableCell className="px-4 py-3">
                              <Badge className={product.published ? "bg-reenz-green text-reenz-paper" : "bg-reenz-sage text-reenz-green"} variant={product.published ? "default" : "secondary"}>
                                {product.published ? "Published" : "Unpublished"}
                              </Badge>
                            </TableCell>
                            <TableCell className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                                <Button className="border-reenz-border text-reenz-green hover:bg-reenz-sage" variant="outline" size="sm" onClick={() => openEditDialog(product)}>Edit</Button>
                                <Button className="border-reenz-border text-reenz-green hover:bg-reenz-sage" variant="outline" size="sm" onClick={() => void togglePublished(product)}>
                                  {product.published ? "Unpublish" : "Publish"}
                                </Button>
                                <Button variant="destructive" size="sm" onClick={() => setDeletingProduct(product)}>Remove</Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={5} className="px-4 py-14 text-center text-sm text-reenz-muted">
                            {!dataReady
                              ? "Product data could not be loaded. Check the database connection and try again."
                              : products.length
                                ? "No products match these filters."
                                : "No products yet. Add your first product to build the catalog."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <div className="my-8 grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[1200px]:grid-cols-6" role="group" aria-label="Filter orders by status">
              {[
                { value: "all", label: "All orders", count: orders.length },
                ...orderStatuses.map((status) => ({
                  value: status,
                  label: orderStatusLabels[status],
                  count: orderStatusCounts[status],
                })),
              ].map(({ value, label, count }) => {
                const selected = orderStatusFilter === value;
                const indicatorClass =
                  value === "all" || value === "completed"
                    ? "bg-reenz-green"
                    : value === "pending"
                      ? "bg-reenz-gold"
                      : value === "confirmed"
                        ? "bg-reenz-leaf"
                        : value === "dispatched"
                          ? "bg-reenz-sage"
                          : "bg-reenz-muted/50";

                return (
                  <button
                    className={`grid min-h-[88px] w-full grid-cols-[1fr_auto] items-center gap-3 rounded-xl border p-4 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-reenz-leaf ${selected ? "border-reenz-green bg-reenz-sage/60" : "border-reenz-border bg-reenz-paper hover:border-reenz-leaf/60"}`}
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setOrderStatusFilter(value)}
                  >
                    <span className="grid gap-1">
                      <span className="text-xs font-medium text-reenz-muted">{label}</span>
                      <strong className="text-2xl leading-none text-reenz-ink">
                        {dataReady ? count : "—"}
                      </strong>
                    </span>
                    <span aria-hidden="true" className={`size-2.5 rounded-full ${indicatorClass}`} />
                  </button>
                );
              })}
            </div>
            <Card className="overflow-hidden rounded-xl border-reenz-border bg-reenz-paper py-0 shadow-sm">
              <CardContent className="p-0">
              <div className="flex items-center justify-between gap-5 border-b border-reenz-border px-5 py-4 max-[980px]:items-start max-[980px]:flex-col max-[760px]:px-4">
                <div className="min-w-0">
                  <h2 className="m-0 font-sans text-base font-bold text-reenz-ink">Customer orders</h2>
                  <p className="mt-1 mb-0 text-xs text-reenz-muted">
                    {dataReady
                      ? `Showing ${visibleOrders.length} of ${orders.length} orders`
                      : loading
                        ? "Loading orders…"
                        : "Order data unavailable"}
                  </p>
                </div>
                <div className="flex w-full max-w-[520px] items-center gap-2.5 max-[760px]:flex-col">
                  <div className="relative min-w-0 flex-1 max-[760px]:w-full">
                    <Search aria-hidden="true" className="absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-reenz-muted" />
                    <Input
                        className="h-10 border-reenz-border bg-reenz-paper pl-10"
                      type="search"
                      placeholder="Search order or customer"
                      aria-label="Search orders"
                      value={orderSearch}
                      onChange={(event) => setOrderSearch(event.target.value)}
                    />
                  </div>
                  <Select value={orderStatusFilter} onValueChange={setOrderStatusFilter}>
                    <SelectTrigger className="h-10 w-full border-reenz-border bg-reenz-paper sm:w-40" aria-label="Filter orders by status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      {orderStatuses.map((status) => (
                        <SelectItem key={status} value={status}>
                          {orderStatusLabels[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

                  <Table className="min-w-[1080px]">
                    <TableHeader>
                      <TableRow className="border-b border-reenz-border bg-reenz-sage/70 hover:bg-reenz-sage/70">
                        <TableHead className="h-12 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Order</TableHead>
                        <TableHead className="h-12 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Customer</TableHead>
                        <TableHead className="h-12 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Items and delivery</TableHead>
                        <TableHead className="h-12 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Payment</TableHead>
                        <TableHead className="h-12 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Total</TableHead>
                        <TableHead className="h-12 px-4 text-xs font-semibold tracking-wide text-reenz-muted">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loading ? (
                        <TableRow className="border-b border-reenz-border/70">
                          <TableCell colSpan={6} className="px-4 py-12 text-center text-sm text-reenz-muted">
                            Loading orders…
                          </TableCell>
                        </TableRow>
                      ) : visibleOrders.length ? (
                        visibleOrders.map((order) => (
                          <TableRow className="border-b border-reenz-border/70 hover:bg-reenz-cream/70" key={order.id}>
                            <TableCell className="px-4 py-3">
                              <div className="grid min-w-32 gap-1">
                                <strong className="font-mono text-xs font-semibold text-reenz-green">#{order.id.slice(0, 8)}</strong>
                                <span className="text-xs text-reenz-muted">{formatOrderDate(order.createdAt)}</span>
                              </div>
                            </TableCell>
                            <TableCell className="px-4 py-3">
                              <div className="grid min-w-48 gap-1">
                                <strong className="max-w-56 truncate text-sm font-semibold text-reenz-ink">{order.customerName}</strong>
                                {order.phone && <span className="text-xs text-reenz-muted">{order.phone}</span>}
                                <span className="max-w-56 truncate text-xs text-reenz-muted">{order.email}</span>
                              </div>
                            </TableCell>
                            <TableCell className="whitespace-normal px-4 py-3">
                              <div className="grid min-w-60 max-w-80 gap-2 text-sm leading-relaxed">
                                <ul className="m-0 list-disc space-y-0.5 pl-4 text-reenz-ink">
                                  {order.items.map((item) => (
                                    <li key={`${order.id}-${item.variantId}`}>
                                      {item.name}{item.option ? ` · ${item.option}` : ""} × {item.quantity}
                                    </li>
                                  ))}
                                </ul>
                                <span className="line-clamp-2 text-xs text-reenz-muted">{order.address}</span>
                              </div>
                            </TableCell>
                            <TableCell className="px-4 py-3 text-sm text-reenz-muted">{paymentMethodLabels[order.paymentMethod]}</TableCell>
                            <TableCell className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-reenz-ink">{formatPrice(order.totalCents)}</TableCell>
                            <TableCell className="px-4 py-3">
                              <Select
                                value={order.status}
                                onValueChange={(value) => {
                                  if (isOrderStatus(value)) void changeOrderStatus(order, value);
                                }}
                              >
                                <SelectTrigger className="w-36 border-reenz-border bg-reenz-paper" aria-label={`Order ${order.id} status`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {orderStatuses.map((status) => (
                                    <SelectItem key={status} value={status}>
                                      {orderStatusLabels[status]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} className="px-4 py-14 text-center text-sm text-reenz-muted">
                            {!dataReady
                              ? "Order data could not be loaded. Check the database connection and try again."
                              : orders.length
                                ? "No orders match these filters."
                                : "No customer orders yet."}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
              </CardContent>
            </Card>
            <p className="mt-4 text-xs leading-relaxed text-reenz-muted">
              Customer emails are sent when an order status changes. Card selection is recorded only; no online charge is processed.
            </p>
          </>
        )}
      </section>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!saving) {
            setDialogOpen(open);
          }
        }}
      >
        <DialogContent className="max-h-[min(90vh,850px)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edit product" : "Add a product"}</DialogTitle>
            <DialogDescription>
              Add accurate product details and pricing. Changes appear on the storefront when saved.
            </DialogDescription>
          </DialogHeader>
          <ProductEditor
            key={editingProduct?.id ?? "new-product"}
            product={editingProduct}
            saving={saving}
            onCancel={() => setDialogOpen(false)}
            onSave={saveProduct}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingProduct(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this product?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingProduct?.name} will be permanently removed from the product database and
              storefront.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                void deleteProduct();
              }}
            >
              Remove product
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </main>
  );
}
