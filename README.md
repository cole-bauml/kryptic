# Kryptic

Kryptic is a free, open-source password manager for everyday use. Save website and app logins in an encrypted vault, find them in one place, and fill them from a Chromium browser extension.

Kryptic is community-developed and the source code is public. There are no paid tiers or subscriptions. Self-hosting is a future plan; it is not a supported deployment option yet. The instructions below are for running the project locally while developing it.

## What you can do

- Add, edit, search, favorite, and remove passwords from the web vault.
- Keep each login's website or app name, URL, username/email/phone, password, two-factor status, entry or changed date, and notes.
- Import CSV, TSV, TXT, XLSX, XLS, and ODS files. Review and edit detected entries before choosing what to save.
- Optionally use AI to match spreadsheet column headings to Kryptic fields. AI receives headings only, never password rows or notes.
- Use the Chromium extension to find and fill a saved login after you choose it. It can suggest a strong password on signup forms and offer to save a login after signup or a sign-in when the vault has no matching entry.
- Sign in to your Kryptic account with an email code or a passkey. An authenticator app can add another account sign-in check.

**Available today:** the web app and Chrome and Chromium-based browser extension. A mobile app is planned and is not available yet.

## How privacy works

Your vault has a separate passphrase. The browser uses it to encrypt your vault before syncing it. The server stores the encrypted vault and your account email; it does not receive the vault passphrase or readable password entries. The passphrase cannot be reset by Kryptic, so keep it somewhere safe.

Account sign-in and vault unlocking are separate. An email code or passkey signs you into your account. You still need your vault passphrase to decrypt your passwords. The authenticator app protects account sign-in; it is separate from two-factor settings saved for individual websites.

Import files are read and reviewed in your browser. They are not uploaded by the import flow. If you choose optional AI column mapping, only the column headings are sent to the OpenAI API. OpenAI retention policies apply to that request; `store: false` does not mean zero retention. You can leave AI mapping off and map the columns yourself.

The extension transfers only the encrypted vault from the API and decrypts it locally after you unlock it. It keeps unlocked data in extension session storage, locks after 15 minutes of inactivity, and can be locked from the popup. Review [SECURITY.md](./SECURITY.md) for implementation details, limitations, and production requirements. Kryptic has not had an independent security audit.

## Run locally

### Requirements

- Node.js 22 or newer
- MongoDB
- A Resend API key and verified sender address for email sign-in codes
- An OpenAI API key is optional and only needed for AI import column mapping

### Start the web app and API

1. Clone this repository and install each package's dependencies:

   ```sh
   cd server && npm install
   cd ../web && npm install
   ```

2. Configure the API environment:

   ```sh
   cp server/.env.example server/.env
   ```

   Set the MongoDB connection string, independent random `JWT_SECRET` and `AUTH_CODE_SECRET` values, a base64-encoded 32-byte `TOTP_ENCRYPTION_KEY`, and your Resend sender settings. The local and production web origins are selected by the `is_local_dev` source flags, not by `.env`. Set `OPENAI_API_KEY` only if you want optional AI column mapping. Keep `server/.env` private and out of version control.

3. Start MongoDB, then run the API in one terminal:

   ```sh
   cd server && npm run dev
   ```

4. Run the web client in another terminal:

   ```sh
   cd web && npm run dev
   ```

5. Open the Vite URL, usually `http://localhost:5173`, and choose **Open the app** or visit `/app`.

The Vite proxy is for local development. This setup is not a production deployment guide. Self-hosting with production-ready deployment instructions is planned for the future. See [SECURITY.md](./SECURITY.md) before configuring any deployment.

## Load the Chromium extension

1. Start the local web app and API using the instructions above.
2. Keep `is_local_dev = true` in `extension/config.js` for local development. When switching to the production domain, set it to `false` in all three config files as described above.
3. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the `extension/` folder.
4. Sign in to the web app, unlock your vault, and authorize the browser when prompted.
5. Open a website sign-in page and choose **Use Kryptic** to see matching logins. On signup pages, the extension can suggest a strong password. Review and confirm any password it offers to save.

For extension setup, behavior, and its local data model, see [extension/README.md](./extension/README.md).

## Project layout

```text
web/        React web app and landing page
server/     Node.js, Express, and MongoDB API
extension/  Load-unpacked Chromium extension
SECURITY.md Security implementation report and limitations
```

## Plans

- Add supported self-hosting and deployment documentation.
- Bring Kryptic to mobile devices.
- Continue improving password import, sign-in detection, and extension usability.

Kryptic is free and open source. Follow development or contribute at [github.com/cole-bauml/kryptic](https://github.com/cole-bauml/kryptic).
