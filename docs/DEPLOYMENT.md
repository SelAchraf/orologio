# OROLOGIO — Deployment, backups and rollback

How to install OROLOGIO on one Linux server, release new versions, go back to an earlier one, and
back up and restore the database. The setup is decision D-048. The files it uses are in
[`deploy/`](../deploy):

| File                                          | Goes to                               | Purpose                                                 |
| --------------------------------------------- | ------------------------------------- | ------------------------------------------------------- |
| `deploy/nginx/orologio.conf`                  | `/etc/nginx/sites-available/orologio` | HTTPS site: serves the shop, forwards the API           |
| `deploy/nginx/orologio-security-headers.conf` | `/etc/nginx/snippets/`                | Security headers, including the Content-Security-Policy |
| `deploy/systemd/orologio-api.service`         | `/etc/systemd/system/`                | Runs the API and restarts it if it stops                |
| `deploy/scripts/release.sh`                   | used from the current release         | Builds and switches to a new version                    |
| `deploy/scripts/rollback.sh`                  | used from the current release         | Goes back to the previous version                       |
| `deploy/scripts/backup-db.sh`                 | used from the current release         | Backs up the database                                   |
| `deploy/scripts/restore-db.sh`                | used from the current release         | Restores a backup into an empty database                |

Replace `example.dz` with the real domain everywhere below and in `orologio.conf`.

## 1. How it fits together

```
visitor ──HTTPS──▶ Nginx (ports 80/443)
                    ├─ /api/*, /robots.txt, /sitemap.xml ──▶ API: Node, 127.0.0.1:4000 (systemd)
                    └─ everything else ──▶ client build: /srv/orologio/current/client/dist
                                                              │
                                     PostgreSQL 16 (localhost) ◀┘   Cloudinary (product images)
```

These points are requirements, not preferences. Each one comes from how the code works:

- **One domain for the shop and the API.** The admin session cookie is `SameSite=Strict` (D-013),
  and `CLIENT_ORIGIN` must be exactly `https://example.dz`: CORS, the CSRF check on admin changes,
  the sitemap and robots.txt all use it. `www.example.dz` redirects to the bare domain.
- **Exactly one reverse proxy in front of the API.** The API trusts one proxy hop to find the
  visitor's address (`trust proxy` = 1). Nginx overwrites `X-Forwarded-For`, and the API listens
  on `127.0.0.1` only (`HOST`), so nobody can reach it directly with a forged address and slip
  past the sign-in and order rate limits.
- **One API process.** Rate-limit counters are kept in memory. Running two processes would give
  each visitor two sets of limits. Moving the counters to a shared store would be needed first.
- **`NODE_ENV=production`.** This makes the session cookie `Secure` (HTTPS only).

### Folders on the server

```
/srv/orologio/
├── repo.git/              mirror of the Git repository (fetched at each release)
├── releases/
│   ├── 20261201T090000Z-ab12cd3/   one folder per release: code, dependencies, builds
│   └── …                           the five newest are kept
├── current -> releases/…  the release in service (Nginx and systemd follow this link)
├── shared/server.env      production settings, linked into each release as server/.env
└── releases.log           one line per release and rollback
/var/backups/orologio/     database backups (orologio-<UTC time>-<label>.dump + .sha256)
```

## 2. What you need

- A VPS running **Ubuntu 24.04 LTS** with at least **2 GB of RAM** (the client build needs it)
  and 20 GB of disk, reachable over SSH with a key. Any provider works.
- The **domain**, with DNS `A` (and `AAAA` if the server has IPv6) records for `example.dz` and
  `www.example.dz` pointing at the server.
- Read access to the Git repository from the server: a **deploy key** (read-only SSH key) added to
  the repository.
- The **Cloudinary** credentials (cloud name, API key, API secret).
- Somewhere **off the server** for backup copies: any storage `rclone` supports (an S3-compatible
  bucket, Google Drive, Backblaze B2, another server over SFTP…).

## 3. First installation

Run as a user with `sudo`, unless a step says otherwise.

