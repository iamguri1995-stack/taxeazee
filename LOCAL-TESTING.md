# Test the website on your own computer

## One-time setup (about 20 minutes)
1. Install **Node.js LTS** from https://nodejs.org (click Next until done).
2. Install **Docker Desktop** from https://www.docker.com/products/docker-desktop and open it.
   It must say "Engine running" (bottom left) before you continue.
   On Windows it may ask to install WSL – say yes and restart the computer.
3. Unzip `compliance-platform.zip` to a simple folder, e.g. `C:\TaxEazee`.

## Start the website
- **Windows:** double-click `START-WEBSITE.bat`.
- **Mac/Linux:** run `./start-website.sh` in a terminal.

The first start downloads the database (2–3 GB) and takes 5–15 minutes.
After that it starts in under a minute. The browser opens **http://localhost:3100**.
Keep the black window open while testing.

## Become the admin
1. On the website click **Log in → Create account** and register with your email.
   (No real email is sent on your computer – any email works. To see the emails the
   site would send, open http://localhost:54324.)
2. Double-click `MAKE-ME-ADMIN.bat`, type the same email, press Enter.
3. Log out and log in again. You now see **Admin** (orders, customers, pricing,
   content, Return filing desk…).

To test as a customer, register a second account with another email
(e.g. `client@test.com`) in a different browser or a private window.

## Things to try
- Admin → Content: check your business details, add your UPI ID.
- As customer: book a service, upload a document, see the order.
- As admin: approve the document, mark payment received, change status to Filed.
- Admin → Return filing desk: upload a GSTR-1 Excel (offline template) and check the JSON.

## Stop
Press **Ctrl+C** in the black window, then double-click `STOP-DATABASE.bat`.
Your test accounts and data are kept for next time.

## Notes
- Online payments (Razorpay), real emails and WhatsApp messages are switched off
  locally – they need your accounts and keys when the site goes live.
- Everything here is only on your computer. Nothing is visible on the internet.
