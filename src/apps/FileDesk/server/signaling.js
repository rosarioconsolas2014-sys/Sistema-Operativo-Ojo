import crypto from 'crypto';
import os from 'os';

const DEVICE_ID_RE = /^\d{9}$/;
const PAIRING_CODE_RE = /^\d{6}$/;
const MAX_RELAY_CHUNK_BYTES = 262144; // 256 KB hard cap per relay chunk

export function sanitizeText(value, maxLen = 64) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeRelativePath(rawPath) {
  if (typeof rawPath !== 'string') return 'archivo';
  const normalized = rawPath
    .replace(/\\/g, '/')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .split('/')
    .filter((segment) => segment && segment !== '.' && segment !== '..')
    .map((segment) => segment.replace(/[<>:"|?*]/g, '_').trim())
    .filter(Boolean);
  return normalized.length > 0 ? normalized.join('/') : 'archivo';
}

export function normalizeIp(rawIp) {
  if (!rawIp || typeof rawIp !== 'string') return '127.0.0.1';
  let ip = rawIp.split(',')[0].trim();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  if (ip === '::1') {
    ip = '127.0.0.1';
  }
  return ip;
}

export function getLanSubnetKey(ip) {
  if (!ip) return 'local';
  if (ip === '127.0.0.1' || ip === 'localhost') return 'local-loopback';
  const parts = ip.split('.');
  if (parts.length === 4) {
    // Same /24 subnet or same NAT external IP groups peers in discovery
    if (
      parts[0] === '10' ||
      (parts[0] === '192' && parts[1] === '168') ||
      (parts[0] === '172' && Number(parts[1]) >= 16 && Number(parts[1]) <= 31)
    ) {
      return `lan-${parts[0]}.${parts[1]}.${parts[2]}`;
    }
    return `net-${ip}`;
  }
  return `net-${ip}`;
}

export function getServerLanAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push({ interface: name, address: entry.address });
      }
    }
  }
  return addresses;
}

