import nodemailer from "nodemailer";
import {
  orderStatusLabels,
  paymentMethodLabels,
  type CustomerOrder,
} from "@/lib/orders";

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

function createOrderTransporter() {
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
  return { transporter, user, recipient };
}

export async function sendOrderNotification(order: CustomerOrder): Promise<void> {
  const { transporter, user, recipient } = createOrderTransporter();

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
    ["Phone", order.phone || "Not provided"],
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
      `Status: ${orderStatusLabels[order.status]}`,
      `Customer: ${order.customerName}`,
      `Email: ${order.email || "Not provided"}`,
      `Phone: ${order.phone || "Not provided"}`,
      `Delivery address: ${order.address}`,
      `Payment method: ${paymentMethodLabels[order.paymentMethod]}`,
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
      <p><strong>Status:</strong> ${orderStatusLabels[order.status]}</p>
      ${customerDetails}
      <table border="1" cellpadding="6" cellspacing="0">
        <thead><tr><th>Product</th><th>Quantity</th><th>Unit price</th><th>Subtotal</th></tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
      <p><strong>Total:</strong> ${formatPrice(order.totalCents)}</p>
      <p><strong>Payment method:</strong> ${paymentMethodLabels[order.paymentMethod]}</p>
    `,
  });
}

export async function sendOrderStatusNotification(order: CustomerOrder): Promise<void> {
  const { transporter, user, recipient } = createOrderTransporter();
  const statusLabel = orderStatusLabels[order.status];

  await transporter.sendMail({
    from: { name: "Reenz Organic", address: user },
    to: order.email,
    replyTo: recipient,
    subject: `Order #${order.id.slice(0, 8)} is ${statusLabel.toLowerCase()}`,
    text: [
      `Hello ${order.customerName},`,
      "",
      `Your Reenz Organic order #${order.id.slice(0, 8)} is now ${statusLabel.toLowerCase()}.`,
      `Total: ${formatPrice(order.totalCents)}`,
      `Payment method: ${paymentMethodLabels[order.paymentMethod]}`,
      "",
      "Reply to this email if you have any questions.",
    ].join("\n"),
    html: `
      <p>Hello ${escapeHtml(order.customerName)},</p>
      <p>Your Reenz Organic order <strong>#${escapeHtml(order.id.slice(0, 8))}</strong> is now
      <strong>${escapeHtml(statusLabel.toLowerCase())}</strong>.</p>
      <p><strong>Total:</strong> ${formatPrice(order.totalCents)}</p>
      <p><strong>Payment method:</strong> ${paymentMethodLabels[order.paymentMethod]}</p>
      <p>Reply to this email if you have any questions.</p>
    `,
  });
}
