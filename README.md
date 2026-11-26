# Bills on Time (OTB)

Tracker for recurring supplier payments: what is due each month, what is overdue,
which invoices arrived but are still unpaid, and who has been paid.

- **Languages:** English, Українська, Português (switch in the header; remembered per browser).
- **Views:** Dashboard, By month, Year grid, Recurring bills, Suppliers. Works on desktop and phone.
- **Safety lock:** a bill can only be marked as paid after pasting the invoice number
  (it must match the number recorded when the invoice arrived) and entering the date it was
  sent to Accounts Payable.
- **Invoice weekday:** each bill records the weekday its invoice usually arrives.
- **CSV export** of any month.

## Files

| Path | What it is |
| --- | --- |
| `src/app.html` | The app (single page, no build tools). Same file is published as a claude.ai artifact. |
| `public/index.html` | Standalone page generated from `src/app.html` (`npm run build`). Served by Vercel. |
| `api/db.js` | Vercel serverless function: password-protected document store on Upstash Redis. |
| `scripts/build.mjs` | Wraps `src/app.html` into `public/index.html`. |
| `vercel.json` | Tells Vercel to serve the `public` folder. |

The page picks its storage automatically: inside claude.ai it uses the artifact database;
anywhere else it uses `/api/db`.

## Deploy on Vercel

1. In Vercel: **Add New → Project**, import `rpatiny/OTB`. No build settings needed
   (Framework preset: *Other*).
2. In the project: **Storage → Create / Connect → Upstash for Redis** (free plan is enough) and
   connect it to the project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. **Settings → Environment Variables:** add `APP_PASSWORD` with a strong access key for the team.
4. **Redeploy.** Open the site, enter the access key, and start adding suppliers and bills.

Everyone who knows the access key can read and change the data, so share it only with the team
and change it in Vercel if someone leaves (then redeploy).

## Editing

Edit `src/app.html`, run `npm run build`, commit both `src/app.html` and `public/index.html`.

## Data model

- `suppliers/{id}`: name, category, contact, taxId, payInfo, notes
- `payments/{id}` (recurring bill): supplierId, description, amount, frequency
  (`mensal`, `bimestral`, `trimestral`, `semestral`, `anual`, `unico`), dueDay, invoiceWeekday (0 = Sunday),
  method, startMonth, endMonth, variable, notes
- `entries/{paymentId}_{YYYY-MM}` (one month of a bill): amount, invoiceNo, receivedDate,
  apSentDate, paidDate, paidAmount, method, notes, skipped
- `config/settings`: currency
