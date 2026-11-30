import nodemailer from "nodemailer";
import type { OrderNotification } from "@/lib/orders";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatPrice(cents: number): string {
  return `Rs.${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)}`;
}

export async function sendOrderNotification(order: OrderNotification): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  const recipient = process.env.ORDER_NOTIFICATION_EMAIL;
  const port = Number(process.env.SMTP_PORT || 587);
  const secureSetting = process.env.SMTP_SECURE?.toLowerCase();

  if (!host || !user || !password || !recipient) {
    throw new Error("Order email requires SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and ORDER_NOTIFICATION_EMAIL.");
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }
  if (
    secureSetting &&
    !["true", "false", "ssl", "smtps", "starttls"].includes(secureSetting)
  ) {
    throw new Error("SMTP_SECURE must be true, false, ssl, smtps, or starttls.");
  }

  const secure = secureSetting
    ? ["true", "ssl", "smtps"].includes(secureSetting)
    : port === 465;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass: password },
  });

  const itemRows = order.items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.name)} (${escapeHtml(item.option)})</td>
          <td>${item.quantity}</td>
          <td>${formatPrice(item.unitPriceCents)}</td>
          <td>${formatPrice(item.unitPriceCents * item.quantity)}</td>
        </tr>`,
    )
    .join("");
  const htmlValue = (value: string) => escapeHtml(value).replace(/\r?\n/g, "<br>");
  const customerDetails = [
    ["Name", order.customerName],
    ["Email", order.email || "Not provided"],
    ["Phone", order.phone],
    ["Delivery address", order.address],
  ]
    .map(([label, value]) => `<p><strong>${label}:</strong> ${htmlValue(value)}</p>`)
    .join("");

  await transporter.sendMail({
    from: { name: "Reenz Organic", address: user },
    to: recipient,
    ...(order.email ? { replyTo: order.email } : {}),
    subject: `New Reenz Organic order #${order.id.slice(0, 8)}`,
    text: [
      `New order #${order.id}`,
      `Customer: ${order.customerName}`,
      `Email: ${order.email || "Not provided"}`,
      `Phone: ${order.phone}`,
      `Delivery address: ${order.address}`,
      "",
      ...order.items.map(
        (item) =>
          `${item.name} (${item.option}) x ${item.quantity} - ${formatPrice(item.unitPriceCents * item.quantity)}`,
      ),
      `Total: ${formatPrice(order.totalCents)}`,
    ].join("\n"),
    html: `
      <h2>New order received</h2>
      <p><strong>Order:</strong> #${escapeHtml(order.id)}</p>
      ${customerDetails}
      <table border="1" cellpadding="6" cellspacing="0">
        <thead><tr><th>Product</th><th>Quantity</th><th>Unit price</th><th>Subtotal</th></tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
      <p><strong>Total:</strong> ${formatPrice(order.totalCents)}</p>
    `,
  });
}
