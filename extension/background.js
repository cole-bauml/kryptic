importScripts('config.js');
const encoder = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unb64 = text => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - text.length % 4) % 4)), c => c.charCodeAt(0));
const api = async (path, options = {}) => {
  const { token } = await chrome.storage.local.get(['token']);
  if (!token) throw new Error('Connect this browser to your Kryptic account first.');
  const apiOrigin = KRYPTIC_API_ORIGIN.replace(/\/$/, '');
  const response = await fetch(`${apiOrigin}/api/extensions${path}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) { if (response.status === 401) { await chrome.storage.local.remove(['token', 'apiOrigin']); await clearUnlocked(); } throw new Error(body.error || 'Kryptic request failed.'); }
  return body;
};
async function touchUnlock() { await chrome.alarms.clear('lockVault'); await chrome.alarms.create('lockVault', { delayInMinutes: 15 }); }
async function getUnlocked() { const { entries, passphrase, vault } = await chrome.storage.session.get(['entries', 'passphrase', 'vault']); if (!entries || !passphrase || !vault) return null; await touchUnlock(); return { entries, passphrase, vault }; }
async function clearUnlocked() { await chrome.storage.session.remove(['entries', 'passphrase', 'vault']); }
async function decrypt(envelope, passphrase) {
  if (passphrase.length < 12 || passphrase.length > 256) throw new Error('Vault passphrase must be at least 12 characters.');
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(envelope.salt), iterations: 600000 }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(envelope.iv), additionalData: encoder.encode('kryptic-vault-v1') }, key, unb64(envelope.ciphertext));
  const entries = JSON.parse(new TextDecoder().decode(plain));
  if (!Array.isArray(entries) || entries.length > 10000) throw new Error('Vault data is not valid.');
  return entries;
}
async function encrypt(entries, passphrase, existingSalt) {
  const salt = existingSalt ? unb64(existingSalt) : crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode('kryptic-vault-v1') }, key, encoder.encode(JSON.stringify(entries)));
  return { format: 'kryptic-aes-gcm-v1', salt: b64(salt), iv: b64(iv), ciphertext: b64(ciphertext), kdf: 'PBKDF2-SHA-256', iterations: 600000 };
}
function hostOf(value) { try { return new URL(/^https?:\/\//i.test(value || '') ? value : `https://${value}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } }
function findMatches(entries, hostname) {
  const current = hostOf(hostname);
  return entries.filter(entry => { const saved = hostOf(entry.url || entry.name); return saved && (current === saved || current.endsWith(`.${saved}`)); }).slice(0, 20).map(({ id, name, url, username, password }) => ({ id, name, url, username, password }));
}
async function saveEntry(candidate, mode) {
  const unlocked = await getUnlocked(); if (!unlocked) throw new Error('Unlock your vault from the extension popup before saving.');
  const host = hostOf(candidate.url); if (!host || !candidate.password) throw new Error('Website or password is missing.');
  const existingIndex = unlocked.entries.findIndex(entry => hostOf(entry.url || entry.name) === host && (entry.username || '') === (candidate.username || ''));
  const index = mode === 'update' || mode === 'upsert' ? existingIndex : -1;
  const next = [...unlocked.entries];
  const values = { name: candidate.name || host, url: candidate.url, username: candidate.username || '', password: candidate.password, changedAt: new Date().toISOString().slice(0, 10) };
  if (index >= 0) next[index] = { ...next[index], ...values };
  else next.push({ ...values, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  const envelope = await encrypt(next, unlocked.passphrase, unlocked.vault.salt);
  const result = await api('/vault', { method: 'PUT', headers: { 'If-Match': String(unlocked.vault.revision || 0) }, body: JSON.stringify(envelope) });
  const vault = { ...envelope, revision: result.revision };
  await chrome.storage.session.set({ entries: next, vault });
  await touchUnlock();
  return { count: next.length, updated: index >= 0 };
}
chrome.runtime.onInstalled.addListener(async details => {
  if (details.reason !== 'install') return;
  const nonce = crypto.randomUUID();
  await chrome.storage.session.set({ pendingNonce: nonce });
  const origin = KRYPTIC_WEB_ORIGIN.replace(/\/$/, '');
  await chrome.tabs.create({ url: `${origin}/app?extension=connect&nonce=${encodeURIComponent(nonce)}` });
});
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === 'lockVault') clearUnlocked(); });
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === 'PAIR_CODE') {
        const expectedOrigin = new URL(message.webOrigin).origin;
        const senderUrl = new URL(sender.url);
        if (expectedOrigin !== new URL(KRYPTIC_WEB_ORIGIN).origin) throw new Error('This extension is configured for a different Kryptic environment.');
        const { pendingNonce } = await chrome.storage.session.get('pendingNonce');
        if (!pendingNonce || message.nonce !== pendingNonce || senderUrl.origin !== expectedOrigin || senderUrl.pathname !== '/app' || senderUrl.searchParams.get('nonce') !== pendingNonce || senderUrl.searchParams.get('extension') !== 'connect' || typeof message.code !== 'string' || message.code.length > 80) throw new Error('Pairing confirmation did not match this browser tab.');
        const response = await fetch(`${KRYPTIC_API_ORIGIN.replace(/\/$/, '')}/api/extensions/pair/redeem`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: message.code, label: 'Chromium browser' }) });
        const pairResult = await response.json().catch(() => ({}));
        if (!response.ok || typeof pairResult.token !== 'string') throw new Error(pairResult.error || 'Could not connect this browser.');
        await chrome.storage.local.set({ token: pairResult.token, apiOrigin: KRYPTIC_API_ORIGIN.replace(/\/$/, '') });
        await chrome.storage.session.remove('pendingNonce');
        sendResponse({ ok: true }); return;
      }
      if (message.type === 'CONNECT') {
        const nonce = crypto.randomUUID(); await chrome.storage.session.set({ pendingNonce: nonce });
        const origin = KRYPTIC_WEB_ORIGIN.replace(/\/$/, '');
        await chrome.tabs.create({ url: `${origin}/app?extension=connect&nonce=${encodeURIComponent(nonce)}` }); sendResponse({ ok: true }); return;
      }
      if (message.type === 'STATUS') {
        const { token } = await chrome.storage.local.get('token'); const unlocked = await getUnlocked();
        if (!token) { sendResponse({ connected: false, unlocked: false }); return; }
        try { const result = await api('/vault'); sendResponse({ connected: true, unlocked: Boolean(unlocked), count: unlocked?.entries.length || 0, pending: (await chrome.storage.session.get('pendingSave')).pendingSave || null, email: result.email || '' }); }
        catch (error) { sendResponse({ connected: false, unlocked: false, error: error.message }); }
        return;
      }
      if (message.type === 'UNLOCK') {
        const { vault } = await api('/vault'); if (!vault) throw new Error('Create your vault on the Kryptic website first.');
        const entries = await decrypt(vault, message.passphrase);
        await chrome.storage.session.set({ entries, passphrase: message.passphrase, vault }); await touchUnlock(); sendResponse({ ok: true, count: entries.length }); return;
      }
      if (message.type === 'LOCK') { await clearUnlocked(); sendResponse({ ok: true }); return; }
      if (message.type === 'MATCH') {
        const unlocked = await getUnlocked(); if (!unlocked) { sendResponse({ locked: true, matches: [] }); return; }
        const current = await api('/vault');
        if (!current.vault) throw new Error('Your encrypted vault is unavailable.');
        let entries = unlocked.entries;
        if (current.vault.revision !== unlocked.vault.revision) { entries = await decrypt(current.vault, unlocked.passphrase); await chrome.storage.session.set({ entries, vault: current.vault }); }
        sendResponse({ locked: false, matches: findMatches(entries, message.hostname) }); return;
      }
      if (message.type === 'STAGE_SAVE') {
        const candidate = { name: String(message.candidate?.name || '').slice(0, 120), url: String(message.candidate?.url || '').slice(0, 2048), username: String(message.candidate?.username || '').slice(0, 320), password: String(message.candidate?.password || '').slice(0, 2048) };
        if (!hostOf(candidate.url) || !candidate.password) throw new Error('Could not read a website and password from that form.');
        await chrome.storage.session.set({ pendingSave: candidate }); await chrome.action.setBadgeBackgroundColor({ color: '#397de9' }); await chrome.action.setBadgeText({ text: '1' }); sendResponse({ ok: true }); return;
      }
      if (message.type === 'PENDING_FOR_SITE') {
        const { pendingSave } = await chrome.storage.session.get('pendingSave');
        const site = hostOf(message.hostname); const pendingHost = hostOf(pendingSave?.url);
        sendResponse({ pending: pendingSave && site && (site === pendingHost || site.endsWith(`.${pendingHost}`)) ? pendingSave : null }); return;
      }
      if (message.type === 'DISCARD_PENDING') {
        const { pendingSave } = await chrome.storage.session.get('pendingSave');
        const candidate = message.candidate || {};
        if (pendingSave && hostOf(pendingSave.url) === hostOf(candidate.url) && pendingSave.username === candidate.username && pendingSave.password === candidate.password) {
          await chrome.storage.session.remove('pendingSave'); await chrome.action.setBadgeText({ text: '' });
        }
        sendResponse({ ok: true }); return;
      }
      if (message.type === 'AUTO_SAVE') {
        const { pendingSave } = await chrome.storage.session.get('pendingSave');
        const candidate = message.candidate || pendingSave; if (!candidate) throw new Error('No new password is waiting to be saved.');
        const result = await saveEntry(candidate, 'upsert');
        if (pendingSave && pendingSave.password === candidate.password && pendingSave.url === candidate.url) { await chrome.storage.session.remove('pendingSave'); await chrome.action.setBadgeText({ text: '' }); }
        sendResponse({ ok: true, ...result }); return;
      }
      if (message.type === 'SAVE_PENDING') {
        const { pendingSave } = await chrome.storage.session.get('pendingSave'); if (!pendingSave) throw new Error('No new password is waiting to be saved.');
        const result = await saveEntry(pendingSave, message.mode); await chrome.storage.session.remove('pendingSave'); await chrome.action.setBadgeText({ text: '' }); sendResponse({ ok: true, ...result }); return;
      }
      if (message.type === 'DISCONNECT') { try { await api('/session', { method: 'DELETE' }); } catch {} await clearUnlocked(); await chrome.storage.local.remove(['token', 'apiOrigin']); await chrome.action.setBadgeText({ text: '' }); sendResponse({ ok: true }); return; }
      throw new Error('Unknown extension request.');
    } catch (error) { sendResponse({ error: error.message || 'Extension request failed.' }); }
  })();
  return true;
});