### 3.1 System, firewall, automatic security updates

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql git curl python3 rclone certbot unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades       # answer Yes
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

Only ports 22, 80 and 443 are open. PostgreSQL and the API listen on the server itself only.

### 3.2 Node.js 20 and pnpm

The repository pins Node.js 20.20 (`.nvmrc`) and pnpm 12.18 (`packageManager` in `package.json`).

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable                       # provides pnpm at the pinned version
node --version                             # v20.20.x or later 20.x
```

### 3.3 PostgreSQL

Ubuntu 24.04 ships PostgreSQL 16, which only listens on localhost by default. Create the
application's role and database:

```bash
sudo -u postgres psql -c "CREATE ROLE orologio LOGIN PASSWORD 'CHOOSE-A-LONG-RANDOM-PASSWORD'"
sudo -u postgres psql -c "CREATE DATABASE orologio OWNER orologio"
```

Generate the password with `openssl rand -base64 32 | tr -d '/+='` and keep it for 3.6.

### 3.4 The `orologio` user and folders

The API runs as an unprivileged `orologio` user that owns the releases and backups.

```bash
sudo adduser --system --group --home /srv/orologio --shell /bin/bash orologio
sudo mkdir -p /srv/orologio/releases /srv/orologio/shared /var/backups/orologio /var/www/certbot
sudo chown -R orologio:orologio /srv/orologio /var/backups/orologio
sudo chmod 700 /srv/orologio/shared /var/backups/orologio
```

Allow it to restart the API, and nothing else, without a password:

```bash
echo 'orologio ALL=(root) NOPASSWD: /usr/bin/systemctl restart orologio-api' |
  sudo tee /etc/sudoers.d/orologio && sudo chmod 440 /etc/sudoers.d/orologio
```

### 3.5 The repository mirror

As `orologio` (`sudo -iu orologio`), create a deploy key, add its public half to the repository
as a read-only deploy key, then mirror the repository:

```bash
ssh-keygen -t ed25519 -N '' -f ~/.ssh/id_ed25519 && cat ~/.ssh/id_ed25519.pub
git clone --mirror git@github.com:OWNER/orologio.git /srv/orologio/repo.git
git clone /srv/orologio/repo.git /tmp/orologio-bootstrap    # its deploy/ files are used in 3.7–3.9
```

### 3.6 Production settings

As `orologio`, create `/srv/orologio/shared/server.env` (one `KEY=value` per line, no `export`) and
make it readable by `orologio` only (`chmod 600`):

```ini
NODE_ENV=production
HOST=127.0.0.1
PORT=4000
CLIENT_ORIGIN=https://example.dz
DATABASE_URL=postgresql://orologio:THE-PASSWORD-FROM-3.3@127.0.0.1:5432/orologio
SESSION_TTL_HOURS=12
CLOUDINARY_CLOUD_NAME=…
CLOUDINARY_API_KEY=…
CLOUDINARY_API_SECRET=…
CLOUDINARY_FOLDER=orologio/products
```

| Setting             | Required          | Meaning                                                              |
| ------------------- | ----------------- | -------------------------------------------------------------------- |
| `NODE_ENV`          | yes               | `production`: `Secure` cookies, info-level logs                      |
| `HOST`              | yes in production | `127.0.0.1`: only Nginx reaches the API (D-048)                      |
| `PORT`              | no (4000)         | Must match `proxy_pass` in `orologio.conf`                           |
| `CLIENT_ORIGIN`     | yes               | The public origin, exactly (`https://example.dz`, no trailing slash) |
| `DATABASE_URL`      | yes               | `postgresql://` connection string                                    |
| `SESSION_TTL_HOURS` | no (12)           | Admin session lifetime, at most 720                                  |
| `CLOUDINARY_*`      | for uploads       | Image uploads answer 503 until all three credentials are set (D-012) |

The client needs no settings: it calls the API on the same origin (`/api`).

### 3.7 The API service

```bash
sudo cp /tmp/orologio-bootstrap/deploy/systemd/orologio-api.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable orologio-api
```

