import { resolveSafeFilename, sanitizeRelativePath } from '../utils/security.js';

export const CHUNK_SIZE = 65536; // 64 KB chunks for WebRTC DataChannel & low memory footprint
const MAX_DC_BUFFERED = 1024 * 1024; // 1 MB backpressure limit

// Binary frame encoder: [2B transferIdLen][transferId UTF8][4B fileIndex][8B offset][chunk bytes]
export function encodeBinaryChunk(transferId, fileIndex, offset, chunkBuffer) {
  const idBytes = new TextEncoder().encode(transferId);
  const headerLen = 2 + idBytes.length + 4 + 8;
  const out = new Uint8Array(headerLen + chunkBuffer.byteLength);
  const view = new DataView(out.buffer);
  view.setUint16(0, idBytes.length, false);
  out.set(idBytes, 2);
  view.setUint32(2 + idBytes.length, fileIndex, false);
  view.setFloat64(6 + idBytes.length, offset, false);
  out.set(new Uint8Array(chunkBuffer), headerLen);
  return out.buffer;
}

export function decodeBinaryChunk(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const idLen = view.getUint16(0, false);
  const idBytes = new Uint8Array(arrayBuffer, 2, idLen);
  const transferId = new TextDecoder().decode(idBytes);
  const fileIndex = view.getUint32(2 + idLen, false);
  const offset = view.getFloat64(6 + idLen, false);
  const headerLen = 2 + idLen + 4 + 8;
  const data = arrayBuffer.slice(headerLen);
  return { transferId, fileIndex, offset, data };
}

async function computeBufferSha256(buffer) {
  try {
    if (!crypto?.subtle) return '';
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return '';
  }
}

export class TransferEngine {
  constructor({ socket, getIceServers, onIncomingChunkControl, onTransferStateChange }) {
    this.socket = socket;
    this.getIceServers = getIceServers;
    this.onIncomingChunkControl = onIncomingChunkControl;
    this.onTransferStateChange = onTransferStateChange;

    this.peers = new Map(); // peerId -> { pc, dc, iceQueue, connected }
    this.outgoingJobs = new Map(); // transferId -> job state
    this.incomingJobs = new Map(); // transferId -> receiver buffer/disk state
  }

