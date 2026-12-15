import React from 'react';
import { createRoot } from 'react-dom/client';
import PrivacyPage from './privacy.jsx';
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronRight, Code2, Fingerprint, Github, KeyRound, Laptop, LockKeyhole, Mail, Menu, Search, ShieldCheck, Smartphone, X } from 'lucide-react';
import './styles.css';
const WebApp = React.lazy(() => import('./app.jsx'));
const CHROME_EXTENSION_URL = 'https://chromewebstore.google.com/detail/kryptic-password-manager/bmikocglgmahmnmakjemeehncmjaeppn?authuser=0&hl=en';

const demoEntries = [
  { name: 'Northstar Mail', url: 'mail.northstar.test', username: 'alex@example.test', password: '••••••••••' },
  { name: 'Fable Books', url: 'fablebooks.test', username: 'reader@example.test', password: '••••••••••' },
  { name: 'Cloudline', url: 'cloudline.test', username: 'alex@example.test', password: '••••••••••' }
];

function Wordmark() { return <a className="wordmark" href="#top" aria-label="Kryptic home"><img className="brand-mark" src="/kryptic-mark.svg" alt=""/><span>kryptic</span></a>; }
function SectionIndex({ n, children }) { return <div className="section-index"><span>{n}</span>{children}</div>; }

function DashboardPreview() {
  return <div className="product-window dashboard-preview" aria-label="Preview of the Kryptic password dashboard">
    <div className="preview-browser-bar"><div className="browser-dots"><i/><i/><i/></div><div className="browser-address"><LockKeyhole size={11}/> kryptic.app</div><div className="preview-avatar">A</div></div>
    <div className="preview-dashboard">
      <aside className="preview-sidebar"><div className="preview-brand"><img className="brand-mark" src="/kryptic-mark.svg" alt=""/> kryptic</div><div className="preview-nav selected"><KeyRound size={14}/> All passwords <b>3</b></div><div className="preview-nav">☆ Favorites <b>0</b></div><div className="preview-sidebar-bottom"><ShieldCheck size={13}/> Vault encrypted</div></aside>
      <div className="preview-main"><div className="preview-title"><div><small>YOUR PRIVATE PASSWORD MANAGER</small><b>All passwords <i>3</i></b><span>Save, find, and manage your logins.</span></div><button><span>＋</span> Add password</button></div><div className="preview-search"><Search size={14}/> Search by website, URL, username, or notes…</div><div className="preview-table-wrap"><table className="preview-table"><thead><tr><th>Website or application</th><th>Username / email</th><th>Password</th><th>2FA</th></tr></thead><tbody>{demoEntries.map((entry, index) => <tr key={entry.name}><td><span className={`preview-site-icon icon-${index}`}>{entry.name[0]}</span><span className="preview-site-name">{entry.name}<small>{entry.url}</small></span></td><td>{entry.username}</td><td className="preview-secret">{entry.password}</td><td><span className="preview-status">{index === 1 ? 'Enabled' : 'No'}</span></td></tr>)}</tbody></table></div><div className="preview-secure"><span/> Passwords are encrypted on this device before sync</div></div>
    </div>
  </div>;
}

function ExtensionPreview() {
  return <div className="extension-preview" aria-label="Preview of the Kryptic browser extension autofill prompt"><div className="extension-preview-site"><div className="fake-site-brand">northstar</div><div className="fake-login"><small>WELCOME BACK</small><b>Sign in</b><span>Email address</span><div className="fake-input">alex@example.test</div><span>Password</span><div className="fake-input">••••••••••</div><div className="fake-submit">Sign in</div></div></div><div className="extension-card-preview"><div className="extension-card-head"><img className="brand-mark" src="/kryptic-mark.svg" alt=""/><b>Kryptic</b><span className="extension-close">×</span></div><div className="extension-card-body"><b>Choose a login to fill</b><p>Kryptic found a matching login for this website.</p><div className="extension-entry"><span className="preview-site-icon icon-0">N</span><span><b>Northstar Mail</b><small>alex@example.test</small></span><span>Fill ›</span></div><small className="extension-foot">Choose a login, then check the form before submitting.</small></div></div></div>;
}

