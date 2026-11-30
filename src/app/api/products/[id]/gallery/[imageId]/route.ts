import { NextResponse } from "next/server";
import { getProductGalleryImage } from "@/lib/database";
import { hasAdminSession } from "@/lib/admin-auth";
import { databaseUnavailable } from "@/lib/api-errors";

type RouteContext = { params: Promise<{ id: string; imageId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id, imageId } = await context.params;
  const rawVersion = new URL(request.url).searchParams.get("v");
  const requestedVersion = rawVersion ? Number(rawVersion) : Number.NaN;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(imageId) ||
    !Number.isSafeInteger(requestedVersion)
  ) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const image = await getProductGalleryImage(id, imageId);
    if (
      !image ||
      image.version !== requestedVersion ||
      (!image.published && !(await hasAdminSession()))
    ) {
      return new NextResponse(null, { status: 404 });
    }

    const body = new Uint8Array(image.bytes.byteLength);
    body.set(image.bytes);
    return new NextResponse(body.buffer, {
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": image.published
          ? "public, max-age=0, s-maxage=60, stale-while-revalidate=300"
          : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return databaseUnavailable("loading a product gallery image", error);
  }
}
