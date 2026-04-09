// ─── PARAMS ────────────────────────────────────────────────────────────────
const p = 23, g = 5;
let attack = false;
let keys   = {};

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

// ─── LOG / CHAT HELPERS ────────────────────────────────────────────────────
function log(msg, type = 'info') {
  const box = document.getElementById('logBox');
  const el  = document.createElement('div');
  el.className = 'log-entry log-' + type;
  el.textContent = msg;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function addChat(boxId, labelText, msgText, cssClass) {
  const box = document.getElementById(boxId);
  const el  = document.createElement('div');
  el.className = 'chat-msg ' + cssClass;
  el.innerHTML = `<span class="msg-label">${labelText}</span>${msgText}`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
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
  const w = canvas.offsetWidth || 200;
  const h = 60;
  canvas.width = w;
  canvas.height = h;
  ctx.clearRect(0, 0, w, h);

  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.5;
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

  const rect  = nodes.getBoundingClientRect();
  const tRect = track.getBoundingClientRect();

  const nodeEls = {
    Mukund: document.querySelector('.node-mukund'),
    Tanmay: document.querySelector('#tanmayNetNode'),
    Uzair:  document.querySelector('.node-uzair')
  };

  function nodeCenter(name) {
    const el = nodeEls[name];
    if (!el) return (rect.left - tRect.left) + getNodePercent(name) * rect.width;
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2 - tRect.left;
  }

  const startX = nodeCenter(fromName);
  const endX   = nodeCenter(toName);

  const pkt = document.createElement('div');
  pkt.className = 'packet ' + (isAttackPkt ? 'attack' : (toName === 'Uzair' || fromName === 'Uzair' ? 'uzair' : 'secure'));
  pkt.style.left = startX + 'px';
  track.appendChild(pkt);

  const dur   = 800;
  const start = performance.now();

  function step(now) {
    const t    = Math.min((now - start) / dur, 1);
    const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    pkt.style.left = (startX + (endX - startX) * ease) + 'px';
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      pkt.remove();
      if (onArrive) onArrive();
    }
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
      { text: `Shared params: p=${p},  g=${g}`, cls: '' },
      { text: `Mukund picks private key a=${mPriv}`, cls: '' },
      { text: `Mukund public key = g^a mod p = ${g}^${mPriv} mod ${p} = ${mPub}`, cls: '',
        onShow: () => { document.getElementById('mukund-key-display').textContent = `pub=${mPub}`; } },
      { text: `Uzair picks private key b=${uPriv}`, cls: '' },
      { text: `Uzair public key = g^b mod p = ${g}^${uPriv} mod ${p} = ${uPub}`, cls: '',
        onShow: () => { document.getElementById('uzair-key-display').textContent = `pub=${uPub}`; } },
      { text: `Exchange: Mukund sends pubA=${mPub} → Uzair`, delay: 900,
        onShow: () => launchPacket('Mukund', 'Uzair', false, null) },
      { text: `Exchange: Uzair sends pubB=${uPub} → Mukund`, delay: 900,
        onShow: () => launchPacket('Uzair', 'Mukund', false, null) },
      { text: `Mukund computes: pubB^a mod p = ${uPub}^${mPriv} mod ${p} = ${shared}`, cls: '' },
      { text: `Uzair computes:  pubA^b mod p = ${mPub}^${uPriv} mod ${p} = ${sharedCheck}`, cls: '' },
      { text: `✓ Shared secret = ${shared}  (both sides match!)`, cls: 'done',
        onShow: () => { updateKeyBadges(); } }
    ]);

    log(`p=${p}, g=${g}`, 'key');
    log(`Mukund: priv=${mPriv}, pub=${mPub}`, 'key');
    log(`Uzair:  priv=${uPriv}, pub=${uPub}`, 'key');
    log(`Shared secret = ${shared}`, 'ok');
    updateStatus(false);

  } else {
    const secretMT        = modExp(tPub, mPriv, p);
    const secretTU        = modExp(tPub, uPriv, p);
    const tanmayWithMukund = modExp(mPub, tPriv, p);
    const tanmayWithUzair  = modExp(uPub, tPriv, p);

    keys = {
      Mukund: { private: mPriv, public: mPub, secret: secretMT },
      Uzair:  { private: uPriv, public: uPub, secret: secretTU },
      Tanmay: { private: tPriv, public: tPub, withMukund: secretMT, withUzair: secretTU }
    };

    hintEl.textContent = '⚠ MITM — Tanmay intercepts key exchange';

    animateSteps([
      { text: `Shared params: p=${p},  g=${g}`, cls: '' },
      { text: `Mukund: priv a=${mPriv}  → pubA=${mPub}`, cls: '' },
      { text: `Uzair:  priv b=${uPriv}  → pubB=${uPub}`, cls: '' },
      { text: `Tanmay: priv t=${tPriv}  → pubT=${tPub}`, cls: 'warn' },
      { text: `Mukund sends pubA=${mPub} → (intercepted by Tanmay!)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Mukund', 'Tanmay', true, null) },
      { text: `Uzair sends pubB=${uPub} → (intercepted by Tanmay!)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Uzair', 'Tanmay', true, null) },
      { text: `Tanmay sends pubT=${tPub} to Mukund  (posing as Uzair)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Tanmay', 'Mukund', true, null) },
      { text: `Tanmay sends pubT=${tPub} to Uzair   (posing as Mukund)`, delay: 1000, cls: 'warn',
        onShow: () => launchPacket('Tanmay', 'Uzair', true, null) },
      { text: `Key M↔T = pubT^a mod p = ${tPub}^${mPriv} mod ${p} = ${secretMT}`, cls: 'warn',
        onShow: () => {
          const c = document.getElementById('tkey-mt');
          c.querySelector('.tkey-value').textContent = secretMT;
          c.classList.add('has-key');
          document.getElementById('mukund-key-display').textContent = `K(M-T)=${secretMT}`;
        }
      },
      { text: `Key T↔U = pubT^b mod p = ${tPub}^${uPriv} mod ${p} = ${secretTU}`, cls: 'warn',
        onShow: () => {
          const c = document.getElementById('tkey-tu');
          c.querySelector('.tkey-value').textContent = secretTU;
          c.classList.add('has-key');
          document.getElementById('uzair-key-display').textContent = `K(T-U)=${secretTU}`;
        }
      },
      { text: `⚠ Tanmay has BOTH keys! M-T=${secretMT}  T-U=${secretTU}`, cls: 'warn',
        onShow: () => { updateKeyBadges(); } }
    ]);

    log('MITM ACTIVE', 'warn');
    log(`Tanmay pub=${tPub}, priv=${tPriv}`, 'warn');
    log(`Key Mukund↔Tanmay (M-T) = ${secretMT}`, 'warn');
    log(`Key Tanmay↔Uzair  (T-U) = ${secretTU}`, 'warn');
    updateStatus(true);
  }

  document.getElementById('tanmayNetNode').style.opacity      = attack ? '1'   : '0.2';
  document.getElementById('tanmayNetNode').style.pointerEvents = attack ? 'all' : 'none';
  document.getElementById('tanmay-key-display').textContent   = attack && keys.Tanmay
    ? `pub=${keys.Tanmay.public}` : '—';
}

function updateKeyBadges() {
  const mBadge = document.getElementById('mukund-badge');
  const uBadge = document.getElementById('uzair-badge');
  if (keys.Mukund) mBadge.textContent = `secret=${keys.Mukund.secret}`;
  if (keys.Uzair)  uBadge.textContent = `secret=${keys.Uzair.secret}`;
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
  log(attack ? '⚠ Attack enabled — regenerate keys to see MITM exchange' : '✓ Secure mode — regenerate keys', attack ? 'warn' : 'ok');
  drawNetworkLines();
}

function updateStatus(isAttack) {
  const pill  = document.getElementById('statusPill');
  const label = document.getElementById('statusLabel');
  pill.classList.toggle('danger', isAttack);
  label.textContent = isAttack ? 'MITM Active' : 'Secure';
}

// ─── INTERCEPT QUEUE ───────────────────────────────────────────────────────
// Each queued item: { sender, receiver, plaintext, cardEl }
// Tanmay can relay-as-is, forward-modified, or drop.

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
 * Adds an intercept card to Tanmay's queue.
 * sender → receiver, plaintext already decrypted by Tanmay.
 * onDecision(finalText | null) is called when Tanmay acts.
 *   finalText = string → relay (possibly modified)
 *   null → drop
 */
function addInterceptCard(sender, receiver, plaintext, onDecision) {
  hideInterceptEmpty();
  const queue = document.getElementById('interceptQueue');

  const card = document.createElement('div');
  card.className = 'intercept-card';

  card.innerHTML = `
    <div class="intercept-card-meta">
      ⚡ Intercepted: <strong>${sender}</strong> → <strong>${receiver}</strong>
    </div>
    <div class="intercept-card-original">"${escHtml(plaintext)}"</div>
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
  const btnRelay    = card.querySelector('.btn-relay');
  const btnModified = card.querySelector('.btn-forward-modified');
  const btnDrop     = card.querySelector('.btn-drop');

  function removeCard() {
    card.remove();
    // If queue is empty, show placeholder
    if (!document.querySelector('.intercept-card')) {
      showInterceptEmpty();
    }
  }

  btnRelay.addEventListener('click', () => {
    removeCard();
    onDecision(plaintext);       // relay original
  });

  btnModified.addEventListener('click', () => {
    const modified = editInput.value.trim();
    if (!modified) { editInput.focus(); return; }
    removeCard();
    onDecision(modified);        // relay modified text
  });

  btnDrop.addEventListener('click', () => {
    removeCard();
    onDecision(null);            // drop
  });

  queue.appendChild(card);
  queue.scrollTop = queue.scrollHeight;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── SEND MESSAGE ──────────────────────────────────────────────────────────
function sendMessage(sender) {
  const inputId = sender === 'Mukund' ? 'mukundInput' : 'uzairInput';
  const input   = document.getElementById(inputId);
  const msg     = input.value.trim();
  if (!msg) return;

  if (!keys[sender]) {
    log('Generate keys first!', 'warn'); return;
  }

  const receiver = sender === 'Mukund' ? 'Uzair' : 'Mukund';

  if (!attack) {
    // ── SECURE MODE ──────────────────────────────────────────────
    addChat('chatBox',
      `${sender} → ${receiver} (encrypted)`,
      `"${msg}"  [enc: ${encrypt(msg, keys[sender].secret).substring(0, 18)}…]`,
      'msg-sent-' + sender.toLowerCase()
    );

    launchPacket(sender, receiver, false, () => {
      addChat('uzairBox',
        `${receiver} received from ${sender}`,
        `"${msg}"`,
        'msg-recv-' + receiver.toLowerCase()
      );
      log(`${sender} → ${receiver}: "${msg}"`, 'ok');
    });

  } else {
    // ── ATTACK MODE — message waits for Tanmay's decision ────────
    if (!keys.Tanmay) { log('Generate keys first!', 'warn'); return; }

    const senderKey    = keys[sender].secret;
    const encryptedMsg = encrypt(msg, senderKey);

    // Show sender's outbound in left panel (pending)
    addChat('chatBox',
      `${sender} → ${receiver} (encrypted, awaiting Tanmay…)`,
      `"${msg}"  [enc: ${encryptedMsg.substring(0, 18)}…]`,
      'msg-sent-' + sender.toLowerCase()
    );

    log(`Intercepting ${sender}→${receiver}: "${msg}"`, 'warn');

    // Tanmay decrypts to read plaintext
    const tanmayDecryptKey = sender === 'Mukund'
      ? keys.Tanmay.withMukund
      : keys.Tanmay.withUzair;

    const intercepted = decrypt(encryptedMsg, tanmayDecryptKey);

    // Animate packet to Tanmay first
    launchPacket(sender, 'Tanmay', true, () => {

      // Show the intercept card in Tanmay's panel
      addInterceptCard(sender, receiver, intercepted, (finalText) => {

        if (finalText === null) {
          // ── DROPPED ──
          addChat('chatBox',
            `Tanmay dropped message from ${sender}`,
            `"${msg}"  ✕ dropped — ${receiver} never receives this`,
            'msg-intercept'
          );
          log(`Dropped message from ${sender}: "${msg}"`, 'drop');
          return;
        }

        const wasModified = finalText !== intercepted;

        // Show Tanmay's action in left panel
        addChat('chatBox',
          wasModified
            ? `Tanmay modified & forwarded (${sender}→${receiver})`
            : `Tanmay relayed as-is (${sender}→${receiver})`,
          `"${finalText}"` + (wasModified ? `  <span style="color:#f87171;font-size:10px">(original: "${escHtml(intercepted)}")</span>` : ''),
          'msg-intercept'
        );

        if (wasModified) {
          log(`Tanmay modified "${intercepted}" → "${finalText}"`, 'warn');
        } else {
          log(`Tanmay relayed: "${finalText}"`, 'warn');
        }

        // Tanmay re-encrypts with receiver's key and forwards
        const tanmayReEncryptKey = receiver === 'Mukund'
          ? keys.Tanmay.withMukund
          : keys.Tanmay.withUzair;

        const reEncrypted = encrypt(finalText, tanmayReEncryptKey);

        launchPacket('Tanmay', receiver, true, () => {
          const receivedMsg = decrypt(reEncrypted, keys[receiver].secret);

          if (receiver === 'Uzair') {
            addChat('uzairBox',
              `Uzair received from Mukund (K(T-U)=${keys.Uzair.secret})`,
              `"${receivedMsg}"${wasModified ? '  ⚡ modified by Tanmay' : '  ← relayed by Tanmay'}`,
              'msg-recv-uzair'
            );
          } else {
            addChat('chatBox',
              `Mukund received from Uzair (K(M-T)=${keys.Mukund.secret})`,
              `"${receivedMsg}"${wasModified ? '  ⚡ modified by Tanmay' : '  ← relayed by Tanmay'}`,
              'msg-recv-mukund'
            );
          }

          log(`${receiver} received: "${receivedMsg}" (unaware of MITM)`, wasModified ? 'warn' : 'ok');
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

  const colorMap = { private: 'tanmay', public: 'mukund', secret: 'shared', withMukund: 'tanmay', withUzair: 'tanmay' };
  const labelMap = {
    private: 'Private key', public: 'Public key', secret: 'Shared secret',
    withMukund: 'K with Mukund (M-T)', withUzair: 'K with Uzair (T-U)'
  };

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
