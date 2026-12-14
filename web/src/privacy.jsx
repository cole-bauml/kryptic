import React from 'react';
import { ArrowLeft, ExternalLink, LockKeyhole, ShieldCheck } from 'lucide-react';

const sections = [
  {
    title: 'Information Kryptic handles',
    content: <>
      <p><b>Account information.</b> Kryptic stores your email address so you can create an account, receive sign-in codes, and manage account security.</p>
      <p><b>Your vault.</b> A vault entry can contain a website or app name, URL, username, password, two-factor status, dates, notes, and favorites. Your browser encrypts the vault before sync. The server stores the encrypted vault plus the salt, initialization vector, encryption settings, and revision data needed to sync it.</p>
      <p><b>Sign-in and security information.</b> Kryptic stores verification-code hashes and expiry data, passkey public credential information, encrypted authenticator secrets, and connected-extension session records. It does not receive your passkey's private credential or biometric data.</p>
    </>
  },
  {
    title: 'How Kryptic uses information',
    content: <>
      <p>Kryptic uses account information to authenticate you, deliver email codes, protect your account, sync your encrypted vault, and operate the features you choose. It does not sell your personal information or use it for targeted advertising. The current codebase does not include product analytics or advertising trackers.</p>
      <p>Sign-in email codes are delivered by Resend. Codes expire after 10 minutes and are stored as hashes for verification. Passkeys and an authenticator app are optional account security features. The authenticator protects account sign-in; it does not decrypt your vault.</p>
    </>
  },
  {
    title: 'Encryption and imports',
    content: <>
      <p>Your vault passphrase is separate from account sign-in. It is used in your browser to encrypt and decrypt your vault. Kryptic's server does not receive that passphrase or readable vault entries during normal sync. If you forget the passphrase, Kryptic cannot reset it or recover the encrypted vault.</p>
      <p>Spreadsheet and text imports are parsed and reviewed in your browser. The file and password rows are not uploaded by the import flow. If you choose optional AI column mapping, Kryptic sends only the column headings to OpenAI, not the file, password rows, usernames, URLs, or notes. OpenAI processes those headings under its own API data practices. AI mapping can be left off.</p>
    </>
  },
  {
    title: 'Browser extension',
    content: <>
      <p>The Chromium extension runs on websites where you sign in. It reads the current site's hostname locally to match saved passwords, and reads relevant visible form fields to detect sign-in, signup, or password-change activity. It does not build or send a browsing history. Candidate credentials are handled by the extension locally while you review them. They are added to your encrypted vault only after you choose to save. Autofill happens only after you select a saved login.</p>
      <p>The extension stores its connection token in extension storage and keeps the unlocked vault in browser session storage. You can sign out or revoke a connected extension from Kryptic's Account security settings. The extension locks after 15 minutes of inactivity or when the browser session ends.</p>
    </>
  },
  {
    title: 'Chrome Web Store data use',
    content: <p>Information handled by the Kryptic browser extension is used only to provide its disclosed password-management purpose. Kryptic does not sell extension user data, use it for advertising, or use it for unrelated purposes. Transfers to Kryptic's API and database provider are limited to account connection and syncing the encrypted vault. Kryptic's use and transfer of Chrome extension user data complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.</p>
  },
  {
    title: 'Service providers and website requests',
    content: <>
      <p>Kryptic uses MongoDB to store account records and encrypted vault data, Resend to deliver sign-in emails, and OpenAI only when you choose AI-assisted import mapping. When the app or extension connects to Kryptic's API, the API host and network providers can receive your IP address and technical request information to deliver and protect the service. The current application code does not store IP addresses in your account record. The website also loads the Inter font from Google Fonts, which may receive connection information such as your IP address and browser details when the font is requested.</p>
      <p>These providers process information to deliver their services. Their own privacy and retention terms apply to information they receive. Kryptic does not control those providers' systems.</p>
    </>
  },
  {
    title: 'Storage, retention, and your controls',
    content: <>
      <p>The encrypted vault and account record remain in the database while the account is active. Sign-in sessions expire after 15 minutes. Extension sessions can last up to 90 days unless you revoke them sooner. Kryptic currently has no in-app account deletion control or published account-data retention schedule.</p>
      <p>You can edit or remove individual vault entries, sign out, remove passkeys or an authenticator, and revoke connected extensions from the app. For a privacy question or account-data request, contact the maintainers through the <a href="https://github.com/cole-bauml/kryptic" target="_blank" rel="noreferrer">Kryptic project repository</a>. Do not post passwords, sign-in codes, or private account details in a public issue.</p>
    </>
  },
  {
    title: 'Changes to this notice',
    content: <p>This notice describes the current Kryptic website and extension. Kryptic is open source, and its code may change. This page will be updated when the product's data practices change. Supported self-hosting is planned for the future. Anyone independently operating a copy of the source code is responsible for describing that instance's own data practices.</p>
  }
];

export default function PrivacyPage() {
  React.useEffect(() => {
    const oldTitle = document.title;
    document.title = 'Privacy Policy | Kryptic';
    return () => { document.title = oldTitle; };
  }, []);

  return <div className="privacy-page">
    <header className="site-header privacy-header"><div className="nav-inner"><a className="wordmark" href="/" aria-label="Kryptic home"><img className="brand-mark" src="/kryptic-mark.svg" alt=""/><span>kryptic</span></a><a className="privacy-back" href="/"><ArrowLeft size={15}/> Back to home</a></div></header>
    <main className="privacy-main">
      <div className="privacy-title-block"><span className="privacy-kicker"><ShieldCheck size={15}/> PRIVACY AT KRYPTIC</span><h1>Privacy Policy</h1><p className="privacy-updated">Last updated December 13, 2026</p><p className="privacy-lede">Kryptic is built to keep your passwords private. This page explains what information the current website and browser extension handle, why they handle it, and what choices you have.</p></div>
      <div className="privacy-summary"><span><LockKeyhole size={18}/></span><div><b>Your vault is encrypted before it syncs.</b><p>The server stores encrypted vault data, not your vault passphrase or readable password entries during normal use.</p></div></div>
      <div className="privacy-sections">{sections.map(section => <section key={section.title}><h2>{section.title}</h2>{section.content}</section>)}</div>
      <p className="privacy-contact"><ExternalLink size={14}/> Kryptic is community-developed and open source. <a href="https://github.com/cole-bauml/kryptic" target="_blank" rel="noreferrer">Review the source code</a>.</p>
    </main>
    <footer className="privacy-footer"><a href="/">Kryptic</a><span>Free and open source</span><a href="/privacy" aria-current="page">Privacy Policy</a></footer>
  </div>;
}
