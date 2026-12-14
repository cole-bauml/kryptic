(() => {
  if (!['http:', 'https:'].includes(location.protocol)) return;
  const pageHost = location.hostname.toLowerCase();
  const isKrypticPage = ['krypticvault.app', 'kryptic.app'].some(domain => pageHost === domain || pageHost.endsWith(`.${domain}`))
    || (['localhost', '127.0.0.1'].includes(pageHost) && location.port === '5173');

  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed!important;right:18px!important;bottom:18px!important;z-index:2147483647!important;width:400px!important;max-width:calc(100vw - 36px)!important;font-family:Inter,system-ui,-apple-system,sans-serif!important;font-size:14px!important;line-height:1.45!important;color:#edf4ff!important';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = `:host{all:initial;display:block;font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;font-size:14px;font-weight:400;line-height:1.45;color:#edf4ff}*,*::before,*::after{box-sizing:border-box}button{font-family:inherit;line-height:1.25;letter-spacing:inherit}.dock{width:100%;border:1px solid #45618a;border-radius:15px;background:#0b1626;box-shadow:0 20px 70px #000b;overflow:hidden;color:#edf4ff;animation:up .18s ease}@keyframes up{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}.top{min-height:58px;display:flex;align-items:center;padding:0 15px;gap:11px;border-bottom:1px solid #263a55;background:#101f33}.mark{width:44px;height:44px;display:block;object-fit:contain;flex:none}.title{flex:1;font-size:14px;font-weight:750;letter-spacing:-.02em}.close{background:none;color:#adc0d9;font-size:23px;padding:3px;border:0;cursor:pointer}.body{padding:15px;display:grid;gap:10px}.lead{font-size:13px;font-weight:700;line-height:1.45;color:#eaf2ff}.copy{font-size:11px;color:#a9bad0;line-height:1.6}.item{display:flex;align-items:center;gap:11px;width:100%;padding:12px;border:1px solid #2c4566;border-radius:9px;background:#11223a;color:#eaf2ff;text-align:left;cursor:pointer}.item:hover{background:#183455;border-color:#6191d0}.item span{min-width:0;flex:1}.item b,.item small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.item b{font-size:12px}.item small{margin-top:4px;color:#9bb0cc;font-size:10px}.action{min-height:44px;border-radius:8px;background:#397de9;color:#fff;border:1px solid #5794f2;font-size:12px;font-weight:750;cursor:pointer;padding:0 13px}.action:hover{background:#5795ff}.action:disabled{opacity:.55;cursor:wait}.secondary{min-height:40px;border-radius:8px;background:#14263e;color:#d8e5f7;border:1px solid #344d6d;font-size:11px;font-weight:650;cursor:pointer;padding:0 12px}.quiet{height:35px;background:transparent;color:#9db1cc;border:0;font-size:10px;cursor:pointer}.message{font-size:10px;line-height:1.5;color:#8fe0b9}.error{font-size:10px;line-height:1.5;color:#ffb9c1}.candidate{padding:10px 11px;border:1px solid #2b4260;border-radius:8px;background:#101f32;font-size:11px;line-height:1.5;color:#d9e6f8}.candidate b{display:block}.candidate small{display:block;margin-top:3px;color:#9db0c9;font-size:10px}.foot{padding:10px 15px;border-top:1px solid #233650;color:#8095b1;font-size:9px;line-height:1.5}.choice{display:grid;gap:8px}`;
  shadow.append(style);

  let toolbarButton;
  let toolbarLabel;
  let generatorButton;
  let activeGeneratorInput = null;
  let offeredCandidate = null;
  let activeMatches = [];

  function ensureHost() { if (!host.isConnected) document.documentElement.append(host); }
  function closePanel() { host.remove(); }
  function panel({ heading, copy, content = [], footer = '' }) {
    ensureHost();
    const dock = document.createElement('section'); dock.className = 'dock'; dock.setAttribute('role', 'dialog'); dock.setAttribute('aria-label', 'Kryptic password manager');
    const top = document.createElement('div'); top.className = 'top';
    const mark = document.createElement('img'); mark.className = 'mark'; mark.src = chrome.runtime.getURL('icons/kryptic-mark.svg'); mark.alt = '';
    const title = document.createElement('span'); title.className = 'title'; title.textContent = 'Kryptic';
    const close = document.createElement('button'); close.className = 'close'; close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Close Kryptic prompt'); close.onclick = closePanel;
    top.append(mark, title, close);
    const body = document.createElement('div'); body.className = 'body';
    const h = document.createElement('div'); h.className = 'lead'; h.textContent = heading; body.append(h);
    if (copy) { const p = document.createElement('div'); p.className = 'copy'; p.textContent = copy; body.append(p); }
    content.forEach(node => body.append(node));
    dock.append(top, body);
    if (footer) { const foot = document.createElement('div'); foot.className = 'foot'; foot.textContent = footer; dock.append(foot); }
    shadow.replaceChildren(style, dock);
    return body;
  }
  function messagePanel(text, isError = false) {
    const node = document.createElement('div'); node.className = isError ? 'error' : 'message'; node.textContent = text;
    panel(isError ? 'Kryptic needs attention' : 'Kryptic', '', [node]);
  }
  function visible(input) { const rect = input.getBoundingClientRect(); return rect.width > 0 && rect.height > 0 && getComputedStyle(input).visibility !== 'hidden'; }
  function passwordFields() { return [...document.querySelectorAll('input[type="password"]')].filter(visible); }
  function normalizedHost(value) { try { return new URL(/^https?:\/\//i.test(value || '') ? value : `https://${value}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } }
  function submitText(form) {
    return [...(form?.querySelectorAll('button,input[type="submit"]') || [])]
      .map(el => el.innerText || el.value || el.getAttribute('aria-label') || '')
      .join(' ').toLowerCase();
  }
  function formPathIntent() {
    const path = location.pathname.toLowerCase();
    return {
      login: /(^|\/)(login|log-in|signin|sign-in|authenticate)(\/|$)/.test(path),
      signup: /(^|\/)(signup|sign-up|register|registration|create-account|join)(\/|$)/.test(path)
    };
  }
  function signupField(input) {
    const form = input.form;
    const path = formPathIntent();
    const passwordCount = form?.querySelectorAll('input[type="password"]').length || 0;
    const buttonText = submitText(form);
    const labels = [...(form?.querySelectorAll('label') || [])].map(label => label.innerText || '').join(' ').toLowerCase();
    const fieldText = `${input.autocomplete} ${input.name} ${input.id} ${labels}`.toLowerCase();
    const loginIntent = path.login || /login|log in|sign.?in|authenticate/.test(buttonText) || input.autocomplete === 'current-password';
    if (loginIntent && !path.signup) return false;
    const markedNew = /new-password|confirm|repeat/.test(fieldText) || /new.?password|confirm.?password|repeat.?password/.test(`${input.name} ${input.id}`.toLowerCase());
    return path.signup || markedNew || passwordCount > 1 || /sign.?up|register|create account|create password|join/.test(buttonText);
  }
  function setInputValue(input, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (setter) setter.call(input, value); else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function randomPassword(length = 24) {
    const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*()-_=+';
    const max = Math.floor(256 / chars.length) * chars.length;
    let result = '';
    while (result.length < length) for (const byte of crypto.getRandomValues(new Uint8Array(48))) if (byte < max && result.length < length) result += chars[byte % chars.length];
    return result;
  }
  function loginField(input) {
    const form = input.form;
    const context = `${location.pathname} ${input.autocomplete} ${form?.innerText || ''} ${[...form?.querySelectorAll('button,input[type=\"submit\"]') || []].map(el => el.innerText || el.value || '').join(' ')}`.toLowerCase();
    const count = form?.querySelectorAll('input[type=\"password\"]').length || 0;
    const hasIdentity = Boolean(form?.querySelector('input[type=\"email\"],input[autocomplete=\"username\"],input[type=\"tel\"]')) || Boolean(form?.querySelector('input[type=\"text\"]'));
    const explicitLogin = /login|log in|sign.?in|authenticate|current-password/.test(context);
    return !signupField(input) && (explicitLogin || (count === 1 && hasIdentity));
  }
  function setButtonVisible(button, isVisible, display = 'block') { if (button) button.style.setProperty('display', isVisible ? display : 'none', 'important'); }
  function detectPasswordFields() {
    const fields = passwordFields();
    const hasLogin = fields.some(loginField);
    setButtonVisible(toolbarButton, hasLogin, 'flex');
    activeGeneratorInput = fields.find(signupField) || null;
    setButtonVisible(generatorButton, Boolean(activeGeneratorInput));
  }

  function ensureButtons() {
    if (isKrypticPage) return;
    if (!toolbarButton) {
      toolbarButton = document.createElement('button'); toolbarButton.type = 'button';
      const mark = document.createElement('img'); mark.src = chrome.runtime.getURL('icons/kryptic-32.png'); mark.alt = ''; mark.style.cssText = 'width:30px;height:30px;object-fit:contain;flex:none;display:block';
      toolbarLabel = document.createElement('span'); toolbarLabel.textContent = 'Use Kryptic to autofill'; toolbarLabel.style.cssText = 'display:inline-flex;align-items:center;line-height:1;white-space:nowrap'; toolbarButton.append(mark, toolbarLabel);
      toolbarButton.setAttribute('aria-label', 'Use Kryptic to find and fill a saved password');
      toolbarButton.style.cssText = 'all:initial;position:fixed!important;right:18px!important;bottom:18px!important;z-index:2147483000!important;height:52px!important;padding:0 18px!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:9px!important;border:1px solid #83b5ff!important;border-radius:12px!important;background:#175bc5!important;color:#fff!important;box-shadow:0 8px 30px #0008!important;font:700 14px system-ui!important;display:none!important;cursor:pointer!important;letter-spacing:.01em!important';
      toolbarButton.onmouseenter = () => { toolbarButton.style.setProperty('background', '#2875e8', 'important'); };
      toolbarButton.onmouseleave = () => { toolbarButton.style.setProperty('background', '#175bc5', 'important'); };
      toolbarButton.onclick = () => askMatches(); document.documentElement.append(toolbarButton);
    }
    if (!generatorButton) {
      generatorButton = document.createElement('button'); generatorButton.type = 'button'; generatorButton.textContent = '✨  Suggest a strong password';
      generatorButton.setAttribute('aria-label', 'Generate and fill a strong password');
      generatorButton.style.cssText = 'all:initial;position:fixed!important;right:18px!important;bottom:80px!important;z-index:2147483000!important;height:48px!important;padding:0 16px!important;border:1px solid #9bd9c0!important;border-radius:12px!important;background:#12684f!important;color:#fff!important;box-shadow:0 8px 30px #0008!important;font:700 13px system-ui!important;display:none!important;cursor:pointer!important';
      generatorButton.onclick = generateForAccount; document.documentElement.append(generatorButton);
    }
    detectPasswordFields();
  }

  function connectionPanel() {
    const button = document.createElement('button'); button.className = 'action'; button.type = 'button'; button.textContent = 'Connect this browser';
    button.onclick = () => chrome.runtime.sendMessage({ type: 'CONNECT' }, response => { if (response?.error) messagePanel(response.error, true); else panel({ heading: 'Sign into Kryptic to connect', copy: 'A Kryptic tab opened. Sign in, unlock your vault, and authorize this browser. Then return here and click Use Kryptic again.' }); });
    panel({ heading: 'Connect this browser to Kryptic', copy: 'Sign into your Kryptic website account to give this extension access to your encrypted vault.', content: [button] });
  }
  function askMatches() {
    toolbarButton.disabled = true; toolbarLabel.textContent = 'Checking this website…';
    chrome.runtime.sendMessage({ type: 'MATCH', hostname: location.hostname }, response => {
      toolbarButton.disabled = false; toolbarLabel.textContent = 'Use Kryptic to autofill';
      if (chrome.runtime.lastError) return messagePanel('Open Kryptic from the browser toolbar, connect this browser, then try again.', true);
      if (response?.error) { if (/connect this extension|signed out|expired|connect it again/i.test(response.error)) return connectionPanel(); return messagePanel(response.error, true); }
      if (response?.locked) return panel({ heading: 'Unlock Kryptic to autofill', copy: 'Open the Kryptic icon beside your browser address bar, enter your vault passphrase, then click this button again. Your passphrase should only be entered in the extension popup.' });
      activeMatches = response?.matches || [];
      if (!activeMatches.length) return panel({ heading: 'No saved login for this website', copy: 'You can add one in your vault or create an account here. Kryptic will offer to save a new login after signup.' });
      const body = panel({ heading: 'Choose a login to fill', copy: `Kryptic found ${activeMatches.length} matching ${activeMatches.length === 1 ? 'login' : 'logins'} for ${location.hostname}. Select one to fill the visible sign-in form.` });
      activeMatches.forEach((match, index) => {
        const button = document.createElement('button'); button.className = 'item'; button.type = 'button';
        const details = document.createElement('span'); const name = document.createElement('b'); name.textContent = match.name || normalizedHost(match.url); const user = document.createElement('small'); user.textContent = match.username || 'Username not set'; details.append(name, user); const arrow = document.createElement('b'); arrow.textContent = 'Fill ›'; button.append(details, arrow); button.onclick = () => fillMatch(match); body.append(button);
      });
      const foot = document.createElement('div'); foot.className = 'foot'; foot.textContent = 'Kryptic only fills after you choose a login. Check the fields before submitting.'; shadow.querySelector('.dock')?.append(foot);
    });
  }
  function fillMatch(match) {
    const password = passwordFields().find(input => !input.disabled && !input.readOnly);
    if (!password) return messagePanel('Kryptic could not find a visible password field on this page.', true);
    const inputs = [...document.querySelectorAll('input')].filter(input => input !== password && visible(input));
    const username = inputs.find(input => /user|email|login|phone/i.test(`${input.name} ${input.id} ${input.autocomplete} ${input.type}`)) || inputs.find(input => ['text', 'email', 'tel'].includes(input.type));
    if (username) setInputValue(username, match.username || '');
    setInputValue(password, match.password || ''); password.focus();
    panel({ heading: 'Login filled', copy: 'Your username and password are in the sign-in form. Review them, then submit the form yourself.' });
  }
  function generateForAccount() {
    const input = activeGeneratorInput;
    if (!input?.isConnected) return messagePanel('Kryptic could not find the new-password field. Click the field and try again.', true);
    const generated = randomPassword(); setInputValue(input, generated); input.focus();
    panel({ heading: 'Strong password generated', copy: 'Kryptic filled a random 24-character password. Use it to finish creating your account. After signup, choose Save password when Kryptic prompts you.' });
  }
  function getCandidate(form) {
    const fields = [...(form?.querySelectorAll('input') || document.querySelectorAll('input'))].filter(visible);
    const passwords = fields.filter(input => input.type === 'password');
    const password = passwords.find(input => /new-password/i.test(input.autocomplete)) || passwords.find(input => /confirm/i.test(`${input.name} ${input.id}`)) || passwords[0];
    if (!password?.value) return null;
    const username = fields.find(input => input !== password && /user|email|login|phone/i.test(`${input.name} ${input.id} ${input.autocomplete} ${input.type}`)) || fields.find(input => input !== password && ['text', 'email', 'tel'].includes(input.type));
    const title = document.title.split(/[|–—-]/)[0].trim();
    return { name: title || location.hostname, url: location.origin, username: username?.value || '', password: password.value };
  }
  function promptToSave(candidate, reason = 'signup') {
    offeredCandidate = candidate;
    const detail = document.createElement('div'); detail.className = 'candidate';
    const name = document.createElement('b'); name.textContent = candidate.name || location.hostname;
    const user = document.createElement('small'); user.textContent = candidate.username ? `Username: ${candidate.username}` : 'No username detected'; detail.append(name, user);
    const save = document.createElement('button'); save.className = 'action'; save.type = 'button'; save.textContent = 'Save password to Kryptic';
    const later = document.createElement('button'); later.className = 'quiet'; later.type = 'button'; later.textContent = 'Not now'; later.onclick = closePanel;
    save.onclick = () => {
      save.disabled = true; save.textContent = 'Encrypting and saving…';
      chrome.runtime.sendMessage({ type: 'AUTO_SAVE', candidate: offeredCandidate }, response => {
        if (chrome.runtime.lastError) return messagePanel('Open Kryptic from the toolbar and unlock your vault before saving.', true);
        if (response?.error) { save.disabled = false; save.textContent = 'Save password to Kryptic'; return panel({ heading: 'Could not save this login', copy: `${response.error} Open the Kryptic extension popup, connect and unlock, then return here.` }); }
        const text = response.updated ? 'Your saved login was updated and encrypted.' : 'Your new login was encrypted and saved.';
        panel({ heading: 'Password saved', copy: text });
      });
    };
    const isLogin = reason === 'login';
    panel({ heading: isLogin ? 'Save this login?' : 'Save this new login?', copy: isLogin ? 'Kryptic could not find a saved login for this website and username. Save it to your vault?' : 'Kryptic detected a likely account creation or password change. Confirm to encrypt and add it to your vault.', content: [detail, save, later], footer: 'The password is not saved until you choose Save password.' });
  }
  function isNewAccountForm(form) {
    const passwords = [...(form?.querySelectorAll('input[type="password"]') || [])];
    const path = formPathIntent();
    const buttonText = submitText(form);
    const loginIntent = path.login || /login|log in|sign.?in|authenticate/.test(buttonText) || passwords.some(input => input.autocomplete === 'current-password');
    if (loginIntent && !path.signup) return false;
    const labels = [...(form?.querySelectorAll('label') || [])].map(label => label.innerText || '').join(' ').toLowerCase();
    const markedNew = passwords.some(input => /new-password/i.test(input.autocomplete) || /new.?password|confirm.?password|repeat.?password/.test(`${input.name} ${input.id} ${labels}`.toLowerCase()));
    return path.signup || markedNew || passwords.length > 1 || /sign.?up|register|create account|create password|join/.test(buttonText);
  }
  function isLoginForm(form) {
    return [...(form?.querySelectorAll('input[type="password"]') || [])].some(loginField);
  }
  function manualLoginCandidate(candidate) {
    chrome.runtime.sendMessage({ type: 'STAGE_SAVE', candidate }, staged => {
      if (chrome.runtime.lastError || staged?.error) return;
      chrome.runtime.sendMessage({ type: 'MATCH', hostname: location.hostname }, response => {
        if (chrome.runtime.lastError || response?.error) {
          panel({ heading: 'Check for a saved login', copy: 'Kryptic saved this login for review. Open the extension popup, unlock your vault, then review it before saving.' });
          return;
        }
        if (response?.locked) {
          panel({ heading: 'Unlock to check this login', copy: 'Open the Kryptic extension popup and unlock your vault. This sign-in will be waiting there so you can check for a saved login and decide whether to save it.' });
          return;
        }
        const username = (candidate.username || '').trim().toLocaleLowerCase();
        const alreadySaved = (response?.matches || []).some(match => {
          const savedUsername = (match.username || '').trim().toLocaleLowerCase();
          return username ? savedUsername === username : !savedUsername;
        });
        if (alreadySaved) {
          chrome.runtime.sendMessage({ type: 'DISCARD_PENDING', candidate });
          return;
        }
        promptToSave(candidate, 'login');
      });
    });
  }
  document.addEventListener('submit', event => {
    if (isKrypticPage) return;
    const form = event.target;
    const isSignup = isNewAccountForm(form);
    if (!isSignup && !isLoginForm(form)) return;
    const candidate = getCandidate(form); if (!candidate) return;
    if (!isSignup) return manualLoginCandidate(candidate);
    chrome.runtime.sendMessage({ type: 'STAGE_SAVE', candidate });
    setTimeout(() => { if (document.visibilityState === 'visible') promptToSave(candidate); }, 120);
  }, true);

  function recoverPendingSave() {
    if (isKrypticPage) return;
    chrome.runtime.sendMessage({ type: 'PENDING_FOR_SITE', hostname: location.hostname }, response => {
      if (!chrome.runtime.lastError && response?.pending) promptToSave(response.pending);
    });
  }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window || event.data?.source !== 'kryptic-web' || event.data?.type !== 'PAIR_CODE') return;
    const params = new URLSearchParams(location.search); const nonce = params.get('nonce'); if (!nonce || event.data.nonce !== nonce) return;
    chrome.runtime.sendMessage({ type: 'PAIR_CODE', nonce, code: event.data.code, webOrigin: event.data.webOrigin }, response => {
      window.postMessage({ source: 'kryptic-extension', type: 'PAIR_RESULT', nonce, ok: Boolean(response?.ok) }, location.origin);
    });
  });
  if (!isKrypticPage) {
    ensureButtons(); recoverPendingSave();
    new MutationObserver(ensureButtons).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['type', 'autocomplete', 'name', 'id'] });
  }
})();