function ImportPreview() {
  return <div className="import-preview" aria-label="Preview of the Kryptic password import review screen"><div className="import-preview-head"><div><small>SAFE PASSWORD IMPORT</small><b>Review before saving</b></div><span className="import-ai-label">Optional AI column mapping</span></div><div className="import-preview-banner"><ShieldCheck size={17}/><span><b>3 entries detected · 3 selected</b><small>The file is read in your browser. Review each entry before saving.</small></span></div><div className="import-preview-row"><span className="checked">✓</span><span><b>Northstar Mail</b><small>URL · username · password · notes</small></span><span className="field-count">7 fields</span></div><div className="import-preview-row"><span className="checked">✓</span><span><b>Fable Books</b><small>URL · username · password · notes</small></span><span className="field-count">7 fields</span></div><div className="import-preview-row"><span className="checked">✓</span><span><b>Cloudline</b><small>URL · username · password · notes</small></span><span className="field-count">7 fields</span></div><div className="import-preview-note"><LockKeyhole size={14}/> Nothing is saved until you confirm the selected entries.</div></div>;
}

function SecurityPreview() {
  return <div className="security-preview" aria-label="Preview of Kryptic account security settings"><div className="security-preview-head"><div><small>ACCOUNT SECURITY</small><b>Sign-in methods</b></div><ShieldCheck size={19}/></div><div className="security-row"><span className="security-icon"><Mail size={15}/></span><span><b>Email verification code</b><small>alex@example.test</small></span><i className="connected">Always on</i></div><div className="security-row"><span className="security-icon"><Fingerprint size={15}/></span><span><b>Authenticator app</b><small>One app can be linked</small></span><i className="connected">Connected</i></div><div className="security-row"><span className="security-icon"><KeyRound size={15}/></span><span><b>Passkeys</b><small>Two devices linked</small></span><i className="connected">2 linked</i></div><div className="security-row"><span className="security-icon"><Laptop size={15}/></span><span><b>Browser extensions</b><small>Chrome extension</small></span><i className="connected">Connected</i></div><div className="security-preview-foot">Passkeys and extensions can be removed here.</div></div>;
}

