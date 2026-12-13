# Telegram Bot Setup (Free, Unlimited Friends, 2 Minutes)

No Meta Developers login, no Facebook verification, no 5-friend limit!

## Step 1 — Create Your Bot with `@BotFather`

1. Open Telegram → search **`@BotFather`** (verified blue tick).
2. Send **`/newbot`**.
3. Enter a display name (e.g. `CVRP CSE 4th Sem`).
4. Enter a username ending in `bot` (e.g. `cvrp_cse4_attendance_bot`).
5. Copy the **Bot Token** (looks like `1234567890:AAH...`).

## Step 2 — Add the Token in Netlify

Open **[cvatt Environment Variables](https://app.netlify.com/projects/cvatt/configuration/env)** → **Add a variable**:
- **Key:** `TELEGRAM_BOT_TOKEN`
- **Scopes:** `Functions`
- **Contains secret values:** Checked
- **Value:** *(paste your Bot Token into **Production**)*
- Click **Create variable**, then redeploy **`cvatt`**.

## Step 3 — Set the Webhook (1 Link in Browser)

Open this URL once in your browser (replace `<YOUR_BOT_TOKEN>`):

```text
https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook?url=https://cvatt.netlify.app/api/telegram/webhook
```

You should see: `{"ok":true,"result":true,"description":"Webhook was set"}`.

## Step 4 — Use & Sync

- Share your bot link (`https://t.me/<your_bot_username>`) with all your friends!
- Everyone gets **1-tap buttons** (`today`, `status`, `all p`, `all a`, `clear`).
- Commands: `p os`, `a 2`, `off cn`, `gr1` / `gr2` / `gr3`, `name Rahul`, `/id`.
- To sync with **https://cvatt.netlify.app**: send **`/id`** in Telegram, copy `tg:...`, tap **4th Sem CSE** in the web app, paste it into **Telegram Sync ID**, and save.
