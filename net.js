/* Cock & Balls: Billiards Coop — net.js
   PeerJS room-code networking. Star topology: host is authoritative, up to 3 guests. */
(function () {
  const PREFIX = 'cockballs-coop-v1-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const Net = {
    role: null, peer: null, conns: {}, hostConn: null, code: null,
    seat: 0, handlers: {}, retries: 0,
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); },
    emit(ev, data) { (this.handlers[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); },
    makeCode() { let s = ''; for (let i = 0; i < 4; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]; return s; },
    available() { return typeof Peer !== 'undefined'; },

    host(code) {
      this.close();
      this.role = 'host'; this.seat = 0;
      this.code = (code || this.makeCode()).toUpperCase();
      this.retries = 0;
      this._openHost();
    },
    _openHost() {
      const self = this;
      if (!this.available()) { this.emit('status', { state: 'error', text: 'Online play library failed to load. Check your connection.' }); return; }
      const peer = new Peer(PREFIX + this.code, { debug: 0 });
      this.peer = peer;
      peer.on('open', () => self.emit('status', { state: 'hosting', text: 'Room open! Share the code.' }));
      peer.on('connection', conn => self._hostAccept(conn));
      peer.on('disconnected', () => { self.emit('status', { state: 'reconnecting', text: 'Reconnecting to the online service…' }); try { peer.reconnect(); } catch (e) {} });
      peer.on('error', err => {
        if (err && err.type === 'unavailable-id' && self.retries < 5) { self.retries++; self.code = self.makeCode(); try { peer.destroy(); } catch (e) {} self._openHost(); return; }
        self.emit('status', { state: 'error', text: 'Connection problem: ' + (err && err.type || 'unknown') });
      });
    },
    _hostAccept(conn) {
      const self = this;
      conn.on('open', () => {
        const used = Object.values(self.conns).map(c => c.seat);
        let seat = -1;
        for (let s = 1; s <= 3; s++) if (!used.includes(s)) { seat = s; break; }
        if (seat < 0 || self.locked) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 400); return; }
        self.conns[conn.peer] = { conn, seat };
        conn.send({ t: 'welcome', seat, code: self.code });
        self.emit('join', { seat, peer: conn.peer });
      });
      conn.on('data', data => { const c = self.conns[conn.peer]; if (c) self.emit('message', { from: c.seat, data }); });
      conn.on('close', () => { const c = self.conns[conn.peer]; if (c) { delete self.conns[conn.peer]; self.emit('leave', { seat: c.seat }); } });
      conn.on('error', () => {});
    },
    join(code) {
      this.close();
      this.role = 'guest'; this.code = String(code || '').toUpperCase();
      const self = this;
      if (!this.available()) { this.emit('status', { state: 'error', text: 'Online play library failed to load. Check your connection.' }); return; }
      const peer = new Peer({ debug: 0 });
      this.peer = peer;
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + self.code, { reliable: true });
        self.hostConn = conn;
        conn.on('open', () => self.emit('status', { state: 'connected', text: 'Connected to room ' + self.code }));
        conn.on('data', data => {
          if (data && data.t === 'welcome') { self.seat = data.seat; self.emit('welcome', data); return; }
          if (data && data.t === 'full') { self.emit('status', { state: 'error', text: 'That room is full or the match already started.' }); return; }
          self.emit('message', { from: 0, data });
        });
        conn.on('close', () => self.emit('status', { state: 'disconnected', text: 'Disconnected from the host. Ask them for a new code or go back to the lobby.' }));
        setTimeout(() => { if (!conn.open) self.emit('status', { state: 'error', text: 'Could not find room ' + self.code + '. Check the code and try again.' }); }, 12000);
      });
      peer.on('error', err => {
        const t = err && err.type;
        self.emit('status', { state: 'error', text: t === 'peer-unavailable' ? 'No room found with code ' + self.code + '.' : 'Connection problem: ' + (t || 'unknown') });
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    },
    sendToHost(data) { if (this.hostConn && this.hostConn.open) { try { this.hostConn.send(data); } catch (e) {} } },
    sendTo(seat, data) { for (const c of Object.values(this.conns)) if (c.seat === seat && c.conn.open) { try { c.conn.send(data); } catch (e) {} } },
    broadcast(data) { for (const c of Object.values(this.conns)) if (c.conn.open) { try { c.conn.send(data); } catch (e) {} } },
    guestCount() { return Object.keys(this.conns).length; },
    close() {
      try { if (this.peer) this.peer.destroy(); } catch (e) {}
      this.peer = null; this.conns = {}; this.hostConn = null; this.role = null; this.locked = false;
    }
  };
  window.Net = Net;
})();
