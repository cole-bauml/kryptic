# Kryptic Chromium extension

This folder is a Manifest V3 extension that loads directly in Chrome, Chromium, Edge, Brave, and other Chromium browsers.

## Install locally

1. Start the Kryptic web app and server.
2. For local development, keep `is_local_dev = true` in `config.js`. The production web app is `https://krypticvault.app`; API requests go to `https://api.krypticvault.app`. Before using production, set it to `false` here and in the web and server config files. Keep all three flags aligned.
3. Open `chrome://extensions` (or the equivalent extensions page in your browser).
4. Turn on **Developer mode**, choose **Load unpacked**, and select this `extension` folder.
5. The extension opens Kryptic. Sign into the website, unlock your vault, then choose **Authorize this extension**.
6. Pin the Kryptic icon. Open its popup, enter your vault passphrase, and use the **Use Kryptic** button shown on login forms.

If the first authorization tab was closed, use the extension popup's **Sign in & connect browser** or **Connect this browser** action.

## Included features

- Autofill suggestions are matched against the current website hostname. Kryptic only fills after you select an entry.
- Signup and password-change forms are heuristically detected and offer a save prompt. On sign-in forms, Kryptic checks the unlocked vault for a matching website and username; if none is found, it offers to save the login. If the vault is locked, the login waits in the extension popup until you unlock and review it.
- Generates a random 24-character password on registration fields marked as new-password/confirm fields.
- Uses the website account sign-in flow, including passkeys, to authorize the extension. Passkeys sign you into the account; the separate vault passphrase is still required to decrypt passwords.
- Account Security in the website lists connected extension sessions and can revoke them immediately.

## Local security model

- The extension receives a one-time, two-minute pairing code from the website. The extension redeems it directly with the API; the long-lived bearer token is never sent through page JavaScript.
- The API stores only a hash of the extension token. Each request checks that its session is still present, so revoking it blocks future vault reads and writes.
- The server transfers only the existing AES-GCM encrypted vault. The extension decrypts and re-encrypts it locally using the same PBKDF2-SHA-256 (600,000 iterations) and AES-GCM format as the web app.
- The extension token and API origin persist in extension-local storage. While unlocked, the vault entries and passphrase are held in `chrome.storage.session` (browser memory, cleared when the browser exits), and an inactivity alarm locks them after 15 minutes. You can lock it from the popup at any time.
- The extension needs access to pages where you sign in to detect forms. Its content script only reads candidate username/password fields for login fill actions or new-account save prompts. Saved credentials are never sent to the visited website until you choose an entry to fill.
- New credentials are not written automatically on form submission. The extension stages the detected login and waits for you to confirm in its prompt or popup.

This is an early implementation. Website form detection varies, and extension security has not had an independent audit. Review the source in this folder and server extension routes before using it with sensitive accounts.