  async ensurePeerChannel(targetDeviceId, { preferP2P = true, isInitiator = false } = {}) {
    if (!preferP2P) {
      return { mode: 'relay', dc: null };
    }

    const existing = this.peers.get(targetDeviceId);
    if (existing?.dc && existing.dc.readyState === 'open') {
      return { mode: 'webrtc', dc: existing.dc };
    }

    const iceServers = await this.getIceServers();
    const pc = new RTCPeerConnection({ iceServers });
    const entry = {
      pc,
      dc: null,
      iceQueue: [],
      remoteDescSet: false,
    };
    this.peers.set(targetDeviceId, entry);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('webrtc:ice-candidate', {
          targetDeviceId,
          candidate: event.candidate,
        });
      }
    };

    const waitForChannelOpen = (dc) =>
      new Promise((resolve) => {
        if (dc.readyState === 'open') {
          resolve({ mode: 'webrtc', dc });
          return;
        }
        const timer = setTimeout(() => {
          resolve({ mode: 'relay', dc: null });
        }, 6500);

        dc.onopen = () => {
          clearTimeout(timer);
          resolve({ mode: 'webrtc', dc });
        };
        dc.onerror = () => {
          clearTimeout(timer);
          resolve({ mode: 'relay', dc: null });
        };
      });

    if (isInitiator) {
      const dc = pc.createDataChannel('filedesk-data', { ordered: true });
      dc.binaryType = 'arraybuffer';
      dc.bufferedAmountLowThreshold = 262144;
      this.bindDataChannelListeners(targetDeviceId, dc);
      entry.dc = dc;

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.socket.emit('webrtc:offer', {
        targetDeviceId,
        sdp: pc.localDescription,
      });

      return waitForChannelOpen(dc);
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ mode: 'relay', dc: null }), 6500);
      pc.ondatachannel = (event) => {
        const dc = event.channel;
        dc.binaryType = 'arraybuffer';
        dc.bufferedAmountLowThreshold = 262144;
        this.bindDataChannelListeners(targetDeviceId, dc);
        entry.dc = dc;
        if (dc.readyState === 'open') {
          clearTimeout(timer);
          resolve({ mode: 'webrtc', dc });
        } else {
          dc.onopen = () => {
            clearTimeout(timer);
            resolve({ mode: 'webrtc', dc });
          };
        }
      };
    });
  }

  bindDataChannelListeners(peerId, dc) {
    dc.onmessage = async (event) => {
      if (typeof event.data === 'string') {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'file-start') {
            await this.handleIncomingFileStart(msg);
          } else if (msg.type === 'file-end') {
            await this.handleIncomingFileEnd(msg);
          } else if (msg.type === 'transfer-complete') {
            this.finishIncomingTransfer(msg.transferId);
          } else if (msg.type === 'transfer-pause' || msg.type === 'transfer-cancel') {
            this.onIncomingChunkControl?.(msg);
          }
        } catch {
          // Ignore malformed control message
        }
      } else if (event.data instanceof ArrayBuffer) {
        const { transferId, fileIndex, offset, data } = decodeBinaryChunk(event.data);
        await this.handleIncomingChunk({ transferId, fileIndex, offset, data });
      }
    };

    dc.onclose = () => {
      const entry = this.peers.get(peerId);
      if (entry && entry.dc === dc) {
        entry.dc = null;
      }
    };
  }

  async handleSignalOffer({ fromDeviceId, sdp }) {
    const iceServers = await this.getIceServers();
    let entry = this.peers.get(fromDeviceId);
    if (entry?.pc) {
      try {
        entry.pc.close();
      } catch {
        // ignore
      }
    }

    const pc = new RTCPeerConnection({ iceServers });
    entry = { pc, dc: null, iceQueue: [], remoteDescSet: false };
    this.peers.set(fromDeviceId, entry);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('webrtc:ice-candidate', {
          targetDeviceId: fromDeviceId,
          candidate: event.candidate,
        });
      }
    };

    pc.ondatachannel = (event) => {
      const dc = event.channel;
      dc.binaryType = 'arraybuffer';
      dc.bufferedAmountLowThreshold = 262144;
      this.bindDataChannelListeners(fromDeviceId, dc);
      entry.dc = dc;
    };

    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    entry.remoteDescSet = true;

    while (entry.iceQueue.length > 0) {
      const cand = entry.iceQueue.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale candidate
      }
    }

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.socket.emit('webrtc:answer', {
      targetDeviceId: fromDeviceId,
      sdp: pc.localDescription,
    });
  }

  async handleSignalAnswer({ fromDeviceId, sdp }) {
    const entry = this.peers.get(fromDeviceId);
    if (!entry?.pc) return;
    await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    entry.remoteDescSet = true;
    while (entry.iceQueue.length > 0) {
      const cand = entry.iceQueue.shift();
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore
      }
    }
  }

  async handleSignalIce({ fromDeviceId, candidate }) {
    const entry = this.peers.get(fromDeviceId);
    if (!entry?.pc) return;
    if (entry.remoteDescSet) {
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore
      }
    } else {
      entry.iceQueue.push(candidate);
    }
  }

  closePeer(peerId) {
    const entry = this.peers.get(peerId);
    if (entry) {
      try {
        entry.dc?.close();
        entry.pc?.close();
      } catch {
        // ignore
      }
      this.peers.delete(peerId);
    }
  }

  closeAllPeers() {
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId);
    }
  }

  // Register incoming transfer metadata so chunks can stream to disk or Blob
  prepareIncomingTransfer({ transferId, filesMeta, directoryHandle = null, overwritePolicy = 'rename' }) {
    const existing = this.incomingJobs.get(transferId);
    if (existing) {
      existing.directoryHandle = directoryHandle || existing.directoryHandle;
      existing.overwritePolicy = overwritePolicy;
      return existing;
    }

    const totalSize = filesMeta.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
    const job = {
      transferId,
      filesMeta,
      totalSize,
      directoryHandle,
      overwritePolicy,
      fileWriters: new Map(), // fileIndex -> { writable?, chunks?, receivedBytes, safePath, done }
      receivedBytesTotal: 0,
      lastTickTime: performance.now(),
      lastTickBytes: 0,
      speedBps: 0,
      cancelled: false,
      paused: false,
      usedNamesInSession: new Set(),
    };
    this.incomingJobs.set(transferId, job);
    return job;
  }

  getResumeOffsets(transferId) {
    const job = this.incomingJobs.get(transferId);
    if (!job) return {};
    const offsets = {};
    for (const [idx, writer] of job.fileWriters.entries()) {
      offsets[idx] = writer.done ? job.filesMeta[idx]?.size || writer.receivedBytes : writer.receivedBytes;
    }
    return offsets;
  }

  async openFileWriter(job, fileIndex) {
    let writer = job.fileWriters.get(fileIndex);
    if (writer) return writer;

    const meta = job.filesMeta[fileIndex];
    if (!meta) return null;

    const cleanRelPath = sanitizeRelativePath(meta.relativePath || meta.name);
    const segments = cleanRelPath.split('/');
    const fileName = segments.pop() || 'archivo';

    writer = {
      fileIndex,
      receivedBytes: 0,
      chunks: [],
      writable: null,
      finalName: fileName,
      done: false,
    };

    if (job.directoryHandle) {
      try {
        let dir = job.directoryHandle;
        for (const folder of segments) {
          dir = await dir.getDirectoryHandle(folder, { create: true });
        }

        const existingNames = new Set();
        try {
          for await (const entry of dir.values()) {
            existingNames.add(entry.name);
          }
        } catch {
          // ignore iteration issue
        }

        const safeName = resolveSafeFilename(fileName, existingNames, job.overwritePolicy);
        writer.finalName = safeName;
        const fileHandle = await dir.getFileHandle(safeName, { create: true });
        writer.writable = await fileHandle.createWritable();
      } catch {
        writer.writable = null;
      }
    } else {
      const safeName = resolveSafeFilename(fileName, job.usedNamesInSession, job.overwritePolicy);
      job.usedNamesInSession.add(safeName);
      writer.finalName = safeName;
    }

    job.fileWriters.set(fileIndex, writer);
    return writer;
  }

  async handleIncomingFileStart({ transferId, fileIndex }) {
    const job = this.incomingJobs.get(transferId);
    if (!job || job.cancelled) return;
    await this.openFileWriter(job, fileIndex);
  }

  async handleIncomingChunk({ transferId, fileIndex, offset, data }) {
    const job = this.incomingJobs.get(transferId);
    if (!job || job.cancelled || job.paused) return;

    const writer = await this.openFileWriter(job, fileIndex);
    if (!writer || writer.done) return;

    // Prevent duplicate chunk writes on resume
    if (offset < writer.receivedBytes) {
      return;
    }

    if (writer.writable) {
      await writer.writable.write({ type: 'write', position: offset, data });
    } else {
      writer.chunks.push(data);
    }

    const bytesAdded = data.byteLength;
    writer.receivedBytes += bytesAdded;
    job.receivedBytesTotal += bytesAdded;

    const now = performance.now();
    const elapsed = (now - job.lastTickTime) / 1000;
    if (elapsed >= 0.25) {
      const instantSpeed = (job.receivedBytesTotal - job.lastTickBytes) / elapsed;
      job.speedBps = job.speedBps ? job.speedBps * 0.65 + instantSpeed * 0.35 : instantSpeed;
      job.lastTickTime = now;
      job.lastTickBytes = job.receivedBytesTotal;

      const remainingBytes = Math.max(0, job.totalSize - job.receivedBytesTotal);
      const etaSeconds = job.speedBps > 0 ? remainingBytes / job.speedBps : 0;

      this.onTransferStateChange?.(transferId, {
        transferredBytes: job.receivedBytesTotal,
        progress: job.totalSize > 0 ? Math.min(100, (job.receivedBytesTotal / job.totalSize) * 100) : 100,
        speedBps: job.speedBps,
        etaSeconds,
        currentFileName: job.filesMeta[fileIndex]?.name || '',
      });
    }
  }

  async handleIncomingFileEnd({ transferId, fileIndex }) {
    const job = this.incomingJobs.get(transferId);
    if (!job || job.cancelled) return;
    const writer = job.fileWriters.get(fileIndex);
    if (!writer || writer.done) return;
    writer.done = true;

    if (writer.writable) {
      try {
        await writer.writable.close();
      } catch {
        // ignore close error
      }
      writer.writable = null;
    } else {
      // Trigger inert browser download (never auto-executed)
      const meta = job.filesMeta[fileIndex];
      const blob = new Blob(writer.chunks, { type: 'application/octet-stream' });
      writer.chunks = []; // Free memory immediately
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = writer.finalName || meta?.name || 'archivo';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  }

  finishIncomingTransfer(transferId) {
    const job = this.incomingJobs.get(transferId);
    if (!job || job.cancelled) return;
    this.onTransferStateChange?.(transferId, {
      status: 'completed',
      transferredBytes: job.totalSize,
      progress: 100,
      speedBps: 0,
      etaSeconds: 0,
    });
    this.incomingJobs.delete(transferId);
  }

  pauseIncomingTransfer(transferId) {
    const job = this.incomingJobs.get(transferId);
    if (job) {
      job.paused = true;
    }
  }

  resumeIncomingTransfer(transferId) {
    const job = this.incomingJobs.get(transferId);
    if (job) {
      job.paused = false;
      job.lastTickTime = performance.now();
      job.lastTickBytes = job.receivedBytesTotal;
    }
  }

  async cancelIncomingTransfer(transferId) {
    const job = this.incomingJobs.get(transferId);
    if (!job) return;
    job.cancelled = true;
    for (const writer of job.fileWriters.values()) {
      if (writer.writable) {
        try {
          await writer.writable.abort();
        } catch {
          // ignore
        }
      }
      writer.chunks = [];
    }
    this.incomingJobs.delete(transferId);
  }

  // Send files via WebRTC DataChannel or Socket.IO Relay with pause/resume/cancel
  async startOutgoingTransfer({
    transferId,
    targetDeviceId,
    files, // [{ file, relativePath }]
    preferP2P = true,
    resumeOffsets = {},
    onTransportResolved,
  }) {
    const totalSize = files.reduce((sum, item) => sum + item.file.size, 0);
    const job = {
      transferId,
      targetDeviceId,
      files,
      totalSize,
      paused: false,
      cancelled: false,
      sentBytesTotal: 0,
      mode: 'webrtc',
      dc: null,
      lastTickTime: performance.now(),
      lastTickBytes: 0,
      speedBps: 0,
    };

    // Account for already transferred bytes when resuming
    files.forEach((item, idx) => {
      const startOff = Math.min(Number(resumeOffsets[idx]) || 0, item.file.size);
      job.sentBytesTotal += startOff;
    });
    job.lastTickBytes = job.sentBytesTotal;

    this.outgoingJobs.set(transferId, job);

    const channelResult = await this.ensurePeerChannel(targetDeviceId, {
      preferP2P,
      isInitiator: true,
    });

    if (job.cancelled) return;

    job.mode = channelResult.mode;
    job.dc = channelResult.dc;
    onTransportResolved?.(job.mode);

    const waitForBufferDrain = (dc) =>
      new Promise((resolve) => {
        if (dc.bufferedAmount <= MAX_DC_BUFFERED || dc.readyState !== 'open') {
          resolve();
          return;
        }
        const onLow = () => {
          dc.removeEventListener('bufferedamountlow', onLow);
          resolve();
        };
        dc.addEventListener('bufferedamountlow', onLow);
        setTimeout(() => {
          dc.removeEventListener('bufferedamountlow', onLow);
          resolve();
        }, 120);
      });

    const waitWhilePaused = () =>
      new Promise((resolve) => {
        const check = () => {
          if (!job.paused || job.cancelled) {
            resolve();
          } else {
            setTimeout(check, 150);
          }
        };
        check();
      });

    const emitRelayChunk = (payload) =>
      new Promise((resolve) => {
        this.socket.emit('relay:chunk', payload, (ack) => {
          resolve(ack?.ok !== false);
        });
      });

    try {
      for (let i = 0; i < files.length; i++) {
        if (job.cancelled) break;
        const { file } = files[i];
        let offset = Math.min(Number(resumeOffsets[i]) || 0, file.size);

        if (offset >= file.size && file.size > 0) {
          continue;
        }

        if (job.mode === 'webrtc' && job.dc?.readyState === 'open') {
          job.dc.send(JSON.stringify({ type: 'file-start', transferId, fileIndex: i }));
        }

        // Empty file edge case
        if (file.size === 0) {
          if (job.mode === 'webrtc' && job.dc?.readyState === 'open') {
            job.dc.send(JSON.stringify({ type: 'file-end', transferId, fileIndex: i, sha256: '' }));
          } else {
            await emitRelayChunk({
              targetDeviceId,
              transferId,
              fileIndex: i,
              offset: 0,
              chunk: new ArrayBuffer(0),
              isLastChunk: true,
            });
            this.socket.emit('relay:file-complete', {
              targetDeviceId,
              transferId,
              fileIndex: i,
              sha256: '',
            });
          }
          continue;
        }

        while (offset < file.size) {
          if (job.cancelled) break;
          if (job.paused) {
            await waitWhilePaused();
            if (job.cancelled) break;
            job.lastTickTime = performance.now();
            job.lastTickBytes = job.sentBytesTotal;
          }

          const end = Math.min(offset + CHUNK_SIZE, file.size);
          const sliceBuffer = await file.slice(offset, end).arrayBuffer();
          const isLastChunk = end >= file.size;

          if (job.mode === 'webrtc' && job.dc?.readyState === 'open') {
            if (job.dc.bufferedAmount > MAX_DC_BUFFERED) {
              await waitForBufferDrain(job.dc);
            }
            const framed = encodeBinaryChunk(transferId, i, offset, sliceBuffer);
            job.dc.send(framed);
          } else {
            // Switch seamlessly to Socket.IO Relay if DataChannel closed mid-transfer
            if (job.mode === 'webrtc') {
              job.mode = 'relay';
              onTransportResolved?.('relay');
            }
            const ok = await emitRelayChunk({
              targetDeviceId,
              transferId,
              fileIndex: i,
              offset,
              chunk: sliceBuffer,
              isLastChunk,
            });
            if (!ok) {
              throw new Error('Se perdió la conexión con el equipo destinatario.');
            }
          }

          offset = end;
          job.sentBytesTotal += sliceBuffer.byteLength;

          const now = performance.now();
          const elapsed = (now - job.lastTickTime) / 1000;
          if (elapsed >= 0.2 || offset >= file.size) {
            const instantSpeed = elapsed > 0 ? (job.sentBytesTotal - job.lastTickBytes) / elapsed : 0;
            job.speedBps = job.speedBps ? job.speedBps * 0.65 + instantSpeed * 0.35 : instantSpeed;
            job.lastTickTime = now;
            job.lastTickBytes = job.sentBytesTotal;

            const remainingBytes = Math.max(0, totalSize - job.sentBytesTotal);
            const etaSeconds = job.speedBps > 0 ? remainingBytes / job.speedBps : 0;

            this.onTransferStateChange?.(transferId, {
              transferredBytes: job.sentBytesTotal,
              progress: totalSize > 0 ? Math.min(100, (job.sentBytesTotal / totalSize) * 100) : 100,
              speedBps: job.speedBps,
              etaSeconds,
              currentFileName: file.name,
            });
          }
        }

        if (job.cancelled) break;

        let sha256 = '';
        if (file.size <= 32 * 1024 * 1024) {
          sha256 = await computeBufferSha256(await file.arrayBuffer());
        }

        if (job.mode === 'webrtc' && job.dc?.readyState === 'open') {
          job.dc.send(JSON.stringify({ type: 'file-end', transferId, fileIndex: i, sha256 }));
        } else {
          this.socket.emit('relay:file-complete', {
            targetDeviceId,
            transferId,
            fileIndex: i,
            sha256,
          });
        }
      }

      if (!job.cancelled) {
        if (job.mode === 'webrtc' && job.dc?.readyState === 'open') {
          job.dc.send(JSON.stringify({ type: 'transfer-complete', transferId }));
        }
        this.onTransferStateChange?.(transferId, {
          status: 'completed',
          transferredBytes: totalSize,
          progress: 100,
          speedBps: 0,
          etaSeconds: 0,
        });
      }
    } catch (err) {
      this.onTransferStateChange?.(transferId, {
        status: 'interrupted',
        error: err?.message || 'Transferencia interrumpida por error de red.',
        speedBps: 0,
      });
    } finally {
      this.outgoingJobs.delete(transferId);
    }
  }

  pauseOutgoingTransfer(transferId) {
    const job = this.outgoingJobs.get(transferId);
    if (job) {
      job.paused = true;
      if (job.dc?.readyState === 'open') {
        job.dc.send(JSON.stringify({ type: 'transfer-pause', transferId }));
      }
    }
  }

  resumeOutgoingTransfer(transferId) {
    const job = this.outgoingJobs.get(transferId);
    if (job) {
      job.paused = false;
    }
  }

  cancelOutgoingTransfer(transferId) {
    const job = this.outgoingJobs.get(transferId);
    if (job) {
      job.cancelled = true;
      job.paused = false;
      try {
        if (job.dc?.readyState === 'open') {
          job.dc.send(JSON.stringify({ type: 'transfer-cancel', transferId }));
        }
      } catch {
        // ignore
      }
      this.outgoingJobs.delete(transferId);
    }
  }
}
