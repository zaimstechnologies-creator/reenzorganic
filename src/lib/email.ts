import { createTransport } from "nodemailer";
import type { CustomerOrder } from "@/lib/orders";

type ContactEmailDetails = {
  name: string;
  email: string;
  phone: string;
  message: string;
};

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

function createGmailTransporter() {
  const account = process.env.GMAIL_USER?.trim();
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!account || !appPassword) {
    throw new Error("Set GMAIL_USER and GMAIL_APP_PASSWORD to enable email delivery.");
  }

  return {
    account,
    transporter: createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: account, pass: appPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    }),
  };
}

export async function sendContactNotification(details: ContactEmailDetails): Promise<void> {
  const { account, transporter } = createGmailTransporter();
  const message = escapeHtml(details.message).replace(/\r?\n/g, "<br>");

  await transporter.sendMail({
    from: { name: "Reenz Organic", address: account },
    to: account,
    replyTo: details.email,
    subject: "[CONTACT] New contact form message | Reenz Organic",
    text: [
      "Message type: CONTACT FORM",
      `Name: ${details.name}`,
      `Email: ${details.email}`,
      `WhatsApp / phone: ${details.phone || "Not provided"}`,
      "",
      "Message:",
      details.message,
    ].join("\n"),
    html: [
      "<h1>New contact form message</h1>",
      `<p><strong>Name:</strong> ${escapeHtml(details.name)}</p>`,
      `<p><strong>Email:</strong> ${escapeHtml(details.email)}</p>`,
      `<p><strong>WhatsApp / phone:</strong> ${escapeHtml(details.phone || "Not provided")}</p>`,
      `<p><strong>Message:</strong><br>${message}</p>`,
    ].join(""),
  });
}

export async function sendOrderNotification(order: CustomerOrder): Promise<void> {
  const { account, transporter } = createGmailTransporter();

  const rows = order.items.map((item) => {
    const line = `${item.name} (${item.option}) x ${item.quantity}`;
    const lineTotal = formatPrice(item.unitPriceCents * item.quantity);
    return { line, lineTotal };
  });
  const itemText = rows.map(({ line, lineTotal }) => `${line} - ${lineTotal}`).join("\n");
  const itemHtml = rows
    .map(
      ({ line, lineTotal }) =>
        `<li>${escapeHtml(line)} - ${escapeHtml(lineTotal)}</li>`,
    )
    .join("");
  const address = escapeHtml(order.address).replace(/\r?\n/g, "<br>");

  await transporter.sendMail({
    from: { name: "Reenz Organic", address: account },
    to: account,
    ...(order.email ? { replyTo: order.email } : {}),
    subject: `[ORDER] New order #${order.id.slice(0, 8)} | Reenz Organic`,
    text: [
      `Message type: ORDER / CHECKOUT`,
      `Order: #${order.id.slice(0, 8)}`,
      `Customer: ${order.customerName}`,
      `Customer email: ${order.email || "Not provided"}`,
      `WhatsApp / phone: ${order.phone}`,
      `Delivery address: ${order.address}`,
      "",
      itemText,
      `Total: ${formatPrice(order.totalCents)}`,
      `Status: ${order.status}`,
    ].join("\n"),
    html: [
      `<h1>New order #${escapeHtml(order.id.slice(0, 8))}</h1>`,
      "<p><strong>Message type:</strong> Order / checkout</p>",
      `<p><strong>Customer:</strong> ${escapeHtml(order.customerName)}</p>`,
      `<p><strong>Customer email:</strong> ${escapeHtml(order.email || "Not provided")}</p>`,
      `<p><strong>WhatsApp / phone:</strong> ${escapeHtml(order.phone)}</p>`,
      `<p><strong>Delivery address:</strong><br>${address}</p>`,
      `<ul>${itemHtml}</ul>`,
      `<p><strong>Total:</strong> ${escapeHtml(formatPrice(order.totalCents))}</p>`,
      `<p><strong>Status:</strong> ${escapeHtml(order.status)}</p>`,
    ].join(""),
  });
}
