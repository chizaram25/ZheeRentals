# ZheeRentals

A portfolio web app that connects people with car rental companies in Lagos, Abuja and Port Harcourt. Visitors pick a city, choose a company, and book one of its cars with a driver. Every car belongs to one company and can only be booked in that company's city. Companies can join through the site, add their own cars and see their bookings. The site opens with sample companies, listed in `shared/catalog.ts`.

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

The server creates its own tables the first time it starts, and adds new ones after an update.

To approve rental companies, first create an account on the site with your email. Then set `OWNER_EMAIL` to that email on Render. Your profile page then shows **Approve companies**. Create the account first: emails are not confirmed, so anyone could sign up with an address that is still free.

## How it works

- `shared/`: catalogue, price rule and booking checks, used by both the site and the server
- `server/`: accounts, favourites, availability, bookings and rental companies
- `src/`: the site. The start page sends customers to `#sign-in` and then `#home`, and rental companies to `#join` and then their dashboard at `#my-company`

**No double bookings.** Each booking stores the time it keeps the car off the road, including two hours to get it ready again. A Postgres exclusion constraint refuses two overlapping bookings of one car, even if two people confirm at the same moment.

**Rental companies** are hidden until the owner has checked them. Each one sends its CAC number, registered name, office address and a contact person, and a number plate for every car. The owner must tick four checks (CAC register, phone call, the contact person's ID, office and cars seen) before the server allows approval, and each number plate is checked separately. Changing the company's name, phone number or registration details, or a car's name or plate, hides it until it is checked again. The owner is warned when two companies give the same CAC number, phone number or plate. The checks are done by a person: the site does not collect NIN, BVN or ID documents, and it is not connected to an identity verification service. A company only ever sees its own cars and bookings, looked up from the signed-in account. Car photos are shrunk in the browser and stored in the database, up to three for each car. Bookings keep the name of the car and company, so they still read well if a car is removed.

**Prices are worked out on the server**, never taken from the browser. If a company changes a price while someone is booking, the new total is shown before they confirm.

**Accounts.** Passwords are stored as salted scrypt hashes. The sign-in cookie cannot be read by scripts, and only a hash of it is stored. Eight wrong passwords lock an email for 15 minutes.

**Offers** come off the car and package automatically until their last day. The rule is in `shared/pricing.ts`, so the site and server always agree.

**Tracking is simulated.** Stages follow the clock in `shared/tracking.ts`. There is no real car behind it. The live map (`src/map/`) moves the car along real driving routes between pickup areas (`src/map/areas/`), over OpenStreetMap tiles.

**Not included:** email confirmation, password reset and real payment. The payment step is a labelled demo and never asks for card details.