It is started by the first release (3.9).

### 3.8 HTTPS certificate and Nginx

Get the first certificate while Nginx is stopped (port 80 is free), then install the site:

```bash
sudo systemctl stop nginx
sudo certbot certonly --standalone -d example.dz -d www.example.dz -m OWNER-EMAIL --agree-tos
sudo cp /tmp/orologio-bootstrap/deploy/nginx/orologio-security-headers.conf /etc/nginx/snippets/
sudo cp /tmp/orologio-bootstrap/deploy/nginx/orologio.conf /etc/nginx/sites-available/orologio
sudo sed -i 's/example\.dz/REAL-DOMAIN/g' /etc/nginx/sites-available/orologio   # e.g. orologio\.dz
sudo ln -s /etc/nginx/sites-available/orologio /etc/nginx/sites-enabled/orologio
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl start nginx
```

Switch renewals to the running Nginx (no downtime) and reload it after each renewal:

```bash
sudo certbot reconfigure --cert-name example.dz --webroot -w /var/www/certbot \
  --deploy-hook "systemctl reload nginx"
sudo certbot renew --dry-run
```

Certbot's timer renews the certificate automatically before it expires.

### 3.9 First release

As `orologio`, deploy a tag (create it first on your computer: `git tag v1.0.0 && git push --tags`).
No release exists yet, so run the script from the temporary checkout made in 3.5 (refresh it
first), then delete that checkout:

```bash
git -C /tmp/orologio-bootstrap pull --quiet
/tmp/orologio-bootstrap/deploy/scripts/release.sh v1.0.0
rm -rf /tmp/orologio-bootstrap
```

From then on, use `/srv/orologio/current/deploy/scripts/release.sh`. The script builds the release,
backs up the (empty) database, applies all migrations, links `current` and starts the API. It ends
with `==> released v1.0.0`.

### 3.10 First data

As `orologio`, in `/srv/orologio/current/server`. The owner's account comes first (D-042). Type the
password at the prompt so it stays out of the shell history:

```bash
cd /srv/orologio/current/server
read -rsp 'Owner password (12+ characters): ' ADMIN_PASSWORD && echo
ADMIN_USERNAME=owner-username ADMIN_PHONE=05XXXXXXXX ADMIN_NAME='Owner Name' \
  ADMIN_PASSWORD="$ADMIN_PASSWORD" pnpm db:seed
unset ADMIN_PASSWORD
pnpm db:seed:categories         # also uploads the category pictures to Cloudinary (skipped with a warning if not set)
pnpm db:seed:brands             # the brands and their logos, same Cloudinary rules as the categories
pnpm db:seed:delivery           # indicative fees; the owner adjusts them in the admin
pnpm db:seed:pages              # pages created PUBLISHED with [À compléter : …] markers (D-052): complete them before going public
pnpm db:seed:settings           # store contact details and links; fills only empty fields, never the owner's admin edits
```

Do not run `db:seed:demo-products` in production.

**Moving existing data instead.** To bring over a database that already has content (for example
from a staging server), take a backup there (`backup-db.sh manual`), copy the file to the server,
and restore it into the empty production database with `restore-db.sh` (section 6.3) instead of
seeding. Then run the release again so any newer migrations apply. Before the first deployment
of D-042 on existing data, check that the oldest active admin is the owner's account. If it isn't,
run `pnpm user:transfer-super-admin -- <from> <to>`.

### 3.11 Daily backups

As `orologio`, configure the off-server copy once (`rclone config`, for example a remote named
`offsite`), then add this line to its crontab (`crontab -e`):

```cron
15 2 * * * OROLOGIO_BACKUP_REMOTE=offsite:orologio-backups /srv/orologio/current/deploy/scripts/backup-db.sh daily 2>&1 | logger -t orologio-backup
```

This runs every night at 02:15 server time. It keeps 30 days of backups on the server
(`OROLOGIO_BACKUP_KEEP_DAYS`) and copies each new one off the server. Retention of the off-server
copies is set on the storage side. Check the result with `journalctl -t orologio-backup`.

