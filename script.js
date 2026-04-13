// ─── PARAMS ────────────────────────────────────────────────────────────────
const p = 23, g = 5;
let attack  = false;
let keys    = {};

// Signature state — independently toggled per user
const sigState = { Mukund: false, Uzair: false };

// ─── MATH ──────────────────────────────────────────────────────────────────
function modExp(base, exp, mod) {
  let result = 1;
  base %= mod;
  while (exp > 0) {
    if (exp % 2 === 1) result = (result * base) % mod;
    exp = Math.floor(exp / 2);
    base = (base * base) % mod;
  }
  return result;
}

function encrypt(msg, key) {
  return msg.split('').map(c => c.charCodeAt(0) + key).join(',');
}

function decrypt(enc, key) {
  return enc.split(',').map(n => String.fromCharCode(Number(n) - key)).join('');
}

// ─── DIGITAL SIGNATURE ─────────────────────────────────────────────────────
// We simulate a signature using a simple polynomial hash of the message
// combined with the sender's PRIVATE key.
//
// sign(msg, privateKey)  → a number that acts as the signature
// verify(msg, sig, publicKey, privateKey) → true if untampered
//
// How it works (simplified RSA-like concept):
//   1. Hash the message to a small integer
//   2. "Sign" = hash XOR mixed with privateKey  (simulates private key signing)
//   3. "Verify" = recompute hash of received message, compare with decoded sig
//
// If Tanmay modifies the message, the hash changes → verify fails → TAMPER DETECTED

function hashMessage(msg) {
  // Polynomial rolling hash — deterministic, sensitive to every character
  let h = 0;
  for (let i = 0; i < msg.length; i++) {
    h = ((h * 31) + msg.charCodeAt(i)) % 9973; // 9973 is prime
  }
  return h;
}

function signMessage(msg, privateKey) {
  // Signature = hash(msg) XOR privateKey  (simple but illustrative)
  // In real RSA: sig = hash(msg)^privateKey mod n
  const h = hashMessage(msg);
  return h ^ (privateKey * 37 + 7); // mix with private key
}

function verifySignature(msg, signature, privateKey) {
  // Recompute what the signature SHOULD be for this message
  const expected = signMessage(msg, privateKey);
  return signature === expected;
}

