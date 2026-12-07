# File structure

```
ccm_demo/
├─ README.md                        overview, setup, demo logins
├─ FILESTRUCTURE.md                 this file
├─ ceph-crm-database (1).docx       planned PostgreSQL schema (39 tables, 1 view)
│
├─ app/                             Next.js routes (App Router)
│  ├─ (auth)/login/page.js          /login
│  ├─ (dashboard)/
│  │  ├─ rep/page.js                /rep
│  │  ├─ admin/page.js              /admin
│  │  └─ ceo/page.js                /ceo
│  ├─ api/health/route.js           /api/health liveness check
│  ├─ globals.css                   all styles: base, components, stock, gradient themes
│  ├─ layout.js                     root layout, fonts, viewport, Tailwind CDN
│  └─ page.js                       /
│
├─ components/
│  ├─ layout/CrmShell.js            header, nav and #app mount; loads public/ceph-crm.js
│  └─ shared/Overlays.js            #modal and #toast mounts
│
├─ modules/                         app source, one folder per area
│  ├─ manifest.json                 load order (later files wrap earlier ones, do not reorder)
│  ├─ core/                         helpers, state, seed (demo data), render, sync (between tabs),
│  │                                branding (logo, letterhead, e-signature), fab-hook (Back to top)
│  ├─ auth/                         roles, login, role-picker, portal-nav, portal-render
│  ├─ users/                        users (create accounts), admin
│  ├─ leads/                        leads, status
│  ├─ accounts/                     account-info
│  ├─ contacts/                     mobile, primary, edit
│  ├─ opportunities/                board (Kanban), list-lanes (list as draggable stage boxes),
│  │                                ownership (list/board views), fields (currency, etc.), detail,
│  │                                record-page, tabs, modals, new-opportunity, permissions,
│  │                                portal-views, attachments, files-upload, slack (chatter)
│  ├─ products/                     products, catalogue-view, price-book (tiers, bundles, min/max)
│  ├─ quotations/                   quote-base, records, builder, cart, list-view, status,
│  │                                discount-policy, quote-flow, quote-record,
│  │                                send-quote (email/WhatsApp, customer link #cq/, accept/decline),
│  │                                signature-sync (client e-signature)
│  ├─ approvals/                    approvals-view, approval-flow, others-select, popups
│  ├─ invoices/                     create, submit-and-send, payment,
│  │                                billing (GST invoice, part payments, overdue, Closed Won prompt),
│  │                                online-pay (client payment page #pay/<token>)
│  ├─ header/                       panels (notifications, favorites), launcher (App Launcher),
│  │                                render-hook
│  ├─ settings/                     settings (profile, appearance, company, price book, …),
│  │                                theme (light/dark and gradient colour themes)
│  ├─ teams/                        teams, home-board, rep-detail
│  └─ stock/                        warehouse → 8 stores
│     ├─ data.js                    stores, stock levels, transfers and all actions
│     │                             (request, approve, pack, dispatch, receive,
│     │                             supplier receipts, count corrections)
│     ├─ views.js                   pipeline board, transfer record, stock levels,
│     │                             movements, stores settings
│     └─ portal.js                  store-manager portal (Stock only, own store);
│                                   Stock tab for Admin/CEO. Loaded last.
│
├─ public/ceph-crm.js               GENERATED from modules/ — do not edit
├─ scripts/build-runtime.js         joins modules/ (manifest order) into public/ceph-crm.js
│
├─ package.json                     scripts and dependencies (Next 14, React 18)
├─ package-lock.json
├─ next.config.js
├─ jsconfig.json
├─ .gitignore                       node_modules, .next, out
├─ .prettierignore
└─ .prettierrc.json
```

## Where to change things

| To change…                       | Edit                                                             |
| -------------------------------- | ---------------------------------------------------------------- |
| Colours, gradients, spacing      | `app/globals.css` (theme palettes are at the end)                |
| Demo data                        | `modules/core/seed.js`, `modules/stock/data.js`                  |
| Roles and what each role can see | `modules/auth/roles.js`, `modules/opportunities/permissions.js`  |
| Stock pipeline steps and rules   | `modules/stock/data.js`                                          |
| Stock pages                      | `modules/stock/views.js`                                         |
| Header and navigation            | `components/layout/CrmShell.js`, `modules/auth/portal-render.js` |

After editing anything in `modules/`, run `npm run build:runtime`.