### 3.12 Checks before opening the shop

- `curl -sI https://example.dz/fr` shows `Strict-Transport-Security` and
  `Content-Security-Policy`. `curl -s https://example.dz/robots.txt` and `/sitemap.xml` list
  `https://example.dz/…` addresses. `http://` and `www.` addresses redirect to `https://example.dz`.
- `curl -s https://example.dz/api/v1/health/ready` answers `{"status":"ok","database":"ok"}`.
- From another machine, `curl -m 5 http://SERVER-IP:4000/api/v1/health` fails (the API is not
  reachable directly).
- The owner signs in, uploads a product image (Cloudinary works), and fills in settings, delivery
  fees and the pages. Every `[À compléter : …]` / `[يُستكمل: …]` marker is replaced before the
  pages are published (TASKS, Phase 7).
- One real order from a phone: checkout, confirmation, then confirm → delivered in the admin, and
  one boutique sale. Cancel both afterwards so stock returns.
- A restore test (section 6.2) passes with the first nightly backup.
- Add the site to Google Search Console and submit `https://example.dz/sitemap.xml`.

## 4. Releasing a new version

On your computer: `pnpm check` passes, the change is merged into `main`, then tag it:

```bash
git tag v1.1.0 && git push origin v1.1.0
```

On the server, as `orologio`:

```bash
/srv/orologio/current/deploy/scripts/release.sh v1.1.0
```

What it does, in order (the shop keeps running until step 4):

1. Fetches the tag into `repo.git` and checks it out into a new `releases/<time>-<commit>` folder.
2. Links `shared/server.env` in, runs `pnpm install --frozen-lockfile` and `pnpm build`.
3. Backs up the database (`…-pre-release.dump`), then applies pending migrations (`prisma migrate deploy`).
4. Points `current` at the new folder and restarts the API. Nginx serves the new client at once.
5. Waits up to 30 s for `/api/v1/health/ready`. If the API is not ready, it points `current` back
   at the previous release, restarts it, and stops with an error.

If anything fails in steps 1–3, `current` is untouched and the shop keeps running the previous
version. Fix the problem and run the script again.

Visitors who have the shop open keep the old page until their next navigation. Pages they open
after the release load the new version, because `index.html` is never cached.

Check after each release: `tail -n 3 /srv/orologio/releases.log`, one page of the shop, and the
admin dashboard. Watch `journalctl -u orologio-api -f` for a few minutes.

## 5. Rollback

### 5.1 Code only (most cases)

```bash
/srv/orologio/current/deploy/scripts/rollback.sh              # the release before the current one
/srv/orologio/current/deploy/scripts/rollback.sh 20261201T090000Z-ab12cd3   # a given release
```

It switches `current` back, restarts the API, waits for it to be ready and logs the rollback.
The database is not touched.

**Migrations are never undone automatically.** Prisma migrations only go forward. A migration that
only adds things (a table, an optional column, an index) leaves the database usable by the
previous code, so a code rollback is enough. Read the migrations of the release you are leaving
(`releases/<folder>/server/prisma/migrations/`): if one renames or removes something, or changes
data the old code reads, roll back the database as well (5.2).

### 5.2 Code and database

Use this when the previous code cannot run on the migrated database, or when a release damaged data.
**Orders and sales made since the pre-release backup are lost**, so first write down what
`/fr/admin/orders` shows since the release time (or keep the damaged database aside, as below, to
copy them back by hand).

As `orologio`:

```bash
ls -1t /var/backups/orologio/*pre-release.dump | head -n 3     # the backup taken by the release
sudo -u postgres psql -c "CREATE DATABASE orologio_restored OWNER orologio"
/srv/orologio/current/deploy/scripts/restore-db.sh \
  /var/backups/orologio/orologio-<time>-pre-release.dump \
  "postgresql://orologio:PASSWORD@127.0.0.1:5432/orologio_restored"
```

Then point the shop at the restored database and go back to the previous code:

