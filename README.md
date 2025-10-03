# Affiliate Platform Starter (Next.js + Express + Postgres)

This is a starter scaffold for a production-style affiliate platform with Bitcoin (BTCPay) + manual cash deposits.

## What's included
- `api/` - Node.js + Express backend (auth, wallets, deposits, BTCPay webhook handler)
- `web/` - Minimal Next.js frontend (user dashboard & admin page)
- `migrations/` - SQL schema to create required tables
- `seed/` - Seed script to create admin user
- `docker-compose.yml` - Services for local development (postgres, redis, api, web placeholders)

## Quick start (local)
1. Install Node 18+, Docker, docker-compose.
2. Copy `.env.example` to `.env` and set values.
3. From project root run migrations:
   - `psql $DATABASE_URL -f migrations/001_schema.sql`
4. Seed admin:
   - `node seed/seed_admin.js`
5. Start services:
   - `docker-compose up` (or run API and Web locally)
6. API runs on `http://localhost:4000` by default, Web on `http://localhost:3000`.

## Admin seed credentials (change after first login)
- Email: `admin@yourdomain.com`
- Password: `ChangeMeStrong!2025`

## BTCPay
This scaffold includes a BTCPay webhook handler. You can host BTCPay Server or use Coinbase Commerce. Fill BTCPAY_URL and BTCPAY_API_KEY in `.env`.

## Notes
- This is a starter scaffold — expand, secure, and review before production.
- If you will hold client funds, consult legal counsel about escrow and money transmission rules.
