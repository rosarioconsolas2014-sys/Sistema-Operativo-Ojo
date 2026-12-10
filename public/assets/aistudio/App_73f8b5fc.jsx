import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DevicesView from './components/DevicesView.jsx';
import HistoryView from './components/HistoryView.jsx';
import HomeView from './components/HomeView.jsx';
import IncomingAlertModal from './components/IncomingAlertModal.jsx';
import ReceiveView from './components/ReceiveView.jsx';
import SendView from './components/SendView.jsx';
import SettingsView from './components/SettingsView.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import TransfersView from './components/TransfersView.jsx';
import { getSocketClient } from './services/socketClient.js';
import {
  loadBlockedDevices,
  loadFavorites,
  loadHistory,
  loadIdentity,
  loadSettings,
  loadTrustedDevices,
  saveBlockedDevices,
  saveFavorites,
  saveHistory,
  saveIdentity,
  saveSettings,
  saveTrustedDevices,
} from './services/storage.js';
import { TransferEngine } from './services/webrtcTransfer.js';
import {
  detectSystemInfo,
  generateDeviceId,
  generatePairingCode,
} from './utils/security.js';

const PAIRING_TTL_SECONDS = 300;

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [identity, setIdentity] = useState(() => loadIdentity());
  const [settings, setSettings] = useState(() => loadSettings());
  const [favorites, setFavorites] = useState(() => loadFavorites());
  const [trustedDevices, setTrustedDevices] = useState(() => loadTrustedDevices());
  const [blockedDevices, setBlockedDevices] = useState(() => loadBlockedDevices());
  const [history, setHistory] = useState(() => loadHistory());

  const [socketConnected, setSocketConnected] = useState(false);
  const [localIp, setLocalIp] = useState('Detectando...');
  const [peers, setPeers] = useState([]);
  const [connectedPeer, setConnectedPeer] = useState(null);
  const [connectionFeedback, setConnectionFeedback] = useState(null);

  const [pairingCode, setPairingCode] = useState(() => generatePairingCode());
  const [pairingSecondsLeft, setPairingSecondsLeft] = useState(PAIRING_TTL_SECONDS);

  const [queuedItems, setQueuedItems] = useState([]);
  const [selectedTargetId, setSelectedTargetId] = useState('');

  const [incomingConnections, setIncomingConnections] = useState([]);
  const [incomingTransferRequests, setIncomingTransferRequests] = useState([]);
  const [transfers, setTransfers] = useState([]);

  const [directoryHandle, setDirectoryHandle] = useState(null);
  const [directoryLabel, setDirectoryLabel] = useState(settings.downloadFolderLabel);

  const sysInfo = useMemo(() => detectSystemInfo(), []);

  // Refs for callbacks inside Socket.IO / TransferEngine listeners
  const identityRef = useRef(identity);
  const settingsRef = useRef(settings);
  const trustedRef = useRef(trustedDevices);
  const blockedRef = useRef(blockedDevices);
  const pairingCodeRef = useRef(pairingCode);
  const directoryHandleRef = useRef(directoryHandle);
  const transferFilesRef = useRef(new Map()); // transferId -> [{ file, relativePath }]
  const transfersStateRef = useRef(transfers);

  useEffect(() => {
    identityRef.current = identity;
  }, [identity]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    trustedRef.current = trustedDevices;
  }, [trustedDevices]);

  useEffect(() => {
    blockedRef.current = blockedDevices;
  }, [blockedDevices]);

  useEffect(() => {
    pairingCodeRef.current = pairingCode;
  }, [pairingCode]);

  useEffect(() => {
    directoryHandleRef.current = directoryHandle;
  }, [directoryHandle]);

  useEffect(() => {
    transfersStateRef.current = transfers;
  }, [transfers]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Rotate temporary 6-digit pairing code every 5 minutes
  useEffect(() => {
    const timer = setInterval(() => {
      setPairingSecondsLeft((prev) => {
        if (prev <= 1) {
          const nextCode = generatePairingCode();
          setPairingCode(nextCode);
          return PAIRING_TTL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const appendHistory = useCallback((entry) => {
    setHistory((prev) => {
      if (prev.some((h) => h.id === entry.id)) return prev;
      const next = [entry, ...prev].slice(0, 300);
      saveHistory(next);
      return next;
    });
  }, []);

  const updateTransferRecord = useCallback(
    (transferId, patch) => {
      setTransfers((prev) =>
        prev.map((tr) => {
          if (tr.transferId !== transferId) return tr;
          const updated = { ...tr, ...patch };
          if (
            patch.status &&
            ['completed', 'cancelled', 'rejected'].includes(patch.status) &&
            tr.status !== patch.status
          ) {
            appendHistory({
              id: transferId,
              timestamp: new Date().toISOString(),
              direction: tr.direction,
              sourceName:
                tr.direction === 'sent' ? identityRef.current.deviceName : tr.peerName,
              sourceId:
                tr.direction === 'sent' ? identityRef.current.deviceId : tr.peerId,
              targetName:
                tr.direction === 'sent' ? tr.peerName : identityRef.current.deviceName,
              targetId:
                tr.direction === 'sent' ? tr.peerId : identityRef.current.deviceId,
              filesSummary: tr.filesSummary,
              totalSize: tr.totalSize,
              transportMode: updated.transportMode || tr.transportMode || 'webrtc',
              status: patch.status,
            });
            if (patch.status === 'completed' || patch.status === 'cancelled') {
              transferFilesRef.current.delete(transferId);
            }
          }
          return updated;
        })
      );
    },
    [appendHistory]
  );

  // Fetch ICE configuration & detected IP from server
  const getIceServers = useCallback(async () => {
    const servers = [];
    const customStun = settingsRef.current.customStunUrl?.trim();
    if (customStun) {
      servers.push({ urls: customStun });
    }
    try {
      const res = await fetch('/api/network-info');
      if (res.ok) {
        const data = await res.json();
        if (data.clientIp) setLocalIp(data.clientIp);
        if (Array.isArray(data.iceServers)) {
          for (const srv of data.iceServers) {
            if (!servers.some((s) => s.urls === srv.urls)) {
              servers.push(srv);
            }
          }
        }
      }
    } catch {
      if (servers.length === 0) {
        servers.push({ urls: 'stun:stun.l.google.com:19302' });
      }
    }
    return servers;
  }, []);

  const socket = useMemo(() => getSocketClient(), []);

  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = new TransferEngine({
      socket,
      getIceServers,
      onIncomingChunkControl: (msg) => {
        if (msg.type === 'transfer-pause') {
          engineRef.current.pauseIncomingTransfer(msg.transferId);
          updateTransferRecord(msg.transferId, { status: 'paused', speedBps: 0 });
        } else if (msg.type === 'transfer-cancel') {
          engineRef.current.cancelIncomingTransfer(msg.transferId);
          updateTransferRecord(msg.transferId, { status: 'cancelled', speedBps: 0 });
        }
      },
      onTransferStateChange: (transferId, patch) => {
        updateTransferRecord(transferId, patch);
      },
    });
  }

  const registerDeviceOnSocket = useCallback(() => {
    const idObj = identityRef.current;
    const cfg = settingsRef.current;
    socket.emit(
      'device:register',
      {
        deviceId: idObj.deviceId,
        deviceName: idObj.deviceName,
        userName: idObj.userName,
        os: idObj.os,
        status: idObj.status,
        requirePairingCode: cfg.requirePairingCode,
        pairingCode: pairingCodeRef.current,
        lanDiscovery: cfg.lanDiscovery,
        trustedIds: trustedRef.current.map((d) => d.deviceId),
        blockedIds: blockedRef.current.map((d) => d.deviceId),
      },
      (res) => {
        if (res?.ok && res.device?.ip) {
          setLocalIp(res.device.ip);
        }
      }
    );
  }, [socket]);

  // Sync security / identity updates to server without dropping socket
  useEffect(() => {
    if (!socketConnected) return;
    socket.emit('device:update-security', {
      deviceName: identity.deviceName,
      userName: identity.userName,
      status: identity.status,
      requirePairingCode: settings.requirePairingCode,
      pairingCode,
      lanDiscovery: settings.lanDiscovery,
      trustedIds: trustedDevices.map((d) => d.deviceId),
      blockedIds: blockedDevices.map((d) => d.deviceId),
    });
  }, [
    socket,
    socketConnected,
    identity,
    settings.requirePairingCode,
    settings.lanDiscovery,
    pairingCode,
    trustedDevices,
    blockedDevices,
  ]);

  // Socket.IO Lifecycle & Event Listeners
  useEffect(() => {
    getIceServers();

    const onConnect = () => {
      setSocketConnected(true);
      registerDeviceOnSocket();
    };

    const onDisconnect = () => {
      setSocketConnected(false);
    };

    const onDirectory = ({ peers: list, yourIp }) => {
      if (yourIp) setLocalIp(yourIp);
      setPeers(Array.isArray(list) ? list : []);
    };

    const onConnectionIncoming = (payload) => {
      const { from, requestId, isTrusted } = payload;
      if (settingsRef.current.autoAcceptTrusted && isTrusted) {
        socket.emit('connection:response', {
          requestId,
          targetDeviceId: from.deviceId,
          accepted: true,
        });
        setConnectedPeer({ ...from, isLan: payload.isLanPeer });
        setSelectedTargetId(from.deviceId);
        return;
      }
      setIncomingConnections((prev) => {
        if (prev.some((c) => c.requestId === requestId)) return prev;
        return [payload, ...prev];
      });
    };

    const onConnectionAccepted = ({ peer, isLanPeer }) => {
      const fullPeer = { ...peer, isLan: isLanPeer };
      setConnectedPeer(fullPeer);
      setSelectedTargetId(peer.deviceId);
      setConnectionFeedback({
        type: 'info',
        message: `Conectado con ${peer.deviceName}. Ya puedes enviar archivos de forma segura.`,
      });
    };

    const onConnectionRejected = ({ reason }) => {
      setConnectionFeedback({
        type: 'error',
        message: reason || 'La solicitud de conexión fue rechazada.',
      });
    };

    const onPeerDisconnected = ({ peerId }) => {
      setConnectedPeer((prev) => (prev?.deviceId === peerId ? null : prev));
      engineRef.current.closePeer(peerId);
    };

    const onWebRtcOffer = async (payload) => {
      await engineRef.current.handleSignalOffer(payload);
    };

    const onWebRtcAnswer = async (payload) => {
      await engineRef.current.handleSignalAnswer(payload);
    };

    const onWebRtcIce = async (payload) => {
      await engineRef.current.handleSignalIce(payload);
    };

    const onTransferIncoming = (payload) => {
      setIncomingTransferRequests((prev) => {
        if (prev.some((r) => r.transferId === payload.transferId)) return prev;
        return [payload, ...prev];
      });
    };

    const onTransferDecision = async (payload) => {
      const { transferId, accepted, reason, fromDeviceId, resumeOffsets } = payload;
      if (!accepted) {
        updateTransferRecord(transferId, {
          status: 'rejected',
          error: reason || 'El destinatario rechazó la transferencia.',
        });
        return;
      }

      const files = transferFilesRef.current.get(transferId);
      if (!files) return;

      updateTransferRecord(transferId, {
        status: 'connecting',
        error: '',
      });

      await engineRef.current.startOutgoingTransfer({
        transferId,
        targetDeviceId: fromDeviceId,
        files,
        preferP2P: settingsRef.current.preferP2P,
        resumeOffsets: resumeOffsets || {},
        onTransportResolved: (mode) => {
          updateTransferRecord(transferId, {
            status: 'transferring',
            transportMode: mode,
          });
        },
      });
    };

    const onTransferPause = ({ transferId }) => {
      engineRef.current.pauseIncomingTransfer(transferId);
      engineRef.current.pauseOutgoingTransfer(transferId);
      updateTransferRecord(transferId, { status: 'paused', speedBps: 0 });
    };

    const onTransferCancel = ({ transferId }) => {
      engineRef.current.cancelIncomingTransfer(transferId);
      engineRef.current.cancelOutgoingTransfer(transferId);
      updateTransferRecord(transferId, { status: 'cancelled', speedBps: 0 });
    };

    const onTransferResumeRequest = async ({ transferId, fromDeviceId, fileOffsets }) => {
      const files = transferFilesRef.current.get(transferId);
      if (!files) return;
      updateTransferRecord(transferId, { status: 'transferring', error: '' });
      await engineRef.current.startOutgoingTransfer({
        transferId,
        targetDeviceId: fromDeviceId,
        files,
        preferP2P: settingsRef.current.preferP2P,
        resumeOffsets: fileOffsets || {},
        onTransportResolved: (mode) => {
          updateTransferRecord(transferId, {
            status: 'transferring',
            transportMode: mode,
          });
        },
      });
    };

    const onRelayChunk = async (payload) => {
      await engineRef.current.handleIncomingChunk({
        transferId: payload.transferId,
        fileIndex: payload.fileIndex,
        offset: payload.offset,
        data: payload.chunk,
      });
      updateTransferRecord(payload.transferId, {
        transportMode: 'relay',
        status: 'transferring',
      });
    };

    const onRelayFileComplete = async ({ transferId, fileIndex }) => {
      await engineRef.current.handleIncomingFileEnd({ transferId, fileIndex });
      const job = engineRef.current.incomingJobs.get(transferId);
      if (job) {
        const allDone =
          job.filesMeta.length > 0 &&
          job.filesMeta.every((_, idx) => job.fileWriters.get(idx)?.done);
        if (allDone) {
          engineRef.current.finishIncomingTransfer(transferId);
        }
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('devices:directory', onDirectory);
    socket.on('connection:incoming', onConnectionIncoming);
    socket.on('connection:accepted', onConnectionAccepted);
    socket.on('connection:rejected', onConnectionRejected);
    socket.on('connection:peer-disconnected', onPeerDisconnected);
    socket.on('webrtc:offer', onWebRtcOffer);
    socket.on('webrtc:answer', onWebRtcAnswer);
    socket.on('webrtc:ice-candidate', onWebRtcIce);
    socket.on('transfer:incoming', onTransferIncoming);
    socket.on('transfer:decision', onTransferDecision);
    socket.on('transfer:pause', onTransferPause);
    socket.on('transfer:cancel', onTransferCancel);
    socket.on('transfer:resume-request', onTransferResumeRequest);
    socket.on('relay:chunk', onRelayChunk);
    socket.on('relay:file-complete', onRelayFileComplete);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('devices:directory', onDirectory);
      socket.off('connection:incoming', onConnectionIncoming);
      socket.off('connection:accepted', onConnectionAccepted);
      socket.off('connection:rejected', onConnectionRejected);
      socket.off('connection:peer-disconnected', onPeerDisconnected);
      socket.off('webrtc:offer', onWebRtcOffer);
      socket.off('webrtc:answer', onWebRtcAnswer);
      socket.off('webrtc:ice-candidate', onWebRtcIce);
      socket.off('transfer:incoming', onTransferIncoming);
      socket.off('transfer:decision', onTransferDecision);
      socket.off('transfer:pause', onTransferPause);
      socket.off('transfer:cancel', onTransferCancel);
      socket.off('transfer:resume-request', onTransferResumeRequest);
      socket.off('relay:chunk', onRelayChunk);
      socket.off('relay:file-complete', onRelayFileComplete);
    };
  }, [socket, getIceServers, registerDeviceOnSocket, updateTransferRecord]);

  // Actions
  const handleConnectPeer = ({ targetQuery, pairingCode: code, connectionMode }) =>
    new Promise((resolve) => {
      setConnectionFeedback(null);
      socket.emit(
        'connection:request',
        { targetQuery, pairingCode: code, connectionMode },
        (res) => {
          if (res?.ok) {
            setConnectionFeedback({
              type: 'info',
              message: `Solicitud enviada a ${res.target.deviceName}. Esperando autorización...`,
            });
          } else {
            setConnectionFeedback({
              type: 'error',
              message: res?.error || 'No se pudo conectar con el equipo indicado.',
            });
          }
          resolve(res);
        }
      );
    });

  const handleDisconnectPeer = () => {
    if (!connectedPeer) return;
    socket.emit('connection:disconnect-peer', { targetDeviceId: connectedPeer.deviceId });
    engineRef.current.closePeer(connectedPeer.deviceId);
    setConnectedPeer(null);
    setConnectionFeedback(null);
  };

  const handleAcceptConnection = (req, alsoTrust) => {
    socket.emit('connection:response', {
      requestId: req.requestId,
      targetDeviceId: req.from.deviceId,
      accepted: true,
    });
    setConnectedPeer({ ...req.from, isLan: req.isLanPeer });
    setSelectedTargetId(req.from.deviceId);
    setIncomingConnections((prev) => prev.filter((c) => c.requestId !== req.requestId));

    if (alsoTrust) {
      handleToggleTrusted(req.from, true);
    }
  };

  const handleRejectConnection = (req) => {
    socket.emit('connection:response', {
      requestId: req.requestId,
      targetDeviceId: req.from.deviceId,
      accepted: false,
      reason: 'El usuario rechazó la conexión.',
    });
    setIncomingConnections((prev) => prev.filter((c) => c.requestId !== req.requestId));
  };

  const handleBlockConnection = (req) => {
    handleRejectConnection(req);
    handleToggleBlocked(req.from, true);
  };

  const handleToggleFavorite = (device) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.deviceId === device.deviceId);
      const next = exists
        ? prev.filter((f) => f.deviceId !== device.deviceId)
        : [
            {
              deviceId: device.deviceId,
              deviceName: device.deviceName,
              userName: device.userName,
              os: device.os,
              ip: device.ip,
              lastConnected: new Date().toISOString(),
            },
            ...prev,
          ];
      saveFavorites(next);
      return next;
    });
  };

  const handleToggleTrusted = (device, forceAdd = null) => {
    setTrustedDevices((prev) => {
      const exists = prev.some((t) => t.deviceId === device.deviceId);
      const shouldAdd = forceAdd === null ? !exists : forceAdd;
      if (shouldAdd && exists) return prev;
      const next = shouldAdd
        ? [
            {
              deviceId: device.deviceId,
              deviceName: device.deviceName,
              userName: device.userName,
              os: device.os,
              ip: device.ip,
              lastConnected: new Date().toISOString(),
            },
            ...prev,
          ]
        : prev.filter((t) => t.deviceId !== device.deviceId);
      saveTrustedDevices(next);
      return next;
    });
  };

  const handleToggleBlocked = (device, forceBlock = null) => {
    setBlockedDevices((prev) => {
      const exists = prev.some((b) => b.deviceId === device.deviceId);
      const shouldBlock = forceBlock === null ? !exists : forceBlock;
      if (shouldBlock && exists) return prev;
      const next = shouldBlock
        ? [
            {
              deviceId: device.deviceId,
              deviceName: device.deviceName,
              userName: device.userName,
              os: device.os,
              ip: device.ip,
            },
            ...prev,
          ]
        : prev.filter((b) => b.deviceId !== device.deviceId);
      saveBlockedDevices(next);
      return next;
    });
  };

  const handlePickDirectory = async () => {
    if (!sysInfo.supportsDirectoryPicker) return;
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      setDirectoryHandle(handle);
      setDirectoryLabel(handle.name);
      const nextSettings = { ...settings, downloadFolderLabel: handle.name };
      setSettings(nextSettings);
      saveSettings(nextSettings);
    } catch {
      // User cancelled picker
    }
  };

  const handleStartSend = async ({ targetDeviceId, items, transportPreference }) => {
    const targetPeer =
      peers.find((p) => p.deviceId === targetDeviceId) ||
      (connectedPeer?.deviceId === targetDeviceId ? connectedPeer : null);

    if (!targetPeer) {
      throw new Error('El equipo destinatario ya no está conectado.');
    }

    const transferId = crypto.randomUUID();
    const totalSize = items.reduce((sum, i) => sum + i.file.size, 0);
    const filesMeta = items.map((item, idx) => ({
      index: idx,
      fileId: `${item.relativePath}-${item.file.size}-${item.file.lastModified}`,
      name: item.file.name,
      relativePath: item.relativePath,
      size: item.file.size,
      type: item.file.type || 'application/octet-stream',
      lastModified: item.file.lastModified,
    }));

    const filesSummary =
      items.length === 1
        ? items[0].relativePath
        : `${items[0].file.name} y ${items.length - 1} más`;

    transferFilesRef.current.set(transferId, items);

    setTransfers((prev) => [
      {
        transferId,
        direction: 'sent',
        peerId: targetPeer.deviceId,
        peerName: targetPeer.deviceName,
        fileCount: items.length,
        filesSummary,
        totalSize,
        transferredBytes: 0,
        progress: 0,
        speedBps: 0,
        etaSeconds: 0,
        currentFileName: items[0]?.file.name || '',
        transportMode: transportPreference === 'relay' ? 'relay' : 'webrtc',
        status: 'waiting_accept',
        startedAt: new Date().toISOString(),
        resumable: true,
      },
      ...prev,
    ]);

    socket.emit('transfer:offer', {
      targetDeviceId,
      transferId,
      filesMeta,
      totalSize,
      transportPreference,
    });

    setQueuedItems([]);
    setActiveTab('transfers');
  };

  const handleAcceptTransfer = (req, alsoTrust) => {
    if (alsoTrust) {
      handleToggleTrusted(req.from, true);
    }

    engineRef.current.prepareIncomingTransfer({
      transferId: req.transferId,
      filesMeta: req.filesMeta,
      directoryHandle: directoryHandleRef.current,
      overwritePolicy: settingsRef.current.overwritePolicy,
    });

    const resumeOffsets = engineRef.current.getResumeOffsets(req.transferId);

    const filesSummary =
      req.filesMeta.length === 1
        ? req.filesMeta[0].relativePath || req.filesMeta[0].name
        : `${req.filesMeta[0]?.name || 'Archivo'} y ${req.filesMeta.length - 1} más`;

    setTransfers((prev) => {
      if (prev.some((t) => t.transferId === req.transferId)) return prev;
      return [
        {
          transferId: req.transferId,
          direction: 'received',
          peerId: req.from.deviceId,
          peerName: req.from.deviceName,
          fileCount: req.filesMeta.length,
          filesSummary,
          totalSize: req.totalSize,
          transferredBytes: 0,
          progress: 0,
          speedBps: 0,
          etaSeconds: 0,
          currentFileName: req.filesMeta[0]?.name || '',
          transportMode: req.transportPreference === 'relay' ? 'relay' : 'webrtc',
          status: 'transferring',
          startedAt: new Date().toISOString(),
          resumable: false,
        },
        ...prev,
      ];
    });

    socket.emit('transfer:decision', {
      targetDeviceId: req.from.deviceId,
      transferId: req.transferId,
      accepted: true,
      resumeOffsets,
    });

    setIncomingTransferRequests((prev) =>
      prev.filter((r) => r.transferId !== req.transferId)
    );
  };

  const handleRejectTransfer = (req) => {
    socket.emit('transfer:decision', {
      targetDeviceId: req.from.deviceId,
      transferId: req.transferId,
      accepted: false,
      reason: 'Transferencia rechazada por el destinatario.',
    });
    setIncomingTransferRequests((prev) =>
      prev.filter((r) => r.transferId !== req.transferId)
    );
    appendHistory({
      id: req.transferId,
      timestamp: new Date().toISOString(),
      direction: 'received',
      sourceName: req.from.deviceName,
      sourceId: req.from.deviceId,
      targetName: identity.deviceName,
      targetId: identity.deviceId,
      filesSummary: `${req.filesMeta.length} archivos`,
      totalSize: req.totalSize,
      transportMode: req.transportPreference || 'webrtc',
      status: 'rejected',
    });
  };

  const handleBlockSenderFromRequest = (req) => {
    handleRejectTransfer(req);
    handleToggleBlocked(req.from, true);
  };

  const handlePauseTransfer = (tr) => {
    engineRef.current.pauseOutgoingTransfer(tr.transferId);
    socket.emit('transfer:pause', {
      targetDeviceId: tr.peerId,
      transferId: tr.transferId,
    });
    updateTransferRecord(tr.transferId, { status: 'paused', speedBps: 0 });
  };

  const handleResumeTransfer = async (tr) => {
    const files = transferFilesRef.current.get(tr.transferId);
    if (!files) return;

    const existingJob = engineRef.current.outgoingJobs.get(tr.transferId);
    if (existingJob) {
      engineRef.current.resumeOutgoingTransfer(tr.transferId);
      updateTransferRecord(tr.transferId, { status: 'transferring' });
      return;
    }

    // Re-start interrupted transfer from approximate offset
    updateTransferRecord(tr.transferId, { status: 'connecting', error: '' });
    await engineRef.current.startOutgoingTransfer({
      transferId: tr.transferId,
      targetDeviceId: tr.peerId,
      files,
      preferP2P: settings.preferP2P,
      resumeOffsets: {},
      onTransportResolved: (mode) => {
        updateTransferRecord(tr.transferId, {
          status: 'transferring',
          transportMode: mode,
        });
      },
    });
  };

  const handleCancelTransfer = async (tr) => {
    engineRef.current.cancelOutgoingTransfer(tr.transferId);
    await engineRef.current.cancelIncomingTransfer(tr.transferId);
    socket.emit('transfer:cancel', {
      targetDeviceId: tr.peerId,
      transferId: tr.transferId,
    });
    updateTransferRecord(tr.transferId, { status: 'cancelled', speedBps: 0 });
  };

  const handleSaveIdentity = (nextIdentity) => {
    setIdentity(nextIdentity);
    saveIdentity(nextIdentity);
  };

  const handleRegenerateDeviceId = () => {
    const next = { ...identity, deviceId: generateDeviceId() };
    handleSaveIdentity(next);
    setTimeout(() => registerDeviceOnSocket(), 50);
  };

  const handleUpdateSettings = (patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const activeTransfersCount = transfers.filter((t) =>
    ['waiting_accept', 'connecting', 'transferring', 'paused'].includes(t.status)
  ).length;

  const activeIncomingTransfers = transfers.filter(
    (t) =>
      t.direction === 'received' &&
      ['transferring', 'paused', 'connecting'].includes(t.status)
  );

  return (
    <div className="flex min-h-screen bg-[#F3F5F8] text-slate-900 dark:bg-[#0D1117] dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        identity={identity}
        socketConnected={socketConnected}
        pendingIncomingCount={incomingTransferRequests.length}
        activeTransferCount={activeTransfersCount}
        connectedPeer={connectedPeer}
        theme={settings.theme}
        onToggleTheme={() =>
          handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeTab={activeTab}
          identity={identity}
          socketConnected={socketConnected}
          connectedPeer={connectedPeer}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickSend={() => setActiveTab('send')}
        />

        <main className="mx-auto w-full max-w-[1320px] flex-1 p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'home' && (
                <HomeView
                  identity={identity}
                  localIp={localIp}
                  pairingCode={pairingCode}
                  pairingSecondsLeft={pairingSecondsLeft}
                  onRegeneratePairingCode={() => {
                    setPairingCode(generatePairingCode());
                    setPairingSecondsLeft(PAIRING_TTL_SECONDS);
                  }}
                  onChangeStatus={(status) => handleSaveIdentity({ ...identity, status })}
                  settings={settings}
                  onConnectPeer={handleConnectPeer}
                  onDisconnectPeer={handleDisconnectPeer}
                  connectedPeer={connectedPeer}
                  connectionFeedback={connectionFeedback}
                  peers={peers}
                  favorites={favorites}
                  onGoToSend={() => setActiveTab('send')}
                  onGoToDevices={() => setActiveTab('devices')}
                />
              )}

              {activeTab === 'devices' && (
                <DevicesView
                  peers={peers}
                  favorites={favorites}
                  trustedDevices={trustedDevices}
                  blockedDevices={blockedDevices}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleTrusted={handleToggleTrusted}
                  onToggleBlocked={handleToggleBlocked}
                  onConnectPeer={async (opts) => {
                    await handleConnectPeer(opts);
                    setActiveTab('home');
                  }}
                  onSendToPeer={(peer) => {
                    setSelectedTargetId(peer.deviceId);
                    setActiveTab('send');
                  }}
                  connectedPeer={connectedPeer}
                />
              )}

              {activeTab === 'send' && (
                <SendView
                  peers={peers}
                  selectedTargetId={selectedTargetId}
                  onSelectTargetId={setSelectedTargetId}
                  connectedPeer={connectedPeer}
                  queuedItems={queuedItems}
                  onAddItems={(items) => setQueuedItems((prev) => [...prev, ...items])}
                  onRemoveItem={(idx) =>
                    setQueuedItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  onClearQueue={() => setQueuedItems([])}
                  onStartSend={handleStartSend}
                  settings={settings}
                />
              )}

              {activeTab === 'receive' && (
                <ReceiveView
                  directoryHandle={directoryHandle}
                  directoryLabel={directoryLabel}
                  supportsDirectoryPicker={sysInfo.supportsDirectoryPicker}
                  onPickDirectory={handlePickDirectory}
                  incomingRequests={incomingTransferRequests}
                  activeIncomingTransfers={activeIncomingTransfers}
                  onAcceptTransfer={handleAcceptTransfer}
                  onRejectTransfer={handleRejectTransfer}
                  onBlockSender={handleBlockSenderFromRequest}
                  onCancelTransfer={handleCancelTransfer}
                />
              )}

              {activeTab === 'transfers' && (
                <TransfersView
                  transfers={transfers}
                  onPauseTransfer={handlePauseTransfer}
                  onResumeTransfer={handleResumeTransfer}
                  onCancelTransfer={handleCancelTransfer}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  history={history}
                  onClearHistory={() => {
                    setHistory([]);
                    saveHistory([]);
                  }}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  identity={identity}
                  onSaveIdentity={handleSaveIdentity}
                  onRegenerateDeviceId={handleRegenerateDeviceId}
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  directoryHandle={directoryHandle}
                  directoryLabel={directoryLabel}
                  supportsDirectoryPicker={sysInfo.supportsDirectoryPicker}
                  onPickDirectory={handlePickDirectory}
                  trustedDevices={trustedDevices}
                  blockedDevices={blockedDevices}
                  onRemoveTrusted={(id) =>
                    handleToggleTrusted({ deviceId: id }, false)
                  }
                  onRemoveBlocked={(id) =>
                    handleToggleBlocked({ deviceId: id }, false)
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <IncomingAlertModal
        incomingConnection={incomingConnections[0] || null}
        incomingTransferAlert={
          activeTab !== 'receive' ? incomingTransferRequests[0] || null : null
        }
        onAcceptConnection={handleAcceptConnection}
        onRejectConnection={handleRejectConnection}
        onBlockConnection={handleBlockConnection}
        onGoToReceive={() => setActiveTab('receive')}
        onAcceptTransferQuick={(req) => {
          handleAcceptTransfer(req, false);
          setActiveTab('transfers');
        }}
        onRejectTransferQuick={handleRejectTransfer}
      />
    </div>
  );
}
