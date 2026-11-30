import {
  maxGalleryImageBytes,
  maxProductGalleryImages,
  type ProductGalleryImageChange,
  type ProductImageChange,
  type ProductInput,
} from "@/lib/products";
import { validateProductInput } from "@/lib/product-validation";

const maxImageBytes = 4 * 1024 * 1024;
const maxSubmissionBytes =
  maxImageBytes + maxProductGalleryImages * maxGalleryImageBytes + 256 * 1024;
const imageTypes = {
  "image/jpeg": { signature: [0xff, 0xd8, 0xff] },
  "image/png": { signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  "image/webp": { signature: [0x52, 0x49, 0x46, 0x46] },
} as const;

type SubmissionResult =
  | {
      success: true;
      product: ProductInput;
      imageChange: ProductImageChange;
      galleryChange: ProductGalleryImageChange;
    }
  | { success: false; message: string; status: number };

type ParsedImage =
  | { success: true; image: { bytes: Uint8Array; contentType: keyof typeof imageTypes } }
  | { success: false; message: string };

async function parseImageFile(file: FormDataEntryValue, maxBytes: number): Promise<ParsedImage> {
  if (!(file instanceof File) || file.size < 1 || file.size > maxBytes) {
    const megabytes = (maxBytes / 1024 / 1024).toString();
    return { success: false, message: `Choose an image smaller than ${megabytes} MB.` };
  }

  const contentType = file.type as keyof typeof imageTypes;
  const imageType = imageTypes[contentType];
  if (!imageType) {
    return { success: false, message: "Use a JPEG, PNG or WebP image." };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const signatureMatches = imageType.signature.every((byte, index) => bytes[index] === byte);
  const webpMatches =
    contentType !== "image/webp" ||
    (String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF");
  if (!signatureMatches || !webpMatches) {
    return { success: false, message: "The selected file is not a valid image." };
  }

  return { success: true, image: { bytes, contentType } };
}

export async function parseProductSubmission(request: Request): Promise<SubmissionResult> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxSubmissionBytes) {
    return { success: false, message: "The product photos are too large to upload together.", status: 413 };
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return { success: false, message: "Enter valid product details.", status: 400 };
  }

  const rawProduct = formData.get("product");
  if (typeof rawProduct !== "string") {
    return { success: false, message: "Enter valid product details.", status: 400 };
  }

  let body: unknown;
  try {
    body = JSON.parse(rawProduct);
  } catch {
    return { success: false, message: "Enter valid product details.", status: 400 };
  }

  const validation = validateProductInput(body);
  if (!validation.success) {
    return { success: false, message: validation.message, status: 400 };
  }

  const rawFile = formData.get("image");
  const removeImage = formData.get("removeImage");
  if (removeImage !== null && removeImage !== "true") {
    return { success: false, message: "Choose a valid image action.", status: 400 };
  }
  if (removeImage === "true" && rawFile !== null) {
    return { success: false, message: "Choose an image or remove the current image, not both.", status: 400 };
  }
  let imageChange: ProductImageChange = removeImage === "true" ? { type: "remove" } : { type: "keep" };
  if (rawFile !== null) {
    const parsedImage = await parseImageFile(rawFile, maxImageBytes);
    if (!parsedImage.success) {
      return { success: false, message: parsedImage.message, status: 400 };
    }
    imageChange = { type: "replace", ...parsedImage.image };
  }

  const galleryFiles = formData.getAll("galleryImages");
  if (galleryFiles.length > maxProductGalleryImages) {
    return { success: false, message: `Add up to ${maxProductGalleryImages} extra product photos.`, status: 400 };
  }

  const rawRemoveGalleryImages = formData.get("removeGalleryImages");
  let removeIds: string[] = [];
  if (rawRemoveGalleryImages !== null) {
    if (typeof rawRemoveGalleryImages !== "string") {
      return { success: false, message: "Choose valid gallery photos to remove.", status: 400 };
    }
    let parsedIds: unknown;
    try {
      parsedIds = JSON.parse(rawRemoveGalleryImages);
    } catch {
      return { success: false, message: "Choose valid gallery photos to remove.", status: 400 };
    }
    if (
      !Array.isArray(parsedIds) ||
      parsedIds.length > maxProductGalleryImages ||
      parsedIds.some((id) => typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) ||
      new Set(parsedIds).size !== parsedIds.length
    ) {
      return { success: false, message: "Choose valid gallery photos to remove.", status: 400 };
    }
    removeIds = parsedIds;
  }

  const additions: ProductGalleryImageChange["additions"] = [];
  for (const file of galleryFiles) {
    const parsedImage = await parseImageFile(file, maxGalleryImageBytes);
    if (!parsedImage.success) {
      return { success: false, message: parsedImage.message, status: 400 };
    }
    additions.push(parsedImage.image);
  }

  return {
    success: true,
    product: validation.product,
    imageChange,
    galleryChange: { additions, removeIds },
  };
}
