# ZheeRentals

A portfolio web app that connects people with car rental companies in Lagos, Abuja and Port Harcourt. Visitors pick a city, choose a company, and book one of its cars with a driver. Every car belongs to one company and can only be booked in that company's city. Companies can join through the site, add their own cars and see their bookings. The site opens with sample companies.

React, TypeScript and Vite on the front. A small Hono server and Postgres behind it.

## Run it

Needs Node 22.18 or newer. No database to install: without `DATABASE_URL`, the server uses an embedded Postgres kept in `.data/`.

```
npm install
npm run server   # API on http://localhost:3001
npm run dev      # site, in a second terminal
npm test
```

To run it as one app: `npm run build`, then `npm start`.

| Setting | What it does |
| --- | --- |
| `DATABASE_URL` | Uses this Postgres database (needs the `btree_gist` extension) |
| `PORT` | Server port, 3001 by default |
| `OWNER_EMAIL` | The account that approves new rental companies |
| `NODE_ENV=production` | Sends the sign-in cookie over HTTPS only |

`npm run build:preview` makes a version that runs without the server. It keeps accounts and bookings in the visitor's own browser.

## Put it online

`render.yaml` sets the app up on Render, with a Neon Postgres database.

1. Create a database on Neon and copy its connection string.
2. On Render, create a Blueprint from this repository.
3. Paste the connection string when Render asks for `DATABASE_URL`.

The server creates its own tables the first time it starts, fills them with the samples and prices in `samples/`, and adds new tables after an update. On Render it refuses to start without `DATABASE_URL`, because Render wipes its own disk on every deploy. To check which database a site is using, open `/api/health`: it should say `"database":"postgres"`.

**On Vercel.** Vercel only hosts the pages. `vercel.json` passes everything under `/api` on to the Render server, so accounts and bookings are the same on both addresses. Deploy both after a change: an older server cannot always serve newer pages. If the Render address changes, change it in `vercel.json` too.

To approve rental companies, first create an account on the site with your email. Then set `OWNER_EMAIL` to that email on Render. Your profile page then shows **Approve companies**. Create the account first: emails are not confirmed, so anyone could sign up with an address that is still free.

## How it works

- `shared/`: price rule and booking checks, used by both the site and the server
- `samples/`: what a new database is filled with
- `server/`: accounts, favourites, availability, bookings and rental companies
- `src/`: the site. The landing page at `/` sends customers to `/app/#sign-in` and then `/app/#home`, and rental companies to `/app/#join` and then their dashboard at `/app/#my-company`
- `public/app/`: what makes the app installable: its manifest, icons and service worker

**Everything is in Postgres** (`server/schema.sql`):

| Tables | What they hold |
| --- | --- |
| `users`, `sessions`, `login_tries` | Accounts, who is signed in, and wrong password attempts |
| `bookings`, `drafts`, `favourites` | Confirmed bookings, unfinished ones and saved cars |
| `companies`, `cars`, `car_photos` | Rental companies, their checks, cars and photos |
| `cities`, `occasions`, `durations`, `extras`, `offers`, `fees` | Places, prices and discounts |

Change a price, an offer or an area in the database and the site follows, with no new deploy. Samples are copied in once, so one you delete stays deleted: `DELETE FROM companies WHERE sample` removes them all. The browser keeps the sign-in cookie, plus copies of the app's files and car photos so that it opens quickly. The site's own artwork, icons and map roads are part of the code. A new area also needs its roads in `src/map/areas/`.

**The app can be installed.** Everything under `/app/` is a progressive web app with its own icon and window. The landing page at `/` stays a normal website. Older links such as `/#home` still work. Chrome, Edge and Samsung Internet offer to install it, and iPhones and iPads get short instructions. `public/app/sw.js` keeps the app's own files and car photos on the device, so it opens quickly and can say when there is no connection. Accounts, prices and bookings always come from the server and are never kept there. To try it locally, use `npm run build` and `npm start`, not `npm run dev`.

**No double bookings.** Each booking stores the time it keeps the car off the road, including two hours to get it ready again. A Postgres exclusion constraint refuses two overlapping bookings of one car, even if two people confirm at the same moment.

**Rental companies** are hidden until the owner has checked them. Each one sends its CAC number, registered name, office address and a contact person, and a number plate for every car. The owner must tick four checks (CAC register, phone call, the contact person's ID, office and cars seen) before the server allows approval, and each number plate is checked separately. Changing the company's name, phone number or registration details, or a car's name or plate, hides it until it is checked again. The owner is warned when two companies give the same CAC number, phone number or plate. The checks are done by a person: the site does not collect NIN, BVN or ID documents, and it is not connected to an identity verification service. A company only ever sees its own cars and bookings, looked up from the signed-in account. Car photos are shrunk in the browser and stored in the database, up to three for each car. Bookings keep the name of the car and company, so they still read well if a car is removed.

**Prices are worked out on the server**, never taken from the browser. If a company changes a price while someone is booking, the new total is shown before they confirm.

**Accounts.** Passwords are stored as salted scrypt hashes. The sign-in cookie cannot be read by scripts, and only a hash of it is stored. Eight wrong passwords lock an email for 15 minutes. A booking someone has started is saved to their account, so they can finish it on another device.

**Offers** come off the car and package automatically until their last day. The rule is in `shared/pricing.ts`, so the site and server always agree.

**Tracking is simulated.** Stages follow the clock in `shared/tracking.ts`. There is no real car behind it. The live map (`src/map/`) moves the car along real driving routes between pickup areas (`src/map/areas/`), over OpenStreetMap tiles.

**Not included:** email confirmation, password reset and real payment. The payment step is a labelled demo and never asks for card details.