function safeCompareCodes(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (!PAIRING_CODE_RE.test(a) || !PAIRING_CODE_RE.test(b)) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function attachSignalingServer(io) {
  const devicesById = new Map();
  const idBySocket = new Map();
  const rateLimits = new Map(); // socketId -> { count, resetAt }

  function checkRateLimit(socketId, limit = 30, windowMs = 10000) {
    const now = Date.now();
    const record = rateLimits.get(socketId);
    if (!record || now > record.resetAt) {
      rateLimits.set(socketId, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (record.count >= limit) return false;
    record.count += 1;
    return true;
  }

  function toPublicDevice(dev, viewerLanKey) {
    const isLan =
      dev.lanKey === viewerLanKey ||
      (dev.lanKey === 'local-loopback' && viewerLanKey === 'local-loopback');
    return {
      deviceId: dev.deviceId,
      deviceName: dev.deviceName,
      userName: dev.userName,
      os: dev.os,
      ip: dev.ip,
      status: dev.status,
      requirePairingCode: dev.requirePairingCode,
      lanDiscovery: dev.lanDiscovery,
      isLan,
      lastSeen: dev.lastSeen,
    };
  }

  function broadcastDirectory() {
    for (const [viewerId, viewer] of devicesById.entries()) {
      const visiblePeers = [];
      for (const [peerId, peer] of devicesById.entries()) {
        if (peerId === viewerId) continue;
        // Skip peers that blocked this viewer or were blocked by this viewer
        if (peer.blockedIds.has(viewerId) || viewer.blockedIds.has(peerId)) {
          continue;
        }
        visiblePeers.push(toPublicDevice(peer, viewer.lanKey));
      }
      io.to(viewer.socketId).emit('devices:directory', {
        peers: visiblePeers,
        yourIp: viewer.ip,
        totalOnline: devicesById.size,
      });
    }
  }

  function findDeviceByQuery(query) {
    if (typeof query !== 'string') return null;
    const cleaned = query.replace(/[\s-]/g, '').trim();
    if (DEVICE_ID_RE.test(cleaned)) {
      return devicesById.get(cleaned) || null;
    }
    const ipQuery = query.trim();
    for (const dev of devicesById.values()) {
      if (dev.ip === ipQuery) return dev;
    }
    return null;
  }

  io.on('connection', (socket) => {
    const rawIp =
      socket.handshake.headers['x-forwarded-for'] ||
      socket.handshake.address ||
      '127.0.0.1';
    const clientIp = normalizeIp(Array.isArray(rawIp) ? rawIp[0] : rawIp);
    const lanKey = getLanSubnetKey(clientIp);

    socket.on('device:register', (payload = {}, ack) => {
      const deviceId = String(payload.deviceId || '').replace(/\D/g, '');
      if (!DEVICE_ID_RE.test(deviceId)) {
        if (typeof ack === 'function') ack({ ok: false, error: 'ID de equipo inválido (debe tener 9 dígitos).' });
        return;
      }

      const prevId = idBySocket.get(socket.id);
      if (prevId && prevId !== deviceId) {
        devicesById.delete(prevId);
      }

      const existing = devicesById.get(deviceId);
      if (existing && existing.socketId !== socket.id) {
        io.to(existing.socketId).emit('session:replaced', {
          reason: 'Otra ventana o sesión registró este mismo ID.',
        });
      }

      const validStatuses = new Set(['available', 'busy', 'authorized_only']);
      const status = validStatuses.has(payload.status) ? payload.status : 'available';

      const trustedIds = new Set(
        Array.isArray(payload.trustedIds)
          ? payload.trustedIds.filter((id) => DEVICE_ID_RE.test(String(id)))
          : []
      );
      const blockedIds = new Set(
        Array.isArray(payload.blockedIds)
          ? payload.blockedIds.filter((id) => DEVICE_ID_RE.test(String(id)))
          : []
      );

      const record = {
        deviceId,
        socketId: socket.id,
        deviceName: sanitizeText(payload.deviceName, 48) || `Equipo-${deviceId.slice(-4)}`,
        userName: sanitizeText(payload.userName, 40) || 'Usuario',
        os: sanitizeText(payload.os, 40) || 'Escritorio Web',
        ip: clientIp,
        lanKey,
        status,
        requirePairingCode: Boolean(payload.requirePairingCode),
        pairingCode: PAIRING_CODE_RE.test(String(payload.pairingCode || ''))
          ? String(payload.pairingCode)
          : '',
        lanDiscovery: payload.lanDiscovery !== false,
        trustedIds,
        blockedIds,
        lastSeen: new Date().toISOString(),
      };

      devicesById.set(deviceId, record);
      idBySocket.set(socket.id, deviceId);

      if (typeof ack === 'function') {
        ack({
          ok: true,
          device: toPublicDevice(record, lanKey),
        });
      }

      broadcastDirectory();
    });

    socket.on('device:update-security', (payload = {}) => {
      const deviceId = idBySocket.get(socket.id);
      const dev = deviceId ? devicesById.get(deviceId) : null;
      if (!dev) return;

      if (typeof payload.requirePairingCode === 'boolean') {
        dev.requirePairingCode = payload.requirePairingCode;
      }
      if (PAIRING_CODE_RE.test(String(payload.pairingCode || ''))) {
        dev.pairingCode = String(payload.pairingCode);
      }
      if (Array.isArray(payload.trustedIds)) {
        dev.trustedIds = new Set(
          payload.trustedIds.filter((id) => DEVICE_ID_RE.test(String(id)))
        );
      }
      if (Array.isArray(payload.blockedIds)) {
        dev.blockedIds = new Set(
          payload.blockedIds.filter((id) => DEVICE_ID_RE.test(String(id)))
        );
      }
      if (typeof payload.deviceName === 'string') {
        dev.deviceName = sanitizeText(payload.deviceName, 48) || dev.deviceName;
      }
      if (typeof payload.userName === 'string') {
        dev.userName = sanitizeText(payload.userName, 40) || dev.userName;
      }
      if (['available', 'busy', 'authorized_only'].includes(payload.status)) {
        dev.status = payload.status;
      }
      if (typeof payload.lanDiscovery === 'boolean') {
        dev.lanDiscovery = payload.lanDiscovery;
      }
      dev.lastSeen = new Date().toISOString();
      broadcastDirectory();
    });

    socket.on('connection:request', (payload = {}, ack) => {
      if (!checkRateLimit(socket.id, 20, 10000)) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'Demasiados intentos de conexión. Espera unos segundos.' });
        }
        return;
      }

      const senderId = idBySocket.get(socket.id);
      const sender = senderId ? devicesById.get(senderId) : null;
      if (!sender) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Tu dispositivo no está registrado.' });
        return;
      }

      const target = findDeviceByQuery(String(payload.targetQuery || ''));
      if (!target) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'No se encontró ningún equipo conectado con ese ID o IP.' });
        }
        return;
      }

      if (target.deviceId === sender.deviceId) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'No puedes conectarte a tu propio dispositivo.' });
        }
        return;
      }

      if (target.blockedIds.has(sender.deviceId)) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'El equipo destinatario rechazó o bloqueó la conexión.' });
        }
        return;
      }

      if (target.status === 'authorized_only' && !target.trustedIds.has(sender.deviceId)) {
        if (typeof ack === 'function') {
          ack({
            ok: false,
            error: 'El equipo destinatario solo acepta conexiones de dispositivos autorizados.',
          });
        }
        return;
      }

      const isTrusted = target.trustedIds.has(sender.deviceId);
      const providedCode = String(payload.pairingCode || '').replace(/\D/g, '');
      const pairingValid = safeCompareCodes(providedCode, target.pairingCode);

      if (target.requirePairingCode && !isTrusted && !pairingValid) {
        if (typeof ack === 'function') {
          ack({
            ok: false,
            error: providedCode
              ? 'Código de vinculación temporal incorrecto o expirado.'
              : 'Este equipo requiere su código de vinculación temporal de 6 dígitos.',
            codeRequired: true,
          });
        }
        return;
      }

      const requestId = crypto.randomUUID();
      const isLanPeer =
        sender.lanKey === target.lanKey ||
        (sender.lanKey === 'local-loopback' && target.lanKey === 'local-loopback');

      io.to(target.socketId).emit('connection:incoming', {
        requestId,
        from: toPublicDevice(sender, target.lanKey),
        connectionMode: sanitizeText(payload.connectionMode, 24) || 'auto',
        isLanPeer,
        isTrusted,
        pairingVerified: pairingValid,
        timestamp: new Date().toISOString(),
      });

      if (typeof ack === 'function') {
        ack({
          ok: true,
          requestId,
          target: toPublicDevice(target, sender.lanKey),
        });
      }
    });

    socket.on('connection:response', (payload = {}) => {
      const responderId = idBySocket.get(socket.id);
      const responder = responderId ? devicesById.get(responderId) : null;
      if (!responder) return;

      const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
      const target = devicesById.get(targetId);
      if (!target) return;

      const isLanPeer =
        responder.lanKey === target.lanKey ||
        (responder.lanKey === 'local-loopback' && target.lanKey === 'local-loopback');

      if (payload.accepted) {
        io.to(target.socketId).emit('connection:accepted', {
          requestId: payload.requestId,
          peer: toPublicDevice(responder, target.lanKey),
          isLanPeer,
          timestamp: new Date().toISOString(),
        });
      } else {
        io.to(target.socketId).emit('connection:rejected', {
          requestId: payload.requestId,
          peerId: responder.deviceId,
          peerName: responder.deviceName,
          reason: sanitizeText(payload.reason, 120) || 'Solicitud rechazada por el destinatario.',
        });
      }
    });

    socket.on('connection:disconnect-peer', (payload = {}) => {
      const senderId = idBySocket.get(socket.id);
      if (!senderId) return;
      const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
      const target = devicesById.get(targetId);
      if (!target) return;
      io.to(target.socketId).emit('connection:peer-disconnected', {
        peerId: senderId,
      });
    });

    // WebRTC signaling relay (P2P DataChannel negotiation)
    for (const signalEvent of ['webrtc:offer', 'webrtc:answer', 'webrtc:ice-candidate']) {
      socket.on(signalEvent, (payload = {}) => {
        const senderId = idBySocket.get(socket.id);
        if (!senderId) return;
        const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
        const target = devicesById.get(targetId);
        if (!target || target.blockedIds.has(senderId)) return;

        io.to(target.socketId).emit(signalEvent, {
          ...payload,
          fromDeviceId: senderId,
        });
      });
    }

    // File Transfer Session Signaling
    socket.on('transfer:offer', (payload = {}) => {
      const senderId = idBySocket.get(socket.id);
      const sender = senderId ? devicesById.get(senderId) : null;
      if (!sender) return;

      const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
      const target = devicesById.get(targetId);
      if (!target || target.blockedIds.has(senderId)) {
        socket.emit('transfer:error', {
          transferId: payload.transferId,
          error: 'El equipo destinatario no está disponible o bloqueó la transferencia.',
        });
        return;
      }

      const filesMeta = Array.isArray(payload.filesMeta)
        ? payload.filesMeta.slice(0, 5000).map((f, idx) => ({
            index: idx,
            fileId: sanitizeText(String(f.fileId || idx), 120),
            name: sanitizeText(String(f.name || `archivo_${idx}`), 255),
            relativePath: sanitizeRelativePath(String(f.relativePath || f.name || `archivo_${idx}`)),
            size: Math.max(0, Number(f.size) || 0),
            type: sanitizeText(String(f.type || 'application/octet-stream'), 100),
            lastModified: Number(f.lastModified) || 0,
          }))
        : [];

      const totalSize = filesMeta.reduce((acc, f) => acc + f.size, 0);

      io.to(target.socketId).emit('transfer:incoming', {
        transferId: sanitizeText(String(payload.transferId || ''), 80),
        from: toPublicDevice(sender, target.lanKey),
        filesMeta,
        totalSize,
        transportPreference: sanitizeText(String(payload.transportPreference || 'auto'), 24),
        isTrusted: target.trustedIds.has(senderId),
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('transfer:decision', (payload = {}) => {
      const senderId = idBySocket.get(socket.id);
      if (!senderId) return;
      const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
      const target = devicesById.get(targetId);
      if (!target) return;

      io.to(target.socketId).emit('transfer:decision', {
        transferId: sanitizeText(String(payload.transferId || ''), 80),
        fromDeviceId: senderId,
        accepted: Boolean(payload.accepted),
        reason: sanitizeText(String(payload.reason || ''), 120),
        transportMode: sanitizeText(String(payload.transportMode || 'webrtc'), 24),
        resumeOffsets: payload.resumeOffsets && typeof payload.resumeOffsets === 'object'
          ? payload.resumeOffsets
          : {},
      });
    });

    for (const controlEvent of ['transfer:pause', 'transfer:resume-request', 'transfer:cancel']) {
      socket.on(controlEvent, (payload = {}) => {
        const senderId = idBySocket.get(socket.id);
        if (!senderId) return;
        const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
        const target = devicesById.get(targetId);
        if (!target) return;

        io.to(target.socketId).emit(controlEvent, {
          ...payload,
          fromDeviceId: senderId,
        });
      });
    }

    // Encrypted-session Socket.IO Relay Fallback (in-memory only, zero disk persistence)
    socket.on('relay:chunk', (payload = {}, ack) => {
      const senderId = idBySocket.get(socket.id);
      if (!senderId) {
        if (typeof ack === 'function') ack({ ok: false, error: 'No registrado' });
        return;
      }
      const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
      const target = devicesById.get(targetId);
      if (!target || target.blockedIds.has(senderId)) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Destinatario desconectado' });
        return;
      }

      const chunkSize = payload.chunk ? Buffer.byteLength(payload.chunk) : 0;
      if (chunkSize > MAX_RELAY_CHUNK_BYTES) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Fragmento excede el límite permitido.' });
        return;
      }

      io.to(target.socketId).emit('relay:chunk', {
        transferId: payload.transferId,
        fromDeviceId: senderId,
        fileIndex: Number(payload.fileIndex),
        offset: Number(payload.offset),
        chunk: payload.chunk,
        isLastChunk: Boolean(payload.isLastChunk),
      });

      if (typeof ack === 'function') {
        ack({ ok: true });
      }
    });

    socket.on('relay:file-complete', (payload = {}) => {
      const senderId = idBySocket.get(socket.id);
      if (!senderId) return;
      const targetId = String(payload.targetDeviceId || '').replace(/\D/g, '');
      const target = devicesById.get(targetId);
      if (!target) return;

      io.to(target.socketId).emit('relay:file-complete', {
        transferId: payload.transferId,
        fromDeviceId: senderId,
        fileIndex: Number(payload.fileIndex),
        sha256: sanitizeText(String(payload.sha256 || ''), 80),
      });
    });

    socket.on('disconnect', () => {
      rateLimits.delete(socket.id);
      const deviceId = idBySocket.get(socket.id);
      if (deviceId) {
        idBySocket.delete(socket.id);
        const current = devicesById.get(deviceId);
        if (current && current.socketId === socket.id) {
          devicesById.delete(deviceId);
        }
        io.emit('connection:peer-disconnected', { peerId: deviceId });
        broadcastDirectory();
      }
    });
  });

  return {
    getActiveCount: () => devicesById.size,
  };
}
