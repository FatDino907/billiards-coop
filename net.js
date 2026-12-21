/* Cock & Balls: Billiards Coop — net.js
   Online room-code networking over MQTT-over-WebSocket (WSS) relay.
   No WebRTC / ICE / STUN / TURN, so it works on iPhone Safari, Android, Wi-Fi and cellular.
   Star topology: host is authoritative, up to 3 guests. Same API as the old PeerJS version. */
(function () {
  const BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt', // primary: delivered every message in burst tests
    'wss://broker.emqx.io:8084/mqtt'     // fallback only: public EMQX drops ~half of 20/s bursts
  ];
  const TOPIC = 'billiards-coop-v2/room/';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O/0, I/1, L
  const HEARTBEAT_MS = 3000;
  const PEER_TIMEOUT_MS = 15000;
  const JOIN_TIMEOUT_MS = 8000;
  const HOST_PROBE_MS = 1400;

  function cleanCode(raw) {
    let s = String(raw || '').toUpperCase();
    // pull a code out of a pasted invite link
    const m = s.match(/[?&]ROOM=([A-Z0-9]{4})/);
    if (m) s = m[1];
    return s.replace(/[^A-Z0-9]/g, '');
  }
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  /* ---------------- minimal MQTT 3.1.1 over WebSocket client ---------------- */
  const te = new TextEncoder(), td = new TextDecoder();
  function encStr(s) { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  function encLen(n) { const out = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0); return out; }
  function packet(first, body) { return new Uint8Array([first, ...encLen(body.length), ...body]); }

  class Mqtt {
    constructor(url) { this.url = url; this.handlers = {}; this.buf = new Uint8Array(0); this.pid = 1; this.connected = false; this.closed = false; }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, a, b) { (this.handlers[ev] || []).forEach(fn => { try { fn(a, b); } catch (e) { console.error(e); } }); }
    connect(opts) {
      opts = opts || {};
      return new Promise((resolve, reject) => {
        let settled = false;
        let ws;
        try { ws = new WebSocket(this.url, ['mqtt']); } catch (e) { reject(e); return; }
        this.ws = ws; ws.binaryType = 'arraybuffer';
        const timer = setTimeout(() => { if (!settled) { settled = true; try { ws.close(); } catch (e) {} reject(new Error('timeout')); } }, opts.timeout || 7000);
        ws.onopen = () => {
          const cid = opts.clientId || ('cb-' + rid());
          let flags = 0x02; // clean session
          const payload = [...encStr(cid)];
          if (opts.will) { flags |= 0x04 | 0x20; payload.push(...encStr(opts.will.topic), ...encStr(opts.will.msg)); } // will + retain will
          const vh = [...encStr('MQTT'), 4, flags, 0, 30];
          this._send(packet(0x10, [...vh, ...payload]));
        };
        ws.onmessage = ev => {
          const chunk = new Uint8Array(ev.data);
          const nb = new Uint8Array(this.buf.length + chunk.length); nb.set(this.buf); nb.set(chunk, this.buf.length); this.buf = nb;
          this._parse();
        };
        ws.onerror = () => {};
        ws.onclose = () => {
          clearTimeout(timer);
          const was = this.connected; this.connected = false;
          if (!settled) { settled = true; reject(new Error('closed')); return; }
          if (!this.closed) this.emit('close', was);
        };
        this._connack = ok => { clearTimeout(timer); if (settled) return; settled = true; if (ok) { this.connected = true; this._startPing(); resolve(); } else reject(new Error('connack refused')); };
      });
    }
    _send(u8) { try { if (this.ws && this.ws.readyState === 1) this.ws.send(u8); } catch (e) {} }
    _startPing() { clearInterval(this._ping); this._ping = setInterval(() => { if (this.connected) this._send(new Uint8Array([0xC0, 0])); else clearInterval(this._ping); }, 20000); }
    _parse() {
      const b = this.buf; let off = 0;
      while (off < b.length) {
        let i = off + 1, mult = 1, len = 0, byte, ok = false;
        do { if (i >= b.length) { this.buf = b.slice(off); return; } byte = b[i++]; len += (byte & 127) * mult; mult *= 128; if (!(byte & 128)) ok = true; if (mult > 128 * 128 * 128) break; } while (byte & 128);
        if (!ok || i + len > b.length) { this.buf = b.slice(off); return; }
        const first = b[off], body = b.slice(i, i + len), type = first >> 4;
        off = i + len;
        if (type === 2) { this._connack && this._connack(body[1] === 0); }
        else if (type === 3) {
          const qos = (first >> 1) & 3;
          const tl = (body[0] << 8) | body[1];
          const topic = td.decode(body.slice(2, 2 + tl));
          let p = 2 + tl;
          if (qos > 0) { const id = (body[p] << 8) | body[p + 1]; p += 2; if (qos === 1) this._send(new Uint8Array([0x40, 2, id >> 8, id & 255])); }
          const text = td.decode(body.slice(p));
          this.emit('message', topic, text);
        }
      }
      this.buf = b.slice(off);
    }
    subscribe(topic) { const id = this.pid++ & 0xffff || 1; this._send(packet(0x82, [id >> 8, id & 255, ...encStr(topic), 0])); }
    publish(topic, str, retain) { this._send(packet(0x30 | (retain ? 1 : 0), [...encStr(topic), ...te.encode(str)])); }
    end() { this.closed = true; clearInterval(this._ping); try { this._send(new Uint8Array([0xE0, 0])); this.ws && this.ws.close(); } catch (e) {} this.connected = false; }
  }

  /* ---------------- room layer ---------------- */
  const Net = {
    role: null, code: null, seat: 0, handlers: {}, locked: false, hid: rid(),
    mqtt: null, brokerIdx: 0, cid: null, guests: {}, hostSeen: 0, _timers: [], _gen: 0,
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); },
    emit(ev, data) { (this.handlers[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); },
    makeCode() { let s = ''; for (let i = 0; i < 4; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]; return s; },
    cleanCode,
    available() { return typeof WebSocket !== 'undefined'; },
    brokerName() { return BROKERS[this.brokerIdx].includes('emqx') ? 'EMQX' : 'HiveMQ'; },
    _t(fn, ms) { const id = setTimeout(fn, ms); this._timers.push(id); return id; },
    _i(fn, ms) { const id = setInterval(fn, ms); this._timers.push(id); return id; },
    base() { return TOPIC + this.code; },

    async _connectAny(opts, gen) {
      let lastErr = null;
      for (let k = 0; k < BROKERS.length; k++) {
        const idx = (this.brokerIdx + k) % BROKERS.length;
        const m = new Mqtt(BROKERS[idx]);
        try {
          await m.connect(Object.assign({ clientId: 'cb-' + rid() }, opts || {}));
          if (gen !== this._gen) { m.end(); return null; }
          this.brokerIdx = idx; this.mqtt = m;
          return m;
        } catch (e) { lastErr = e; try { m.end(); } catch (x) {} }
      }
      throw lastErr || new Error('no broker');
    },
    _pub(sub, obj, retain) { if (this.mqtt && this.mqtt.connected) this.mqtt.publish(this.base() + '/' + sub, JSON.stringify(obj), retain); },

    /* ---------- host ---------- */
    host(code) {
      this.close();
      this.role = 'host'; this.seat = 0;
      this.code = code ? cleanCode(code) : this.makeCode();
      this.retries = 0;
      this.emit('status', { state: 'connecting', text: 'Opening room…' });
      this._openHost();
    },
    async _openHost() {
      const self = this, gen = this._gen;
      if (!this.available()) { this.emit('status', { state: 'error', text: 'This browser cannot use online play. Try Safari or Chrome.' }); return; }
      const will = { topic: this.base() + '/host', msg: JSON.stringify({ t: 'hostbye' }) };
      let m;
      try { m = await this._connectAny({ will }, gen); } catch (e) {
        if (gen !== this._gen) return;
        this.emit('status', { state: 'error', text: 'Could not reach the online service. Check your internet connection and tap Host a Room again.' });
        return;
      }
      if (!m) return;
      let occupied = false;
      m.on('message', (topic, text) => {
        if (gen !== self._gen) return;
        let d; try { d = JSON.parse(text); } catch (e) { return; }
        const sub = topic.slice(self.base().length + 1);
        if (sub === 'host' && d && d.t === 'probe') { self._pub('host', { t: 'hosthere', code: self.code, probe: true, by: self.hid }, false); return; }
        if (sub === 'host' && d && d.t === 'hosthere' && d.by !== self.hid) { occupied = true; return; }
        if (sub === 'up') self._hostMsg(d);
      });
      m.on('close', () => { if (gen === self._gen) self._hostReconnect(); });
      m.subscribe(this.base() + '/host');
      m.subscribe(this.base() + '/up');
      // collision check: is someone already hosting this code?
      self._pub('host', { t: 'probe', from: self.hid });
      await new Promise(r => setTimeout(r, HOST_PROBE_MS));
      if (gen !== self._gen) return;
      if (occupied && self.retries < 6) {
        self.retries++; self._dropMqtt();
        self.code = self.makeCode();
        self._openHost(); return;
      }
      self.hid = self.hid;
      self._announceHost();
      self.emit('code', { code: self.code });
      self.emit('status', { state: 'hosting', text: Object.keys(self.guests).length ? 'Connected' : 'Connected — Waiting for players. Share the code!' });
      self._startHostBeat();
    },
    _announceHost() { this._pub('host', { t: 'hosthere', code: this.code, locked: !!this.locked, by: this.hid }, true); },
    _startHostBeat() {
      const self = this;
      clearInterval(this._beat);
      this._beat = setInterval(() => {
        if (self.role !== 'host') { clearInterval(self._beat); return; }
        self._announceHost();
        const now = Date.now();
        for (const [id, g] of Object.entries(self.guests)) {
          if (now - g.last > PEER_TIMEOUT_MS) { delete self.guests[id]; self.emit('leave', { seat: g.seat }); }
        }
      }, HEARTBEAT_MS);
    },
    async _hostReconnect() {
      const self = this, gen = this._gen;
      this.emit('status', { state: 'reconnecting', text: 'Reconnecting to the online service…' });
      for (let tries = 0; tries < 20 && gen === this._gen; tries++) {
        await new Promise(r => setTimeout(r, Math.min(1000 + tries * 1000, 5000)));
        if (gen !== this._gen) return;
        try {
          const m = await this._connectAny({ will: { topic: this.base() + '/host', msg: JSON.stringify({ t: 'hostbye' }) } }, gen);
          if (!m) return;
          m.on('message', (topic, text) => {
            if (gen !== self._gen) return;
            let d; try { d = JSON.parse(text); } catch (e) { return; }
            const sub = topic.slice(self.base().length + 1);
            if (sub === 'host' && d && d.t === 'probe') { self._pub('host', { t: 'hosthere', code: self.code, probe: true, by: self.hid }, false); return; }
            if (sub === 'up') self._hostMsg(d);
          });
          m.on('close', () => { if (gen === self._gen) self._hostReconnect(); });
          m.subscribe(this.base() + '/host');
          m.subscribe(this.base() + '/up');
          self._announceHost();
          // ask guests to re-announce themselves
          self._pub('down', { t: '_resync' });
          self.emit('status', { state: 'hosting', text: 'Connected — back online.' });
          return;
        } catch (e) {}
      }
      if (gen === this._gen) this.emit('status', { state: 'error', text: 'Lost connection to the online service. Leave the room and host again.' });
    },
    _hostMsg(d) {
      if (!d || !d.t) return;
      const self = this;
      if (d.t === '_join') {
        const id = d.id; if (!id) return;
        let g = self.guests[id];
        if (!g) {
          if (self.locked) { self._pub('down', { t: '_full', to: id, why: 'started' }); return; }
          const used = Object.values(self.guests).map(x => x.seat);
          let seat = -1;
          for (let s = 1; s <= 3; s++) if (!used.includes(s)) { seat = s; break; }
          if (seat < 0) { self._pub('down', { t: '_full', to: id, why: 'full' }); return; }
          g = self.guests[id] = { seat, last: Date.now() };
          self._pub('down', { t: '_welcome', to: id, seat, code: self.code });
          self.emit('join', { seat, peer: id });
          return;
        }
        g.last = Date.now();
        self._pub('down', { t: '_welcome', to: id, seat: g.seat, code: self.code, rejoin: true });
        return;
      }
      const g = self.guests[d.id];
      if (!g) { if (d.t === '_msg' || d.t === '_hb') self._pub('down', { t: '_rejoin', to: d.id }); return; }
      g.last = Date.now();
      if (d.t === '_hb') return;
      if (d.t === '_bye') { delete self.guests[d.id]; self.emit('leave', { seat: g.seat }); return; }
      if (d.t === '_msg') self.emit('message', { from: g.seat, data: d.data });
    },

    /* ---------- guest ---------- */
    join(code) {
      this.close();
      this.role = 'guest'; this.code = cleanCode(code); this.cid = rid();
      this.welcomed = false; this.hostSeen = 0; this.seat = 0;
      this.emit('status', { state: 'connecting', text: 'Joining room ' + this.code + '…' });
      this._openGuest();
    },
    async _openGuest() {
      const self = this, gen = this._gen;
      if (!this.available()) { this.emit('status', { state: 'error', text: 'This browser cannot use online play. Try Safari or Chrome.' }); return; }
      let m;
      try { m = await this._connectAny({}, gen); } catch (e) {
        if (gen !== this._gen) return;
        this.emit('status', { state: 'error', text: 'Could not reach the online service. Check your internet connection and try again.' });
        return;
      }
      if (!m) return;
      m.on('message', (topic, text) => {
        if (gen !== self._gen) return;
        let d; try { d = JSON.parse(text); } catch (e) { return; }
        const sub = topic.slice(self.base().length + 1);
        if (sub === 'host') {
          if (!d) return;
          if (d.t === 'hosthere') { self.hostSeen = Date.now(); if (self.lost) { self.lost = false; self.emit('status', { state: 'connected', text: 'Connected to room ' + self.code }); } }
          else if (d.t === 'hostbye') { self.emit('status', { state: 'disconnected', text: 'The host closed the room. Ask them for a new code.' }); }
          return;
        }
        if (sub === 'down') self._guestMsg(d);
      });
      m.on('close', () => { if (gen === self._gen) self._guestReconnect(); });
      m.subscribe(this.base() + '/host');
      m.subscribe(this.base() + '/down');
      // keep asking until the host welcomes us (covers joining a moment before the host is ready)
      const sendJoin = () => { if (!self.welcomed) self._pub('up', { t: '_join', id: self.cid }); };
      sendJoin();
      const retry = setInterval(() => { if (gen !== self._gen || self.welcomed) { clearInterval(retry); return; } sendJoin(); }, 1000);
      this._timers.push(retry);
      this._t(() => {
        if (gen !== self._gen || self.welcomed) return;
        clearInterval(retry);
        self.emit('status', { state: 'error', text: 'No room found with code ' + self.code + '. Check the code with the host and try again.' });
      }, JOIN_TIMEOUT_MS);
      this._startGuestBeat();
    },
    _startGuestBeat() {
      const self = this;
      clearInterval(this._beat);
      this._beat = setInterval(() => {
        if (self.role !== 'guest') { clearInterval(self._beat); return; }
        if (self.welcomed) self._pub('up', { t: '_hb', id: self.cid });
        if (self.welcomed && self.hostSeen && Date.now() - self.hostSeen > PEER_TIMEOUT_MS && !self.lost) {
          self.lost = true;
          self.emit('status', { state: 'disconnected', text: 'Lost contact with the host. Waiting for them to come back…' });
        }
      }, HEARTBEAT_MS);
    },
    async _guestReconnect() {
      const self = this, gen = this._gen;
      this.emit('status', { state: 'reconnecting', text: 'Reconnecting to the online service…' });
      for (let tries = 0; tries < 20 && gen === this._gen; tries++) {
        await new Promise(r => setTimeout(r, Math.min(1000 + tries * 1000, 5000)));
        if (gen !== this._gen) return;
        try {
          const m = await this._connectAny({}, gen);
          if (!m) return;
          m.on('message', (topic, text) => {
            if (gen !== self._gen) return;
            let d; try { d = JSON.parse(text); } catch (e) { return; }
            const sub = topic.slice(self.base().length + 1);
            if (sub === 'host') { if (d && d.t === 'hosthere') self.hostSeen = Date.now(); else if (d && d.t === 'hostbye') self.emit('status', { state: 'disconnected', text: 'The host closed the room.' }); return; }
            if (sub === 'down') self._guestMsg(d);
          });
          m.on('close', () => { if (gen === self._gen) self._guestReconnect(); });
          m.subscribe(this.base() + '/host');
          m.subscribe(this.base() + '/down');
          if (self.welcomed) self._pub('up', { t: '_join', id: self.cid });
          return;
        } catch (e) {}
      }
    },
    _guestMsg(d) {
      if (!d || !d.t) return;
      const self = this;
      if (d.t === '_welcome') {
        if (d.to !== self.cid) return;
        self.hostSeen = Date.now();
        const first = !self.welcomed;
        self.welcomed = true; self.seat = d.seat;
        if (first) { self.emit('status', { state: 'connected', text: 'Connected to room ' + self.code + ' — waiting for the host to start.' }); self.emit('welcome', { seat: d.seat, code: self.code }); }
        return;
      }
      if (d.t === '_full') {
        if (d.to !== self.cid) return;
        self.emit('status', { state: 'error', text: d.why === 'started' ? 'That match already started. Ask the host for a new room.' : 'That room is full (4 players).' });
        return;
      }
      if (d.t === '_rejoin') { if (d.to === self.cid && self.welcomed) self._pub('up', { t: '_join', id: self.cid }); return; }
      if (d.t === '_resync') { if (self.welcomed) self._pub('up', { t: '_join', id: self.cid }); return; }
      if (d.t === '_hostleft') { self.emit('status', { state: 'disconnected', text: 'The host closed the room. Ask them for a new code.' }); return; }
      if (d.t === '_msg') {
        if (d.to !== undefined && d.to !== self.seat) return;
        if (!self.welcomed) return;
        const key = JSON.stringify(d.data);
        if (key === self._lastKey && Date.now() - self._lastKeyT < 600) return;
        self._lastKey = key; self._lastKeyT = Date.now();
        self.emit('message', { from: 0, data: d.data });
      }
    },

    /* ---------- sending (same API as before) ---------- */
    sendToHost(data) { if (this.role === 'guest' && this.welcomed) this._pub('up', { t: '_msg', id: this.cid, data }); },
    sendTo(seat, data) { if (this.role === 'host') this._pubDown({ t: '_msg', to: seat, data }); },
    _key(data) { return data && (data.t === 'snap' ? data.full : ['lobby', 'start', 'lobbyBack', 'emotev'].includes(data.t)); },
    _pubDown(obj) { this._pub('down', obj); if (this._key(obj.data)) { const gen = this._gen; setTimeout(() => { if (gen === this._gen) this._pub('down', obj); }, 140); } },
    broadcast(data) { if (this.role === 'host') this._pubDown({ t: '_msg', data }); },
    guestCount() { return Object.keys(this.guests).length; },
    _dropMqtt() { if (this.mqtt) { const m = this.mqtt; this.mqtt = null; m.closed = true; try { m.end(); } catch (e) {} } },
    close() {
      this._gen++;
      try {
        if (this.mqtt && this.mqtt.connected) {
          if (this.role === 'host') this._pub('host', '', true), this._pub('down', { t: '_hostleft' });
          else if (this.role === 'guest' && this.welcomed) this._pub('up', { t: '_bye', id: this.cid });
        }
      } catch (e) {}
      this._timers.forEach(id => { clearTimeout(id); clearInterval(id); }); this._timers = [];
      clearInterval(this._beat);
      const m = this.mqtt; this.mqtt = null;
      if (m) setTimeout(() => m.end(), 150);
      this.guests = {}; this.role = null; this.locked = false; this.welcomed = false;
    }
  };
  // tell guests right away if the host navigates away
  window.addEventListener('pagehide', () => { if (Net.role) { try { if (Net.role === 'host') Net._pub('host', '', true); else if (Net.welcomed) Net._pub('up', { t: '_bye', id: Net.cid }); } catch (e) {} } });
  window.Net = Net;
})();
