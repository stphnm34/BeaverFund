# BeaverFund 🦫

A sinking fund tracker for groups in the Philippines (friends, office, school, church).
The treasurer records each member's **deposits**, **loans** and **loan
payments**. BeaverFund works out balances, late fines and everyone's **payout**.

Runs on Android, iOS and the web from one codebase (Expo + React Native + TypeScript).
Version A is treasurer-only: all records are saved on the treasurer's device, with no
account and no server. Members get updates through the **Share** buttons
(Messenger, SMS, Viber).

## Run it

```bash
npm install
npm run web       # opens in the browser
npm start         # scan the QR code with the Expo Go app on your phone
```

## Cloud (Supabase)

The fund, logins and My Fund records live in a Supabase project (URL and
publishable key in `.env`). One-time setup of a new project:

1. Authentication: turn off "Confirm email" and "Allow new users to sign up".
2. SQL Editor: run `supabase/migrations/0001_init.sql` (tables, row level
   security, `client_snapshot()`, live-update counter).
3. Edge Functions: deploy `supabase/functions/accounts/index.ts` as `accounts`
   with JWT verification **off** (it checks the caller itself).
4. Sign in with `admin` / `admin123`: the first sign-in creates the admin, who must
   then pick a new password.

Usernames sign in as `<username>@users.beaverfi.app`; no email is ever sent.
Never put the secret / service_role key in the app.

## The rules (src/lib/fund.ts)

| | How it works |
|---|---|
| Deposits | Each member has an expected amount per period (weekly, twice a month, or monthly). The app shows who is behind. |
| Interest | Flat per month on the amount borrowed: `interest = amount × rate × months`. Default 5%, set by the treasurer. |
| Payments | Principal + interest is split into equal payments, monthly or twice a month. |
| Late fine | A fixed fine (default ₱50) for each payment not fully paid by its due date plus grace days. |
| Who can borrow | Members who have made a deposit (anyone can send a request; it can be approved after their first deposit). Non-members need a member with deposits as **co-maker**. |
| Earnings | Interest + fines. Loan payments first repay the amount borrowed; anything above it is earnings. |
| Payout | Each member gets their deposits + a share of earnings **by how much they deposited**, minus their own unpaid loans. Co-makers are warned about unpaid outsider loans. |

Each loan keeps the interest rate and fine it was created with, so changing the rules
later only affects new loans.

## Project layout

```
src/app/
  login.tsx              sign in (first run: admin / admin123)
  setup.tsx              first run: fund rules
  (tabs)/index.tsx       fund dashboard: cash on hand, alerts, recent activity
  (tabs)/personal.tsx    My Fund: your own savings, goal and loans (per account)
  (tabs)/members.tsx     admin only: members, total deposits, who is behind
  (tabs)/loans.tsx       admin only: active loans, loan requests, paid loans
  (tabs)/settings.tsx    edit fund rules, delete data
  member/[id].tsx        member detail: deposit history, loans, estimated payout
  member/edit.tsx        add / edit member
  loan/new.tsx           new loan (member, or outsider with co-maker)
  loan/[id].tsx          loan detail: balance, schedule, fines, payments
  deposit.tsx            record / edit deposit
  payment.tsx            record / edit loan payment
  payout.tsx             admin only: payout for every member
  request.tsx            request a deposit, loan payment or loan (admin: a loan for a member)
  requests/              admin only: approve or reject client requests
  change-password.tsx    change your own password
  set-password.tsx       first sign-in: replace a password someone else set
  accounts/              admin only: list, create, reset, delete client logins
  personal/              My Fund forms: savings in/out, goal, loan, repayment
src/lib/fund.ts          all sinking fund calculations (pure, testable)
src/store/app-store.tsx  fund records, synced with Supabase (live updates)
src/store/auth-store.tsx logins via Supabase Auth + profiles
src/lib/auth.ts          account shape, username/password rules
src/lib/supabase.ts      the Supabase client and live-update listener
src/components/money-card-form.tsx  My Fund: add or change a wallet card (GCash, bank…), private to the user
src/components/loans-due.tsx  admin, on Fund: who is late or has to pay this week
src/components/folding-wallet.tsx  the wallet on Fund and My Fund that opens (its picture is chosen in Settings)
scripts/wallet-art/      draws the wallet pictures (assets/images/wallet)
src/lib/receipt.ts        reads the reference number from a receipt, in the browser (nothing is sent out)
src/lib/reference.ts      finds the number next to "Ref No.", "Transaction ID" and the like
public/scan/              the text reader's files, copied by scripts/scan/copy.mjs
src/components/backdrop.tsx  the hills behind every page (drawn by scripts/backdrop)
src/components/glass.tsx    the glass of the tab bar (glass.web.tsx in the browser)
src/components/logo.tsx     the beaver logo inside the app
scripts/logo/             makes every logo and app icon from source.png
supabase/                database migration and the `accounts` Edge Function
src/lib/personal.ts      My Fund types and totals
src/lib/requests.ts      what approving a request creates (and when it can't)
src/lib/nav.ts           goBack(): close a screen, with a fallback when opened by URL
src/store/personal-store.tsx  My Fund records, saved per account
src/store/theme-store.tsx     Light / Dark / System choice (Settings → Appearance)
src/components/          shared UI
```

## Logos

`assets/images/banks` has the logos shown on wallet cards: GCash and GoTyme Bank (public domain)
and Maya (CC BY 4.0), from Wikipedia / Wikimedia Commons. They are trademarks of their owners and
only label the user's own cards.

## Next steps

- Backup and restore (records live on one phone; losing it loses the data)
- Version B: an online database so members can see their own balance

## Design

The UI follows Apple's iPhone conventions (src/components/ui.tsx): grouped inset
sections, large titles, Cancel / Save sheet headers, segmented controls, checkmark
selection lists, and iOS system colours with light and dark mode. Icons are SF Symbols
on iPhone and Material Symbols on Android and the web (expo-symbols).