1. In `shared/server.env`, change the database name in `DATABASE_URL` to `orologio_restored`.
2. Run `rollback.sh`. It restarts the API on the restored database with the previous code.
3. Keep the old `orologio` database until you are sure nothing in it is needed. Drop it later with
   `sudo -u postgres dropdb orologio`.

### 5.3 The server is lost

Install a new server (section 3, skipping 3.10). Copy the newest backup from the off-server storage
(`rclone copy offsite:orologio-backups/<file> /var/backups/orologio/`, with its `.sha256`), restore
it into the empty `orologio` database (6.3), then run `release.sh` with the tag that was in service
(the last line of the old `releases.log`, or the newest tag). Point the DNS at the new server if
its address changed.

## 6. Backups and restore tests

### 6.1 What is backed up

- **The database**: everything the shop knows (catalog, stock, orders, sales, accounts, settings,
  pages). `backup-db.sh` writes a compressed `pg_dump` file plus a SHA-256 checksum, checks that
  `pg_restore` can read it, deletes backups older than 30 days, and copies the new file off the
  server when `OROLOGIO_BACKUP_REMOTE` is set. Files are readable by `orologio` only.
- **Product images** are stored in Cloudinary, not on the server; the database keeps their
  addresses. Cloudinary keeps them independently of the server.
- **`shared/server.env`**: keep a copy of its values in the owner's password manager. It holds the
  database password and the Cloudinary secret, and is not in the backups.
- The code is in Git; nothing else on the server needs a backup.

When backups run: every night (3.11), before every release (`pre-release`), and by hand before any
risky manual operation: `backup-db.sh manual`.

### 6.2 Monthly restore test

A backup counts only if it restores. Once a month, and after any change to the backup setup:

```bash
sudo -u postgres psql -c "CREATE DATABASE orologio_restore_test OWNER orologio"
/srv/orologio/current/deploy/scripts/restore-db.sh \
  "$(ls -1t /var/backups/orologio/*-daily.dump | head -n 1)" \
  "postgresql://orologio:PASSWORD@127.0.0.1:5432/orologio_restore_test"
sudo -u postgres dropdb orologio_restore_test
```

The script checks the checksum, restores in a single transaction that stops at the first error,
then prints the row counts of the main tables in the restored copy and in the live database. They
should match, except for activity since the backup. Note the date and result in the shop's
operations log. Once a quarter, run the same test with a file fetched from the off-server storage.

### 6.3 Restoring for real

`restore-db.sh` only writes into an empty database and refuses the database named in
`shared/server.env`, so a restore cannot overwrite the shop by mistake. Restore into a new database,
then switch `DATABASE_URL` to it and restart the API (`sudo systemctl restart orologio-api`), as in
5.2. Section 5.3 covers a new server's empty database.

## 7. Day-to-day operations

| Task                         | Command (as `orologio` unless noted)                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| API logs                     | `journalctl -u orologio-api -f` (sudo)                                                                                            |
| Web server logs              | `/var/log/nginx/access.log`, `error.log` (sudo)                                                                                   |
| Health                       | `curl -s https://example.dz/api/v1/health/ready`                                                                                  |
| Restart the API              | `sudo systemctl restart orologio-api`                                                                                             |
| Change a setting             | edit `shared/server.env`, then restart the API                                                                                    |
| Which version is live        | `cat /srv/orologio/current/RELEASE`; history in `releases.log`                                                                    |
| Migration state              | `cd /srv/orologio/current/server && pnpm db:status`                                                                               |
| Owner locked out             | `cd /srv/orologio/current/server && pnpm user:reset-super-admin-password -- <username>` (prints a temporary password once; D-042) |
| Hand the shop to a new owner | `pnpm user:transfer-super-admin -- <from> <to>` (D-042)                                                                           |
| Backup now                   | `/srv/orologio/current/deploy/scripts/backup-db.sh manual`                                                                        |

Logs never contain the session cookie or the `Cookie` header (they are redacted). Ubuntu installs
security updates by itself (3.1). Reboot when `/var/run/reboot-required` exists. The API, Nginx
and PostgreSQL all start again on their own.
