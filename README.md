# Reenz Organic

A custom Next.js storefront and admin dashboard, styled with the supplied Reenz Organic design and assets. Product catalog, product images, customer orders, and contact messages are stored in MongoDB Atlas. The storefront does not use a third-party commerce platform.

## Local setup

Use Node.js 22.13 or newer. Create `.env.local` in the project root and configure:

- `MONGODB_URI`: the MongoDB Atlas connection string. Keep it private and do not commit it.
- `MONGODB_DB`: the database name; defaults to `reenzorganic`.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the private admin sign-in credentials. Use a unique password with at least 12 characters.
- `ADMIN_SESSION_SECRET`: a random secret with at least 32 characters. Generate one with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

- `GEMINI_API_KEY` (or `GOOGLE_API_KEY`): a server-only Google Gemini API key for generating product descriptions with Gemini 3.5 Flash-Lite. Google offers this model on its free tier subject to current quotas and terms.
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and `ORDER_NOTIFICATION_EMAIL`: optional SMTP settings for order notification emails. `SMTP_PORT` defaults to `587`; `SMTP_SECURE` accepts `true`, `false`, `ssl`, `smtps`, or `starttls` and otherwise defaults to secure mode on port `465`. Keep SMTP credentials private and server-side.

Keep `.env.local` private; it is ignored by Git.

Then run:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. On the first request, the app creates the required MongoDB indexes. The catalog starts empty; add products and optional images through the admin dashboard. Prices are stored as integer minor units to avoid floating-point rounding. Existing data in another database is not copied automatically.

## Admin dashboard

Open `/admin/login` and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The dashboard supports creating, editing, publishing, unpublishing, and deleting catalog products, and reviewing orders and updating their statuses. Published products have detail pages linked from the catalog, featured picks, and homepage cards. Product details can include an optional HTTPS YouTube, Vimeo, MP4, or WebM video URL, managed in the product editor. When a product name or category is entered, the editor automatically suggests an editable two-line description in simple, conversational English with Gemini 3.5 Flash-Lite. It focuses on the product, avoids repeating its category, and excludes weight and size details. The admin can also request a suggestion manually. Product images are optional; JPEG, PNG, and WebP uploads (up to 4 MB) are stored in the product document in MongoDB, served dynamically, and can be replaced or removed in the dashboard. No catalog image is written to the public folder or an external blob store.

Admin sessions use signed, HTTP-only, same-site cookies and expire after eight hours. Mutating admin requests require a same-origin request. Admin credentials are supplied only through server environment variables; there is no default password or public registration.

## Orders and contact

The store checkout supports cash on delivery, bank transfer, and card as payment-method choices. The server verifies that every selected option is currently published, calculates totals from the latest database prices, and saves each order in MongoDB before emailing the company inbox. Customer email is required, phone is optional, and the customer receives an email when the admin changes the order status. Supported statuses are pending, confirmed, dispatched, cancelled, and completed. Bank transfer and card are recorded as preferences only: transfers are confirmed manually and no online card charge is processed. If the company notification email fails, the saved order remains available in the admin dashboard and the server logs the email error. Configure SMTP variables locally and in the deployment environment. No payment gateway is configured.

The contact form saves messages in MongoDB only. The app does not send email notifications for contact submissions.

## Vercel deployment

1. Create a MongoDB Atlas database and set `MONGODB_URI` and (optionally) `MONGODB_DB` in the Vercel deployment environment. Allow the deployment to connect to the Atlas cluster using its network-access settings.
2. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and `GEMINI_API_KEY` in Vercel project settings. To enable order emails, also set the SMTP variables in the deployment environment.
3. Deploy the app. Required indexes are initialized idempotently on first use; product and image data are read from MongoDB in both local and production environments.

## Validation

```powershell
npm run lint
npm run typecheck
npm run build
```