// ─── LOG / CHAT HELPERS ────────────────────────────────────────────────────
function log(msg, type = 'info') {
  const box = document.getElementById('logBox');
  const el  = document.createElement('div');
  el.className = 'log-entry log-' + type;
  el.textContent = msg;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function addChat(boxId, labelText, msgText, cssClass, sigResult = null) {
  const box = document.getElementById(boxId);
  const el  = document.createElement('div');
  el.className = 'chat-msg ' + cssClass;

  let sigHtml = '';
  if (sigResult === 'valid') {
    sigHtml = `<div class="sig-verify valid">✔ Signature Valid — message not tampered</div>`;
  } else if (sigResult === 'invalid') {
    sigHtml = `<div class="sig-verify invalid">✘ Signature INVALID — message was TAMPERED!</div>`;
  } else if (sigResult === 'none') {
    sigHtml = `<div class="sig-verify" style="background:rgba(124,58,237,0.08);border:1px solid rgba(124,58,237,0.2);color:#a78bfa;">✍ Signed — awaiting verification</div>`;
  }

  el.innerHTML = `<span class="msg-label">${labelText}</span>${msgText}${sigHtml ? '<br>' + sigHtml : ''}`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function updateKeyBadges() {
  if (keys.Mukund) document.getElementById('mukund-badge').textContent = `secret=${keys.Mukund.secret}`;
  if (keys.Uzair)  document.getElementById('uzair-badge').textContent  = `secret=${keys.Uzair.secret}`;
}

function updateStatus(isAttack) {
  const pill  = document.getElementById('statusPill');
  const label = document.getElementById('statusLabel');
  pill.classList.toggle('danger', isAttack);
  label.textContent = isAttack ? 'MITM Active' : 'Secure';
}

// ─── SIGNATURE TOGGLE ──────────────────────────────────────────────────────
function toggleSignature(user) {
  if (!keys[user]) {
    log(`Generate keys first before enabling signature for ${user}!`, 'warn');
    return;
  }

  sigState[user] = !sigState[user];
  const isOn = sigState[user];

  const btn       = document.getElementById(user.toLowerCase() + 'SigBtn');
  const label     = document.getElementById(user.toLowerCase() + 'SigLabel');
  const hint      = document.getElementById(user.toLowerCase() + '-sig-hint');
  const bar       = document.getElementById(user.toLowerCase() + 'SigBar');

  btn.classList.toggle('active', isOn);
  label.textContent = isOn ? 'ON' : 'OFF';

  if (isOn) {
    hint.textContent = `Signing with priv=${keys[user].private}`;
    bar.classList.add('sig-active-' + user.toLowerCase());
    log(`✍ ${user} enabled digital signature (priv key=${keys[user].private})`, 'sig');
  } else {
    hint.textContent = `Key: priv=${keys[user].private}`;
    bar.classList.remove('sig-active-' + user.toLowerCase());
    log(`${user} disabled digital signature`, 'info');
  }
}

// Refresh sig hints after key generation
function refreshSigHints() {
  ['Mukund', 'Uzair'].forEach(user => {
    const hint = document.getElementById(user.toLowerCase() + '-sig-hint');
    if (keys[user]) {
      hint.textContent = sigState[user]
        ? `Signing with priv=${keys[user].private}`
        : `Key ready — priv=${keys[user].private}`;
    } else {
      hint.textContent = 'Generate keys first';
    }
    // If keys were regenerated, turn off signatures (keys changed)
    if (sigState[user]) {
      sigState[user] = false;
      const btn   = document.getElementById(user.toLowerCase() + 'SigBtn');
      const label = document.getElementById(user.toLowerCase() + 'SigLabel');
      const bar   = document.getElementById(user.toLowerCase() + 'SigBar');
      btn.classList.remove('active');
      label.textContent = 'OFF';
      bar.classList.remove('sig-active-' + user.toLowerCase());
    }
  });
}

// ─── TAMPER TOAST ──────────────────────────────────────────────────────────
let toastTimer = null;

function showTamperToast(msg) {
  const toast   = document.getElementById('tamperToast');
  const msgEl   = document.getElementById('tamperToastMsg');
  msgEl.textContent = msg;
  toast.classList.remove('hidden');
  // reset animation
  toast.style.animation = 'none';
  requestAnimationFrame(() => { toast.style.animation = ''; });

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(closeToast, 7000);
}

function closeToast() {
  document.getElementById('tamperToast').classList.add('hidden');
}

// ─── NETWORK CANVAS ────────────────────────────────────────────────────────
function drawNetworkLines() {
  drawLine('leftLineCanvas',  attack);
  drawLine('rightLineCanvas', attack);
  const lLabel = document.getElementById('leftLineLabel');
  const rLabel = document.getElementById('rightLineLabel');
  if (attack && keys.Tanmay) {
    lLabel.textContent = `K(M-T)=${keys.Tanmay.withMukund}`;
    rLabel.textContent = `K(T-U)=${keys.Tanmay.withUzair}`;
  } else {
    lLabel.textContent = '';
    rLabel.textContent = '';
  }
}

function drawLine(canvasId, isAttack) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w   = canvas.offsetWidth || 200;
  const h   = 60;
  canvas.width  = w;
  canvas.height = h;
  ctx.clearRect(0, 0, w, h);
  ctx.setLineDash([6, 5]);
  ctx.lineWidth   = 1.5;
  ctx.strokeStyle = isAttack ? 'rgba(220,74,30,0.5)' : 'rgba(59,110,224,0.4)';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

window.addEventListener('resize', drawNetworkLines);

// ─── PACKET ANIMATION ──────────────────────────────────────────────────────
function getNodePercent(name) {
  if (name === 'Mukund') return 0;
  if (name === 'Tanmay') return 0.5;
  if (name === 'Uzair')  return 1;
}

function launchPacket(fromName, toName, isAttackPkt, onArrive) {
  const track = document.getElementById('packetTrack');
  const nodes = document.querySelector('.network-nodes');
  if (!track || !nodes) { if (onArrive) onArrive(); return; }

  const tRect = track.getBoundingClientRect();
  const nodeEls = {
    Mukund: document.querySelector('.node-mukund'),
    Tanmay: document.querySelector('#tanmayNetNode'),
    Uzair:  document.querySelector('.node-uzair')
  };

  function nodeCenter(name) {
    const el = nodeEls[name];
    if (!el) {
      const rect = nodes.getBoundingClientRect();
      return (rect.left - tRect.left) + getNodePercent(name) * rect.width;
    }
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2 - tRect.left;
  }

  const startX = nodeCenter(fromName);
  const endX   = nodeCenter(toName);
  const pkt    = document.createElement('div');
  pkt.className = 'packet ' + (isAttackPkt ? 'attack' : (toName === 'Uzair' || fromName === 'Uzair' ? 'uzair' : 'secure'));
  pkt.style.left = startX + 'px';
  track.appendChild(pkt);

  const dur   = 800;
  const start = performance.now();

  function step(now) {
    const t    = Math.min((now - start) / dur, 1);
    const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    pkt.style.left = (startX + (endX - startX) * ease) + 'px';
    if (t < 1) { requestAnimationFrame(step); }
    else        { pkt.remove(); if (onArrive) onArrive(); }
  }
  requestAnimationFrame(step);
}

// ─── KEY GENERATION ────────────────────────────────────────────────────────
function generateKeys() {
  document.getElementById('logBox').innerHTML   = '';
  document.getElementById('chatBox').innerHTML  = '';
  document.getElementById('uzairBox').innerHTML = '';
  clearInterceptQueue();

  const mPriv = Math.floor(Math.random() * 10) + 1;
  const uPriv = Math.floor(Math.random() * 10) + 1;
  const tPriv = Math.floor(Math.random() * 10) + 1;

  const mPub = modExp(g, mPriv, p);
  const uPub = modExp(g, uPriv, p);
  const tPub = modExp(g, tPriv, p);

  const stepsEl   = document.getElementById('keygenSteps');
  const hintEl    = document.getElementById('keygenHint');
  const keygenPan = document.querySelector('.keygen-panel');
  stepsEl.innerHTML = '';
  keygenPan.classList.add('running');

  function makeStep(text, cls) {
    const el = document.createElement('div');
    el.className = 'kstep ' + (cls || '');
    el.textContent = text;
    stepsEl.appendChild(el);
    return el;
  }

  function animateSteps(stepDefs) {
    let i = 0;
    const els = stepDefs.map(s => makeStep(s.text, ''));
    function next() {
      if (i > 0) {
        els[i - 1].className = 'kstep visible done';
        if (stepDefs[i - 1].onDone) stepDefs[i - 1].onDone();
      }
      if (i >= els.length) {
        keygenPan.classList.remove('running');
        hintEl.textContent = 'Key exchange complete';
        drawNetworkLines();
        refreshSigHints();
        return;
      }
      els[i].className = 'kstep visible active ' + (stepDefs[i].cls || '');
      if (stepDefs[i].onShow) stepDefs[i].onShow();
      i++;
      setTimeout(next, stepDefs[i - 1].delay || 700);
    }
    setTimeout(next, 100);
  }

  if (!attack) {
    const shared      = modExp(uPub, mPriv, p);
    const sharedCheck = modExp(mPub, uPriv, p);
    keys = {
      Mukund: { private: mPriv, public: mPub, secret: shared },
      Uzair:  { private: uPriv, public: uPub, secret: sharedCheck }
    };
    hintEl.textContent = 'Secure Diffie-Hellman exchange';

    animateSteps([
      { text: `Shared params: p=${p},  g=${g}` },
      { text: `Mukund picks private key a=${mPriv}` },
      { text: `Mukund public key = g^a mod p = ${g}^${mPriv} mod ${p} = ${mPub}`,
        onShow: () => { document.getElementById('mukund-key-display').textContent = `pub=${mPub}`; } },
      { text: `Uzair picks private key b=${uPriv}` },
      { text: `Uzair public key = g^b mod p = ${g}^${uPriv} mod ${p} = ${uPub}`,
        onShow: () => { document.getElementById('uzair-key-display').textContent = `pub=${uPub}`; } },
      { text: `Exchange: Mukund sends pubA=${mPub} → Uzair`, delay: 900,
        onShow: () => launchPacket('Mukund', 'Uzair', false, null) },
      { text: `Exchange: Uzair sends pubB=${uPub} → Mukund`, delay: 900,
        onShow: () => launchPacket('Uzair', 'Mukund', false, null) },
      { text: `Mukund computes: pubB^a mod p = ${uPub}^${mPriv} mod ${p} = ${shared}` },
      { text: `Uzair computes:  pubA^b mod p = ${mPub}^${uPriv} mod ${p} = ${sharedCheck}` },
      { text: `✓ Shared secret = ${shared}  (both sides match!)`, cls: 'done',
        onShow: () => updateKeyBadges() }
    ]);

    log(`p=${p}, g=${g}`, 'key');
    log(`Mukund: priv=${mPriv}, pub=${mPub}`, 'key');
    log(`Uzair:  priv=${uPriv}, pub=${uPub}`, 'key');
    log(`Shared secret = ${shared}`, 'ok');
    updateStatus(false);

  } else {
    const secretMT         = modExp(tPub, mPriv, p);
    const secretTU         = modExp(tPub, uPriv, p);
    const tanmayWithMukund = modExp(mPub, tPriv, p);
    const tanmayWithUzair  = modExp(uPub, tPriv, p);

    keys = {
      Mukund: { private: mPriv, public: mPub, secret: secretMT },
      Uzair:  { private: uPriv, public: uPub, secret: secretTU },
      Tanmay: { private: tPriv, public: tPub, withMukund: secretMT, withUzair: secretTU }
    };
    hintEl.textContent = '⚠ MITM — Tanmay intercepts key exchange';

    animateSteps([
      { text: `Shared params: p=${p},  g=${g}` },
      { text: `Mukund: priv a=${mPriv}  → pubA=${mPub}` },
      { text: `Uzair:  priv b=${uPriv}  → pubB=${uPub}` },
      { text: `Tanmay: priv t=${tPriv}  → pubT=${tPub}`, cls: 'warn' },
      { text: `Mukund sends pubA=${mPub} → (intercepted by Tanmay!)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Mukund', 'Tanmay', true, null) },
      { text: `Uzair sends pubB=${uPub} → (intercepted by Tanmay!)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Uzair', 'Tanmay', true, null) },
      { text: `Tanmay sends pubT=${tPub} to Mukund  (posing as Uzair)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Tanmay', 'Mukund', true, null) },
      { text: `Tanmay sends pubT=${tPub} to Uzair   (posing as Mukund)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Tanmay', 'Uzair', true, null) },
      { text: `Key M↔T = ${tPub}^${mPriv} mod ${p} = ${secretMT}`, cls: 'warn',
        onShow: () => {
          const c = document.getElementById('tkey-mt');
          c.querySelector('.tkey-value').textContent = secretMT;
          c.classList.add('has-key');
          document.getElementById('mukund-key-display').textContent = `K(M-T)=${secretMT}`;
        }
      },
      { text: `Key T↔U = ${tPub}^${uPriv} mod ${p} = ${secretTU}`, cls: 'warn',
        onShow: () => {
          const c = document.getElementById('tkey-tu');
          c.querySelector('.tkey-value').textContent = secretTU;
          c.classList.add('has-key');
          document.getElementById('uzair-key-display').textContent = `K(T-U)=${secretTU}`;
        }
      },
      { text: `⚠ Tanmay has BOTH keys! M-T=${secretMT}  T-U=${secretTU}`, cls: 'warn',
        onShow: () => updateKeyBadges() }
    ]);

    log('MITM ACTIVE', 'warn');
    log(`Tanmay pub=${tPub}, priv=${tPriv}`, 'warn');
    log(`Key Mukund↔Tanmay (M-T) = ${secretMT}`, 'warn');
    log(`Key Tanmay↔Uzair  (T-U) = ${secretTU}`, 'warn');
    updateStatus(true);
  }

  document.getElementById('tanmayNetNode').style.opacity       = attack ? '1' : '0.2';
  document.getElementById('tanmayNetNode').style.pointerEvents = attack ? 'all' : 'none';
  document.getElementById('tanmay-key-display').textContent    = attack && keys.Tanmay ? `pub=${keys.Tanmay.public}` : '—';
}

// ─── TOGGLE ATTACK ─────────────────────────────────────────────────────────
function toggleAttack() {
  attack = !attack;
  const btn   = document.getElementById('attackBtn');
  const label = document.getElementById('attackBtnLabel');
  const badge = document.getElementById('attackBadge');
  const glow  = document.getElementById('tanmayGlow');

  btn.classList.toggle('active', attack);
  label.textContent = attack ? 'Disable Attack' : 'Enable Attack';
  badge.classList.toggle('active', attack);
  badge.textContent = attack ? '⚡ Active' : 'Inactive';
  glow.classList.toggle('active', attack);

  updateStatus(attack);
  log(attack
    ? '⚠ Attack enabled — regenerate keys to see MITM exchange'
    : '✓ Secure mode — regenerate keys', attack ? 'warn' : 'ok');
  drawNetworkLines();
}

// ─── INTERCEPT QUEUE ───────────────────────────────────────────────────────
function clearInterceptQueue() {
  const queue = document.getElementById('interceptQueue');
  queue.innerHTML = '<div class="intercept-empty" id="interceptEmpty">No intercepted messages yet.</div>';
}

function showInterceptEmpty() {
  const empty = document.getElementById('interceptEmpty');
  if (empty) empty.style.display = '';
}

function hideInterceptEmpty() {
  const empty = document.getElementById('interceptEmpty');
  if (empty) empty.style.display = 'none';
}

/**
 * addInterceptCard
 * @param {string} sender
 * @param {string} receiver
 * @param {string} plaintext   — decrypted plaintext Tanmay reads
 * @param {object|null} sigInfo — { signature, senderPrivateKey } if message was signed, else null
 * @param {function} onDecision(finalText|null, forgeSignature)
 *   finalText = string → relay/modified
 *   null → drop
 *   forgeSignature (bool) → whether Tanmay attempts to recompute a matching signature
 *     (he CAN'T because he doesn't know the sender's private key — this is the key lesson)
 */
function addInterceptCard(sender, receiver, plaintext, sigInfo, onDecision) {
  hideInterceptEmpty();
  const queue = document.getElementById('interceptQueue');

  const card = document.createElement('div');
  card.className = 'intercept-card';

  // Build signature notice if message is signed
  let sigNoticeHtml = '';
  if (sigInfo) {
    sigNoticeHtml = `
      <div class="intercept-sig-notice">
        ✍ Message is SIGNED (sig=${sigInfo.signature}) — if you modify, receiver will detect tampering!
      </div>`;
  }

  card.innerHTML = `
    <div class="intercept-card-meta">
      ⚡ Intercepted: <strong>${escHtml(sender)}</strong> → <strong>${escHtml(receiver)}</strong>
    </div>
    <div class="intercept-card-original">"${escHtml(plaintext)}"</div>
    ${sigNoticeHtml}
    <div class="intercept-card-edit">
      <input class="intercept-edit-input" value="${escHtml(plaintext)}"
             placeholder="Edit message before forwarding…">
    </div>
    <div class="intercept-card-actions">
      <button class="btn-relay">✓ Relay as-is</button>
      <button class="btn-forward-modified">⚡ Forward modified</button>
      <button class="btn-drop">✕ Drop</button>
    </div>
  `;

  const editInput   = card.querySelector('.intercept-edit-input');
  const sigNoticeEl = card.querySelector('.intercept-sig-notice');
  const btnRelay    = card.querySelector('.btn-relay');
  const btnModified = card.querySelector('.btn-forward-modified');
  const btnDrop     = card.querySelector('.btn-drop');

  // Live-update the sig notice when edit input changes
  if (sigInfo && sigNoticeEl) {
    editInput.addEventListener('input', () => {
      const changed = editInput.value !== plaintext;
      if (changed) {
        sigNoticeEl.className = 'intercept-sig-notice warn-modify';
        sigNoticeEl.textContent = `⚠ You changed the message — signature (sig=${sigInfo.signature}) will NOT match. Receiver WILL detect tampering!`;
      } else {
        sigNoticeEl.className = 'intercept-sig-notice';
        sigNoticeEl.textContent = `✍ Message is SIGNED (sig=${sigInfo.signature}) — if you modify, receiver will detect tampering!`;
      }
    });
  }

  function removeCard() {
    card.remove();
    if (!document.querySelector('.intercept-card')) showInterceptEmpty();
  }

  btnRelay.addEventListener('click', () => {
    removeCard();
    onDecision(plaintext, false);
  });

  btnModified.addEventListener('click', () => {
    const modified = editInput.value.trim();
    if (!modified) { editInput.focus(); return; }
    removeCard();
    onDecision(modified, true);  // true = Tanmay tried to relay modified content
  });

  btnDrop.addEventListener('click', () => {
    removeCard();
    onDecision(null, false);
  });

  queue.appendChild(card);
  queue.scrollTop = queue.scrollHeight;
}

// ─── SEND MESSAGE ──────────────────────────────────────────────────────────
function sendMessage(sender) {
  const inputId = sender === 'Mukund' ? 'mukundInput' : 'uzairInput';
  const input   = document.getElementById(inputId);
  const msg     = input.value.trim();
  if (!msg) return;

  if (!keys[sender]) { log('Generate keys first!', 'warn'); return; }

  const receiver    = sender === 'Mukund' ? 'Uzair' : 'Mukund';
  const isSigning   = sigState[sender];

  // Compute signature if sender has signing ON
  const signature   = isSigning ? signMessage(msg, keys[sender].private) : null;
  const sigInfo     = isSigning ? { signature, senderPrivateKey: keys[sender].private } : null;

  // What we actually transmit = message + optional signature appended
  // Format: "plaintext|SIG:number"  (the | is our separator)
  const payload     = isSigning ? `${msg}|SIG:${signature}` : msg;

  if (!attack) {
    // ── SECURE MODE ──────────────────────────────────────────────────────
    const encPayload  = encrypt(payload, keys[sender].secret);
    const sigDisplay  = isSigning ? ` ✍[sig=${signature}]` : '';

    addChat('chatBox',
      `${sender} → ${receiver} (encrypted${isSigning ? ' + signed' : ''})`,
      `"${escHtml(msg)}"${sigDisplay}  [enc: ${encPayload.substring(0, 16)}…]`,
      'msg-sent-' + sender.toLowerCase(),
      isSigning ? 'none' : null
    );

    launchPacket(sender, receiver, false, () => {
      // Receiver decrypts
      const decPayload = decrypt(encPayload, keys[receiver].secret);

      if (isSigning) {
        // Parse out the message and signature
        const sepIdx  = decPayload.lastIndexOf('|SIG:');
        const recvMsg = sepIdx !== -1 ? decPayload.substring(0, sepIdx) : decPayload;
        const recvSig = sepIdx !== -1 ? parseInt(decPayload.substring(sepIdx + 5)) : NaN;

        // Verify: recompute expected sig using sender's private key
        // In secure mode, receiver knows the message arrived unmodified (no MITM)
        // but we still verify to demonstrate the mechanism
        const isValid = verifySignature(recvMsg, recvSig, keys[sender].private);

        addChat(receiver === 'Uzair' ? 'uzairBox' : 'chatBox',
          `${receiver} received from ${sender} (verified signature)`,
          `"${escHtml(recvMsg)}"`,
          'msg-recv-' + receiver.toLowerCase(),
          isValid ? 'valid' : 'invalid'
        );
        log(`${sender}→${receiver}: "${recvMsg}" | sig=${recvSig} | ${isValid ? '✓ VALID' : '✘ INVALID'}`, isValid ? 'ok' : 'tamper');
      } else {
        addChat(receiver === 'Uzair' ? 'uzairBox' : 'chatBox',
          `${receiver} received from ${sender}`,
          `"${escHtml(decPayload)}"`,
          'msg-recv-' + receiver.toLowerCase()
        );
        log(`${sender} → ${receiver}: "${decPayload}"`, 'ok');
      }
    });

  } else {
    // ── ATTACK MODE ───────────────────────────────────────────────────────
    if (!keys.Tanmay) { log('Generate keys first!', 'warn'); return; }

    const senderKey    = keys[sender].secret;
    const encPayload   = encrypt(payload, senderKey);
    const sigDisplay   = isSigning ? ` ✍[sig=${signature}]` : '';

    // Show in Mukund's/sender's panel as pending
    addChat('chatBox',
      `${sender} → ${receiver} (encrypted${isSigning ? ' + signed' : ''}, awaiting Tanmay…)`,
      `"${escHtml(msg)}"${sigDisplay}  [enc: ${encPayload.substring(0, 16)}…]`,
      'msg-sent-' + sender.toLowerCase(),
      isSigning ? 'none' : null
    );

    log(`Intercepting ${sender}→${receiver}: "${msg}"${isSigning ? ` [signed, sig=${signature}]` : ''}`, 'warn');

    // Tanmay decrypts using his shared key with sender
    const tanmayDecryptKey = sender === 'Mukund'
      ? keys.Tanmay.withMukund
      : keys.Tanmay.withUzair;

    const decPayload   = decrypt(encPayload, tanmayDecryptKey);

    // Parse the payload — get the plaintext and signature separately
    const sepIdx       = decPayload.lastIndexOf('|SIG:');
    const intercepted  = sepIdx !== -1 ? decPayload.substring(0, sepIdx) : decPayload;
    const interceptedSig = sepIdx !== -1 ? parseInt(decPayload.substring(sepIdx + 5)) : null;

    // The sigInfo passed to the card — lets Tanmay see there's a signature
    const cardSigInfo  = interceptedSig !== null
      ? { signature: interceptedSig, senderPrivateKey: keys[sender].private }
      : null;

    launchPacket(sender, 'Tanmay', true, () => {

      addInterceptCard(sender, receiver, intercepted, cardSigInfo, (finalText, wasModifiedByTanmay) => {

        if (finalText === null) {
          // DROPPED
          addChat('chatBox',
            `Tanmay dropped message from ${sender}`,
            `"${escHtml(msg)}"  ✕ dropped — ${receiver} never receives this`,
            'msg-intercept'
          );
          log(`Dropped: "${msg}"`, 'drop');
          return;
        }

        const contentChanged = finalText !== intercepted;

        // ── Signature handling ──────────────────────────────────────────
        // Tanmay CANNOT forge a valid signature because he doesn't know
        // the sender's private key. He can only forward the ORIGINAL signature
        // with his modified content — which will fail verification.
        let forwardSig = null;
        let forwardPayload;

        if (interceptedSig !== null) {
          // There was a signature. Tanmay keeps the original sig but with (possibly modified) content.
          // If content changed → verification will FAIL at receiver side.
          forwardSig     = interceptedSig;
          forwardPayload = contentChanged
            ? `${finalText}|SIG:${forwardSig}`   // modified content + OLD signature = mismatch
            : `${finalText}|SIG:${forwardSig}`;  // unchanged = still valid
        } else {
          forwardPayload = finalText;
        }

        // Show Tanmay's action
        const actionLabel = contentChanged
          ? `Tanmay modified & forwarded (${sender}→${receiver})`
          : `Tanmay relayed as-is (${sender}→${receiver})`;

        addChat('chatBox',
          actionLabel,
          contentChanged
            ? `"${escHtml(finalText)}"  <span style="color:#f87171;font-size:10px">(orig: "${escHtml(intercepted)}")</span>`
            : `"${escHtml(finalText)}"`,
          'msg-intercept'
        );

        if (contentChanged) {
          log(`Tanmay modified: "${intercepted}" → "${finalText}"${forwardSig !== null ? ` | keeps sig=${forwardSig} (will fail!)` : ''}`, 'warn');
        } else {
          log(`Tanmay relayed: "${finalText}"`, 'warn');
        }

        // Re-encrypt with receiver's key
        const tanmayReEncKey = receiver === 'Mukund'
          ? keys.Tanmay.withMukund
          : keys.Tanmay.withUzair;

        const reEncPayload = encrypt(forwardPayload, tanmayReEncKey);

        launchPacket('Tanmay', receiver, true, () => {
          // Receiver decrypts
          const decAtReceiver = decrypt(reEncPayload, keys[receiver].secret);

          // Parse message + signature at receiver
          const rSepIdx   = decAtReceiver.lastIndexOf('|SIG:');
          const recvMsg   = rSepIdx !== -1 ? decAtReceiver.substring(0, rSepIdx)      : decAtReceiver;
          const recvSig   = rSepIdx !== -1 ? parseInt(decAtReceiver.substring(rSepIdx + 5)) : null;

          let sigResult   = null;
          let sigLogPart  = '';
          let toastMsg    = '';

          if (recvSig !== null) {
            // Verify: recompute expected sig using sender's ORIGINAL private key
            // Receiver knows the sender's public key, and in this simulation
            // also knows the private key for demonstration purposes
            const isValid = verifySignature(recvMsg, recvSig, keys[sender].private);
            sigResult     = isValid ? 'valid' : 'invalid';
            sigLogPart    = ` | sig=${recvSig} → ${isValid ? '✓ VALID' : '✘ INVALID — TAMPERED!'}`;

            if (!isValid) {
              toastMsg = `${receiver} received a message from ${sender} — but the digital signature does NOT match the content!\n\nExpected signature for "${recvMsg}" ≠ ${recvSig}\n\nTanmay modified the message but could not forge ${sender}'s signature (no access to private key=${keys[sender].private}).`;
              showTamperToast(toastMsg);
              log(`🚨 TAMPER DETECTED by ${receiver}! sig=${recvSig} invalid for "${recvMsg}"`, 'tamper');
            } else {
              log(`${receiver} verified signature: VALID (Tanmay relayed unchanged)`, 'ok');
            }
          }

          const boxId = receiver === 'Uzair' ? 'uzairBox' : 'chatBox';
          const lbl   = recvSig !== null
            ? `${receiver} received from ${sender} — ${sigResult === 'valid' ? '✔ Signature Valid' : '⚠ SIGNATURE INVALID — TAMPERED!'}`
            : `${receiver} received from ${sender}${contentChanged ? ' ← modified by Tanmay' : ' ← relayed by Tanmay'}`;

          addChat(boxId, lbl,
            `"${escHtml(recvMsg)}"${contentChanged ? '  ⚡ modified by Tanmay' : ''}`,
            receiver === 'Uzair' ? 'msg-recv-uzair' : 'msg-recv-mukund',
            sigResult
          );

          log(`${receiver} received: "${recvMsg}"${sigLogPart}`, sigResult === 'invalid' ? 'tamper' : 'ok');
        });
      });
    });
  }

  input.value = '';
}

// ─── KEY MODALS ────────────────────────────────────────────────────────────
function showKeys(user) {
  if (!keys[user]) { log(`No keys for ${user} — generate keys first`, 'warn'); return; }
  const k = keys[user];
  document.getElementById('modalTitle').textContent = `${user}'s Keys`;

  const colorMap = { private: 'tanmay', public: 'mukund', secret: 'shared', withMukund: 'tanmay', withUzair: 'tanmay' };
  const labelMap = {
    private: 'Private key (keep secret)',
    public:  'Public key (broadcast)',
    secret:  'Shared secret',
    withMukund: 'Shared key with Mukund (K M-T)',
    withUzair:  'Shared key with Uzair (K T-U)'
  };

  let html = '';
  for (const [key, val] of Object.entries(k)) {
    html += `
      <div class="modal-kv">
        <span class="modal-kv-label">${labelMap[key] || key}</span>
        <span class="modal-kv-value ${colorMap[key] || ''}">${val}</span>
      </div>`;
  }
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}

function showAllKeys() {
  if (!Object.keys(keys).length) { log('No keys yet — generate keys first', 'warn'); return; }
  document.getElementById('modalTitle').textContent = 'All Keys';

  const colorMap  = { private: 'tanmay', public: 'mukund', secret: 'shared', withMukund: 'tanmay', withUzair: 'tanmay' };
  const labelMap  = { private: 'Private key', public: 'Public key', secret: 'Shared secret', withMukund: 'K with Mukund (M-T)', withUzair: 'K with Uzair (T-U)' };
  const userColor = { Mukund: 'mukund', Uzair: 'uzair', Tanmay: 'tanmay' };

  let html = '';
  for (const [user, k] of Object.entries(keys)) {
    html += `<div class="modal-section-title" style="color: var(--${userColor[user]})">${user}</div>`;
    for (const [key, val] of Object.entries(k)) {
      html += `
        <div class="modal-kv">
          <span class="modal-kv-label">${labelMap[key] || key}</span>
          <span class="modal-kv-value ${colorMap[key] || ''}">${val}</span>
        </div>`;
    }
  }
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

// ─── INIT ──────────────────────────────────────────────────────────────────
drawNetworkLines();
