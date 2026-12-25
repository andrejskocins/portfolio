# Guestbook backend

A Cloudflare Worker with a D1 (SQLite) database. Until you deploy it, the guestbook window opens the visitor's email program instead.

You need a Cloudflare account and Node.js. Use Windows PowerShell for everything below.

## Deploy

1. Go to this folder and sign in. A browser window opens.

   ```powershell
   cd "C:\Users\kocin\Documents\portfolio\Portfolio — Win95 desktop-html\guestbook-server"
   npx.cmd wrangler login
   ```

2. Create the database.

   ```powershell
   npx.cmd wrangler d1 create portfolio-guestbook
   ```

   Copy the `database_id` it prints into `wrangler.toml`, replacing `PASTE_DATABASE_ID_HERE`. If it offers to edit the file for you, say no. The id is not a secret.

3. Create the tables, then deploy.

   ```powershell
   npx.cmd wrangler d1 execute portfolio-guestbook --remote --file=schema.sql
   npx.cmd wrangler deploy
   ```

   Note the address it prints, like `https://portfolio-guestbook.YOUR-NAME.workers.dev`.

4. Make two different random secrets. Run this twice and save both in your password manager.

   ```powershell
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
   ```

   Store them. Each command asks for the value: paste one, press Enter.

   ```powershell
   npx.cmd wrangler secret put ADMIN_TOKEN
   npx.cmd wrangler secret put HASH_SECRET
   ```

5. Check it. You should see an empty `entries` list and a `token`.

   ```powershell
   $api = "https://portfolio-guestbook.YOUR-NAME.workers.dev"
   Invoke-RestMethod "$api/entries"
   ```

6. In `apps/guestbook.js`, set `ENDPOINT` to that address with no slash at the end. Commit and push.

Never put the secrets in a file in this repo.

## Approve or delete entries

New entries stay hidden until you approve them. There is no notification, so check now and then.

```powershell
$api = "https://portfolio-guestbook.YOUR-NAME.workers.dev"
$h = @{ Authorization = "Bearer " + (Read-Host "Admin token") }

(Invoke-RestMethod "$api/admin/entries" -Headers $h).entries | Format-List      # waiting
Invoke-RestMethod "$api/admin/entries/12/approve" -Method Post -Headers $h      # approve number 12
Invoke-RestMethod "$api/admin/entries/12" -Method Delete -Headers $h            # delete it for good
(Invoke-RestMethod "$api/admin/entries?status=approved" -Headers $h).entries    # already public
```

## Settings

In `wrangler.toml`, then deploy again:

- `ALLOWED_ORIGINS`: sites that may use the guestbook, matched exactly. Add your own domain here if you get one. Remove `http://localhost:8765` if you no longer test locally.
- `AUTO_APPROVE`: `"true"` publishes entries at once. Not recommended.

Length, link and rate limits are constants at the top of `worker.js`.

## What is stored

Name, message, picture choice and time. To limit spam to 3 entries an hour, the worker also keeps a salted hash of the IP address. The salt changes every hour and an hourly job deletes old hashes, so none lasts longer than about two hours. Cloudflare, as the host, handles the visitor's real IP address.

## Test on your computer

From the project folder, with Node 22.13 or newer:

```powershell
node --test guestbook-server/test.mjs
node guestbook-server/mock.mjs
```

The second command runs a pretend backend with made-up entries. Set `ENDPOINT` to `http://localhost:8811` while you try it, and set it back before you commit.
