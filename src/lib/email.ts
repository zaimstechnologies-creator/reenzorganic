import type { CustomerOrder } from "@/lib/orders";

type ContactEmailDetails = {
  name: string;
  email: string;
  phone: string;
  message: string;
};

type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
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

async function sendEmail(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Set RESEND_API_KEY and EMAIL_FROM to enable email delivery.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(message.replyTo ? { reply_to: message.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Email provider returned HTTP ${response.status}.`);
  }
}

export async function sendContactNotification(details: ContactEmailDetails): Promise<void> {
  const to = process.env.CONTACT_EMAIL;
  if (!to) {
    throw new Error("Set CONTACT_EMAIL to receive contact form messages.");
  }

  const message = escapeHtml(details.message).replace(/\r?\n/g, "<br>");
  await sendEmail({
    to,
    replyTo: details.email,
    subject: "New contact form message | Reenz Organic",
    text: [
      `Name: ${details.name}`,
      `Email: ${details.email}`,
      `Phone: ${details.phone || "Not provided"}`,
      "",
      details.message,
    ].join("\n"),
    html: [
      `<p><strong>Name:</strong> ${escapeHtml(details.name)}</p>`,
      `<p><strong>Email:</strong> ${escapeHtml(details.email)}</p>`,
      `<p><strong>Phone:</strong> ${escapeHtml(details.phone || "Not provided")}</p>`,
      `<p>${message}</p>`,
    ].join(""),
  });
}

export async function sendOrderConfirmation(order: CustomerOrder): Promise<void> {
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

  await sendEmail({
    to: order.email,
    subject: `Order confirmation #${order.id.slice(0, 8)} | Reenz Organic`,
    text: [
      `Hi ${order.customerName},`,
      "",
      "Thanks for your order. Our team will follow up about delivery.",
      "",
      itemText,
      `Total: ${formatPrice(order.totalCents)}`,
      `Delivery address: ${order.address}`,
      `Order: #${order.id.slice(0, 8)}`,
      "",
      "Payment is collected on delivery.",
    ].join("\n"),
    html: [
      `<p>Hi ${escapeHtml(order.customerName)},</p>`,
      "<p>Thanks for your order. Our team will follow up about delivery.</p>",
      `<ul>${itemHtml}</ul>`,
      `<p><strong>Total:</strong> ${escapeHtml(formatPrice(order.totalCents))}</p>`,
      `<p><strong>Delivery address:</strong><br>${address}</p>`,
      `<p><strong>Order:</strong> #${escapeHtml(order.id.slice(0, 8))}</p>`,
      "<p>Payment is collected on delivery.</p>",
    ].join(""),
  });
}
