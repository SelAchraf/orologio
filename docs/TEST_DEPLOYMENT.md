# OROLOGIO — Temporary test deployment (Vercel + Render + Supabase)

> **Temporary.** This is for testing only. Production stays on one VPS (D-048,
> `docs/DEPLOYMENT.md`). When you move to the VPS, follow
> [§7 Remove the test deployment](#7-remove-the-test-deployment).

## 1. How it fits together

```
visitor ──HTTPS──▶ Vercel  (https://<project>.vercel.app)
                    ├─ /api/*, /robots.txt, /sitemap.xml ──rewrite──▶ Render (Express API)
                    └─ everything else ──▶ client build (client/dist), deep links → index.html
                                                                  │
                                               Supabase PostgreSQL ◀┘   Cloudinary (images)
```

The visitor only sees the Vercel address. Vercel forwards the API calls to Render. This
matters because the admin session cookie is `SameSite=Strict` and the API only accepts one
`CLIENT_ORIGIN`, so the shop and the API must look like one address to the browser.

**No application code changes.** The only file added to the repo is `client/vercel.json`.

## 2. What you need

- GitHub access to the repository (Vercel and Render both deploy from it).
- Free accounts on **Supabase**, **Render** and **Vercel**.
- Your **Cloudinary** credentials (only needed for image uploads and demo products).
- On your own computer: Node 20.20.x and pnpm 12, with the repo cloned and `pnpm install` done.
  You run the seeds from here.

## 3. Supabase (database)

1. Create a project. Choose a region close to your Render region (e.g. Frankfurt for both).
   Save the database password.
2. Go to **Connect** and copy the **Session pooler** connection string (port **5432**). It looks
   like `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`.
   - Don't use the _Transaction pooler_ (port 6543). Prisma migrations don't work through it.
   - Don't use the _Direct connection_. It is IPv6-only, and Render can't reach it.
3. That string is your `DATABASE_URL` from now on. Replace `[YOUR-PASSWORD]` in it. If the
   password has special characters (`@ # / ? %`), URL-encode them.

## 4. Render (API)

1. **New → Web Service**, connect the repository, and choose your branch.
2. Settings:
   - **Root directory:** leave empty (repo root, because the project is a pnpm workspace).
   - **Runtime:** Node.
   - **Build command:**

     ```bash
     corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm --filter server build && pnpm --filter server db:deploy
     ```

     `--prod=false` is required. Because `NODE_ENV=production` is set, pnpm would otherwise skip
     the dev dependencies (`prisma`, `typescript`) that the build needs. `db:deploy` applies the
     Prisma migrations to Supabase.

   - **Start command:** `pnpm --filter server start`
   - **Instance type:** Free is enough for testing. It sleeps after about 15 minutes idle, and
     the first request after that takes about a minute.

3. Environment variables:

   | Name                    | Value                                                               |
   | ----------------------- | ------------------------------------------------------------------- |
   | `NODE_VERSION`          | `20.20.2`                                                           |
   | `NODE_ENV`              | `production`                                                        |
   | `DATABASE_URL`          | the Supabase session pooler string (§3)                             |
   | `CLIENT_ORIGIN`         | your Vercel address, e.g. `https://orologio-test.vercel.app` (§5.4) |
   | `CLOUDINARY_CLOUD_NAME` | from Cloudinary                                                     |
   | `CLOUDINARY_API_KEY`    | from Cloudinary                                                     |
   | `CLOUDINARY_API_SECRET` | from Cloudinary                                                     |
   | `CLOUDINARY_FOLDER`     | `orologio/test` (keeps test images apart from production)           |

   Don't set `PORT` (Render provides it) or `HOST` (the API must listen on all interfaces here).

4. Deploy. When it's live, open `https://<service>.onrender.com/api/v1/health`. It should answer.
   Write down the `onrender.com` address.

## 5. Vercel (storefront)

1. In `client/vercel.json`, replace `YOUR-API-HOST` with your Render host, e.g.
   `orologio-api.onrender.com`, and push the change.
2. **Add New → Project**, import the repository.
3. Settings:
   - **Root directory:** `client`
   - **Framework preset:** Vite
   - **Build command:** `pnpm build` · **Output directory:** `dist`
   - **Node.js version:** 20.x (Project Settings → Build and Deployment)
   - **Environment variable:** `ENABLE_EXPERIMENTAL_COREPACK` = `1`, so Vercel uses the pnpm
     version pinned in `package.json`.
   - Don't set `VITE_API_BASE_URL`. The client must keep calling `/api` on its own address.
4. Deploy. The production address (e.g. `https://orologio-test.vercel.app`) must be **exactly**
   the `CLIENT_ORIGIN` on Render: `https`, no trailing slash. If it differs, update
   `CLIENT_ORIGIN` on Render and redeploy the API.

## 6. Seed the data (from your computer)

Run these from the repo root. Each line passes the variables only to that command, so your
local `server/.env` is not changed.

```bash
DATABASE_URL='<supabase session pooler string>' ADMIN_USERNAME='owner' ADMIN_PHONE='0555000000' ADMIN_PASSWORD='<strong password>' ADMIN_NAME='Owner' pnpm --filter server db:seed
```

```bash
DATABASE_URL='<supabase session pooler string>' pnpm --filter server db:seed:categories
```

```bash
DATABASE_URL='<supabase session pooler string>' pnpm --filter server db:seed:delivery
```

```bash
DATABASE_URL='<supabase session pooler string>' pnpm --filter server db:seed:pages
```

Optional demo catalog (needs the Cloudinary variables too):

```bash
DATABASE_URL='<supabase session pooler string>' CLOUDINARY_CLOUD_NAME='…' CLOUDINARY_API_KEY='…' CLOUDINARY_API_SECRET='…' CLOUDINARY_FOLDER='orologio/test' pnpm --filter server db:seed:demo-products
```

Then check that it works:

- `https://<project>.vercel.app/fr/shop` loads products. Reloading the page doesn't give a 404.
- `https://<project>.vercel.app/fr/admin/login` lets you sign in, and admin changes save.
- A test order can be placed from the checkout.

## 6.1 Known limitations (fine for testing, not for production)

- **Admin only works on the main Vercel address.** Preview deployments
  (`…-git-branch-….vercel.app`) don't match `CLIENT_ORIGIN`, so admin changes are refused there.
- **Rate limits are shared.** The API trusts one proxy hop (`trust proxy` = 1). Behind Vercel
  plus Render's load balancer, it may see Vercel's address instead of each visitor's. Login and
  order rate limits can then apply to all testers together. If you get locked out, wait for the
  limit window or restart the Render service.
- **No Nginx security headers.** The Content-Security-Policy and HSTS from
  `deploy/nginx/orologio-security-headers.conf` don't apply on Vercel.
- **The Render API is also reachable directly** at `onrender.com`. Give testers only the Vercel
  address.
- **Free tiers:** Render sleeps when idle. A Supabase free project pauses after about a week
  without activity (restore it from the dashboard).
- **Use test data only.** Don't enter real customer orders here.

## 7. Remove the test deployment

Do this when the VPS production deployment (`docs/DEPLOYMENT.md`) is live.

1. **Repository:** delete `client/vercel.json` and this file (`docs/TEST_DEPLOYMENT.md`).
   Remove the test-deployment notes from `docs/PROGRESS.md`, and the link in `README.md` if
   you added one.
2. **Vercel:** Project → Settings → delete the project.
3. **Render:** the service → Settings → delete the web service.
4. **Supabase:** Project Settings → delete the project. Export anything you want to keep
   first. Never copy test data into the production database: production starts from its own
   migrations and seeds.
5. **Cloudinary:** delete the `orologio/test` folder.
6. **Credentials:** change the Cloudinary API secret if it was used on Render. Don't reuse the
   test admin password in production.
7. Check that nothing still points at the test deployment:

   ```bash
   grep -rn "vercel\|onrender\|supabase" --exclude-dir=node_modules --exclude-dir=.git .
   ```