function App() {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const closeMenu = () => setMenuOpen(false);
  function moveGlow(event) {
    if (event.pointerType !== 'mouse') return;
    const root = document.documentElement;
    root.style.setProperty('--pointer-x', `${event.clientX}px`);
    root.style.setProperty('--pointer-y', `${event.clientY}px`);
    root.style.setProperty('--pointer-opacity', '1');
  }
  return <div className="landing" onPointerMove={moveGlow} onPointerLeave={() => document.documentElement.style.setProperty('--pointer-opacity', '0')}>
    <header className="site-header" id="top"><div className="nav-inner"><Wordmark/><nav className={menuOpen ? 'nav-links open' : 'nav-links'}><a href="#features" onClick={closeMenu}>Features</a><a href="#privacy" onClick={closeMenu}>Privacy</a><a href="#about" onClick={closeMenu}>About</a></nav><div className="nav-actions"><a className="nav-github" href="https://github.com/cole-bauml/kryptic" target="_blank" rel="noreferrer"><Github size={15}/> GitHub</a><a className="nav-cta" href="/app">Open the app <ArrowUpRight size={15}/></a></div><button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">{menuOpen ? <X/> : <Menu/>}</button></div></header>
    <main>
      <section className="hero">
        <div className="hero-grid" aria-hidden="true"/><div className="hero-glow" aria-hidden="true"/>
        <div className="hero-inner"><div className="hero-copy"><div className="eyebrow"><span/> FREE, OPEN-SOURCE PASSWORD MANAGER</div><h1>Passwords,<br/><em>kept private.</em></h1><p className="hero-lede">Save website logins in an encrypted vault. Find them in the web app or have your passwords autofill on websites with the Chrome extension.</p><div className="hero-buttons"><a className="button button-primary" href="/app">Open the web app <ArrowRight size={16}/></a><a className="button button-secondary" href="#features">See what it does <ArrowDown size={15}/></a></div><div className="free-pill"><Check size={14}/><b>Completely free</b><span>No trial. No subscription. No paid tier.</span></div><div className="hero-note"><ShieldCheck size={16}/><span>Your passwords are encrypted in your browser before sync.</span></div></div><DashboardPreview/></div>
        <div className="flow-strip"><span><i>1</i> Sign in</span><ChevronRight size={14}/><span><i>2</i> Unlock your vault</span><ChevronRight size={14}/><span><i>3</i> Save or autofill passwords</span></div>
      </section>

      <section className="features-section" id="features"><div className="section-shell"><div className="compact-section-head"><SectionIndex n="01">The essentials</SectionIndex><h2>Everything you need.<br/><em>Nothing hard to find.</em></h2></div><div className="simple-features"><article className="simple-feature"><span className="feature-label">WEB VAULT</span><h3>Keep logins organized</h3><p>Add, edit, search, and favorite passwords. Save usernames, website addresses, two-factor status, dates, and notes.</p><ul><li>One clear list of saved logins</li><li>Search by site, username, or notes</li></ul></article><article className="simple-feature extension-feature-card"><span className="feature-label">CHROME EXTENSION</span><h3>Fill and save passwords</h3><p>Have your passwords autofill on websites. Get strong password suggestions when you create an account, then choose whether to save the new login.</p><a className="button button-primary extension-store-link" href={CHROME_EXTENSION_URL} target="_blank" rel="noreferrer">Get the free Chrome extension <ArrowUpRight size={15}/></a><div className="simple-preview"><ExtensionPreview/></div></article><article className="simple-feature"><span className="feature-label">IMPORT</span><h3>Bring your passwords over</h3><p>Import a spreadsheet or text file. Review the entries and notes before saving them.</p><div className="simple-preview import-simple"><ImportPreview/></div><small className="simple-note">Files stay in your browser. Optional AI reads column names only.</small></article></div></div></section>

      <section className="security-section" id="privacy"><div className="section-shell"><div className="compact-section-head"><SectionIndex n="02">Privacy and security</SectionIndex><h2>Your passwords are encrypted<br/><em>on your device.</em></h2><p>Kryptic encrypts your vault before sending it to the server. The server receives the encrypted vault and your account email. Your vault password stays in your browser.</p></div><div className="privacy-grid"><article><span className="privacy-icon"><LockKeyhole size={18}/></span><b>Encrypted before sync</b><small>Your passwords are encrypted in your browser.</small></article><article><span className="privacy-icon"><KeyRound size={18}/></span><b>Your vault password stays yours</b><small>Kryptic cannot reset it if you forget it.</small></article><article><span className="privacy-icon"><Fingerprint size={18}/></span><b>Extra sign-in protection</b><small>Use email codes, passkeys, or an authenticator app.</small></article><article><span className="privacy-icon"><Laptop size={18}/></span><b>Control connected browsers</b><small>Review and sign out extensions from Account security.</small></article></div><div className="lock-note"><ShieldCheck size={15}/> The web vault locks after five idle minutes. The extension locks after 15 minutes and when your browser closes.</div></div></section>

      <section className="about-section" id="about"><div className="section-shell"><div className="about-grid"><div className="availability"><SectionIndex n="03">Available now</SectionIndex><h2>Use Kryptic on the web<br/>and in Chrome.</h2><p>Open your vault on the Kryptic website or add the Chrome extension to autofill passwords on websites.</p><div className="coming-chip"><Smartphone size={17}/><span><b>Mobile app coming soon</b><small>There is no mobile app yet.</small></span></div></div><div className="open-source-card"><span className="opensource-icon"><Code2 size={23}/></span><span className="feature-label">COMMUNITY DEVELOPED</span><h2>Free and open source.</h2><p>Read the code, use Kryptic for free, or help improve it. Self-hosting is planned, but is not available yet.</p><a className="button button-secondary" href="https://github.com/cole-bauml/kryptic" target="_blank" rel="noreferrer"><Github size={15}/> View Kryptic on GitHub <ArrowUpRight size={14}/></a></div></div></div></section>
    </main>
    <footer className="site-footer"><div className="section-shell"><Wordmark/><span>Completely free. Open source. No subscription.</span><a className="footer-privacy" href="/privacy">Privacy Policy</a><a className="footer-up" href="#top">Back to top ↑</a></div></footer>
  </div>;
}

const route = location.pathname.replace(/\/$/, '') || '/';
createRoot(document.getElementById('root')).render(route === '/privacy' ? <PrivacyPage/> : route.startsWith('/app') ? <React.Suspense fallback={<div className="loading-screen">Loading Kryptic…</div>}><WebApp/></React.Suspense> : <App/>);
