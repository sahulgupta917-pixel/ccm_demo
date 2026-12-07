# File structure

```
ceph-crm/
├─ app/                          Next.js routes
│  ├─ (auth)/login/page.js
│  ├─ (dashboard)/
│  │  ├─ rep/page.js
│  │  ├─ admin/page.js
│  │  └─ ceo/page.js
│  ├─ api/health/route.js        liveness check
│  ├─ globals.css                styles, responsive layer
│  ├─ layout.js                  root layout, fonts, viewport
│  └─ page.js
├─ components/
│  ├─ layout/CrmShell.js         header, nav, main mount; loads the runtime
│  └─ shared/Overlays.js         #modal and #toast mounts
├─ modules/                      runtime source, one folder per domain
│  ├─ manifest.json              load order (do not reorder)
│  ├─ core/                      helpers, branding (logo, letterhead, e-signature, Back to top button),
│  │                             seed, state, render, sync, fab-hook (Back to top only when signed in)
│  ├─ auth/                      roles, login, role-picker, portal-nav, portal-render
│  ├─ users/                     users, admin
│  ├─ leads/                     leads, status
│  ├─ accounts/                  account-info
│  ├─ contacts/                  mobile, primary, edit
│  ├─ opportunities/             board, fields, detail, attachments, modals,
│  │                             new-opportunity, portal-views, ownership, list-lanes (list view as draggable stage boxes),
│  │                             slack, tabs, permissions, record-page, files-upload
│  ├─ products/                  products, catalogue-view, price-book (tiers, bundles, min/max)
│  ├─ quotations/                quote-base, records, builder, list-view, status, discount-policy, quote-flow,
│  │                             cart, send-quote (email/WhatsApp, customer link #cq/, tracking, expiry)
│  │                             quote-record (quote record page + New Quote pop-up; last override of V.quote),
│  │                             signature-sync (client e-signature always shown, open quote kept in step)
│  ├─ approvals/                 approvals-view, approval-flow, others-select, popups
│  ├─ invoices/                  create, submit-and-send, payment,
│  │                             billing (payments, GST invoice, overdue, Close Won prompt),
│  │                             online-pay (client payment page #pay/<token>: UPI app link + UTR, card,
│  │                             net banking, wallet; payment settings, UPI confirmation, receipts)
│  ├─ header/                    panels, launcher, render-hook
│  ├─ settings/                  settings, theme
│  └─ teams/                     teams, home-board, rep-detail
├─ public/ceph-crm.js            generated from modules/, do not edit
├─ scripts/build-runtime.js      joins modules/ into public/ceph-crm.js
├─ jsconfig.json
├─ next.config.js
├─ package.json
├─ .gitignore
├─ .prettierignore
└─ .prettierrc.json
```

## Stock (warehouse → 8 stores)

- `modules/stock/data.js` – warehouse, stores, stock levels, transfers and every action (request, approve, pack, dispatch, receive, supplier receipts, count corrections)
- `modules/stock/views.js` – Stock pages: pipeline board, transfer record, stock levels, movements, stores
- `modules/stock/portal.js` – store-manager portal (Stock only, own store), Stock tab for Admin/CEO. Loaded last.
