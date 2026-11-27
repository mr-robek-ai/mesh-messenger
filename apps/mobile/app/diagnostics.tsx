import {
  getNativeMeshModule,
  isNativeMeshAvailable,
  normalizeNativeMeshError,
  type NativeMeshEvent,
  type NativeMeshPermissionStatus,
  type NativeMeshPlatformStatus,
  type NativeMlsSpikeStatus,
} from '@mesh/mesh-native';
import { SimulatedNetwork, type TransportEvent } from '@mesh/networking';
import { ManualClock } from '@mesh/testing';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { requestNativeMeshPermissions } from '../src/services/native-mesh-permissions';

const SERVICE_ID = 'dev.meshmessenger.mobile';
const MAX_LOG_ENTRIES = 100;
const MAX_VISIBLE_PEERS = 64;
const MAX_PENDING_CONNECTIONS = 16;
const MAX_CONNECTED_PEERS = 32;

interface PendingConnection {
  readonly endpointId: string;
  readonly displayName: string;
  readonly authenticationDigits: string;
}

function describeSimulationEvent(event: TransportEvent): string {
  switch (event.type) {
    case 'peer-found':
      return `Found ${event.displayName} (${event.peerId})`;
    case 'connection-state':
      return `${event.peerId}: ${event.state}`;
    case 'bytes-received':
      return `${event.peerId}: “${new TextDecoder().decode(event.data)}”`;
    case 'peer-lost':
      return `Lost ${event.peerId}`;
    case 'error':
      return `${event.code}: ${event.message}`;
  }
}

function describeNativeEvent(event: NativeMeshEvent): string {
  switch (event.type) {
    case 'peerFound':
      return `Found ${event.displayName} (${event.endpointId})`;
    case 'peerLost':
      return `Lost ${event.endpointId}`;
    case 'connectionInitiated':
      return `Verify ${event.displayName}: ${event.authenticationDigits}`;
    case 'connectionState':
      return `${event.endpointId}: ${event.state}${event.statusCode === undefined ? '' : ` (${event.statusCode})`}`;
    case 'textReceived':
      return `${event.endpointId}: “${event.text}”`;
  }
}

function permissionSummary(status: NativeMeshPermissionStatus | undefined): string {
  if (status === undefined) return 'not checked';
  if (status.granted) return 'granted';
  return `${status.missing.length} missing`;
}

export default function DiagnosticsScreen() {
  const nativeModuleAvailable = isNativeMeshAvailable();
  const [simulationEvents, setSimulationEvents] = useState<string[]>([]);
  const [nativeEvents, setNativeEvents] = useState<string[]>([]);
  const [platformStatus, setPlatformStatus] = useState<NativeMeshPlatformStatus>();
  const [permissionStatus, setPermissionStatus] = useState<NativeMeshPermissionStatus>();
  const [mlsSpikeStatus, setMlsSpikeStatus] = useState<NativeMlsSpikeStatus>();
  const [displayName, setDisplayName] = useState('Mesh test device');
  const [message, setMessage] = useState('offline hello');
  const [peers, setPeers] = useState<Record<string, string>>({});
  const [pendingConnections, setPendingConnections] = useState<Record<string, PendingConnection>>(
    {},
  );
  const [connectedPeers, setConnectedPeers] = useState<readonly string[]>([]);
  const [nativeRunning, setNativeRunning] = useState(false);
  const [nativeBusy, setNativeBusy] = useState(false);

  const appendNativeLog = useCallback((entry: string) => {
    setNativeEvents((current) => [...current, entry].slice(-MAX_LOG_ENTRIES));
  }, []);

  useEffect(() => {
    if (!nativeModuleAvailable) return;

    const module = getNativeMeshModule();
    const status = module.platformStatus();
    setPlatformStatus(status);
    if (status !== 'experimental-nearby-connections') return;

    setPermissionStatus(module.getPermissionStatus());
    const subscription = module.addListener('onMeshEvent', (event) => {
      appendNativeLog(describeNativeEvent(event));
      switch (event.type) {
        case 'peerFound':
          setPeers((current) => {
            if (
              !(event.endpointId in current) &&
              Object.keys(current).length >= MAX_VISIBLE_PEERS
            ) {
              return current;
            }
            return { ...current, [event.endpointId]: event.displayName };
          });
          break;
        case 'peerLost':
          setPeers((current) => {
            const next = { ...current };
            delete next[event.endpointId];
            return next;
          });
          break;
        case 'connectionInitiated':
          setPendingConnections((current) => {
            if (
              !(event.endpointId in current) &&
              Object.keys(current).length >= MAX_PENDING_CONNECTIONS
            ) {
              return current;
            }
            return { ...current, [event.endpointId]: event };
          });
          break;
        case 'connectionState':
          setConnectedPeers((current) => {
            if (event.state === 'connected') {
              if (current.includes(event.endpointId) || current.length >= MAX_CONNECTED_PEERS) {
                return current;
              }
              return [...current, event.endpointId];
            }
            return current.filter((endpointId) => endpointId !== event.endpointId);
          });
          setPendingConnections((current) => {
            const next = { ...current };
            delete next[event.endpointId];
            return next;
          });
          break;
        case 'textReceived':
          break;
      }
    });
    return () => {
      subscription.remove();
      void module.stopAll().catch(() => undefined);
    };
  }, [appendNativeLog, nativeModuleAvailable]);

  const runSimulation = () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, { latencyMs: 20 });
    const local = network.createTransport('this-device');
    const nearby = network.createTransport('nearby-demo');
    const next: string[] = [];
    local.subscribe((event) => next.push(describeSimulationEvent(event)));
    nearby.subscribe((event) => next.push(`Remote: ${describeSimulationEvent(event)}`));
    network.setLink('this-device', 'nearby-demo', true);
    void nearby.startAdvertising('Simulated nearby device');
    void local.startDiscovery();
    void local.connect('nearby-demo');
    clock.runAll();
    void local.sendBytes('nearby-demo', new TextEncoder().encode('offline hello'));
    void nearby.sendBytes('this-device', new TextEncoder().encode('hello back'));
    clock.runAll();
    setSimulationEvents(next);
  };

  const runNativeAction = async (label: string, action: () => Promise<void>) => {
    if (nativeBusy) return;
    setNativeBusy(true);
    try {
      await action();
      appendNativeLog(`${label}: OK`);
    } catch (reason) {
      const failure = normalizeNativeMeshError(reason);
      appendNativeLog(`${label}: ${failure.code} — ${failure.message}`);
    } finally {
      setNativeBusy(false);
    }
  };

  const requestPermissions = () =>
    runNativeAction('Permissions', async () => {
      const module = getNativeMeshModule();
      const next = await requestNativeMeshPermissions(module);
      setPermissionStatus(next);
      if (!next.granted) {
        throw { code: 'E_PERMISSION', message: 'Required permissions remain denied' };
      }
    });

  const runMlsSpike = () =>
    runNativeAction('MLS feasibility self-test', async () => {
      const next = await getNativeMeshModule().getMlsSpikeStatus();
      setMlsSpikeStatus(next);
      if (next.selfTest !== 'passed') {
        throw {
          code: next.libraryAvailable ? 'E_MLS_SPIKE' : 'E_MLS_NOT_PACKAGED',
          message: `Experimental MLS self-test status: ${next.selfTest}`,
        };
      }
    });

  const startNative = () =>
    runNativeAction('Start radios', async () => {
      const module = getNativeMeshModule();
      const nextPermissions = await requestNativeMeshPermissions(module);
      setPermissionStatus(nextPermissions);
      if (!nextPermissions.granted) {
        throw { code: 'E_PERMISSION', message: 'Grant all listed permissions first' };
      }
      await module.startAdvertising(displayName, SERVICE_ID);
      try {
        await module.startDiscovery(SERVICE_ID);
      } catch (reason) {
        await module.stopAdvertising();
        throw reason;
      }
      setNativeRunning(true);
    });

  const stopNative = () =>
    runNativeAction('Stop radios', async () => {
      const module = getNativeMeshModule();
      await module.stopAll();
      setNativeRunning(false);
      setPeers({});
      setPendingConnections({});
      setConnectedPeers([]);
    });

  const connect = (endpointId: string) =>
    runNativeAction('Request connection', () =>
      getNativeMeshModule().requestConnection(endpointId, displayName),
    );

  const respondToConnection = (endpointId: string, accept: boolean) => {
    void runNativeAction(accept ? 'Accept connection' : 'Reject connection', async () => {
      const module = getNativeMeshModule();
      if (accept) await module.acceptConnection(endpointId);
      else await module.rejectConnection(endpointId);
      setPendingConnections((current) => {
        const next = { ...current };
        delete next[endpointId];
        return next;
      });
    });
  };

  const sendMessage = (endpointId: string) =>
    runNativeAction('Send test text', () => getNativeMeshModule().sendText(endpointId, message));

  const nativeSupported = platformStatus === 'experimental-nearby-connections';

  return (
    <SafeAreaView style={styles.page} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.nativeBanner}>
          <Text style={styles.nativeBannerTitle}>PHYSICAL ANDROID TRANSPORT</Text>
          <Text style={styles.nativeBannerBody}>
            Synthetic diagnostics only. Messages are not end-to-end encrypted.
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={styles.statusLabel}>Native module</Text>
          <Text style={nativeModuleAvailable ? styles.ready : styles.blocked}>
            {nativeModuleAvailable ? (platformStatus ?? 'checking') : 'not in this runtime'}
          </Text>
        </View>

        {nativeSupported ? (
          <View style={styles.section}>
            <View style={styles.verificationCard}>
              <Text style={styles.sectionTitle}>Experimental MLS build probe</Text>
              <Text style={styles.detail}>
                Diagnostic code only. Passing this test does not enable secure messaging or validate
                production key storage.
              </Text>
              <View style={styles.row}>
                <Text style={styles.statusLabel}>Self-test</Text>
                <Text style={mlsSpikeStatus?.selfTest === 'passed' ? styles.ready : styles.blocked}>
                  {mlsSpikeStatus?.selfTest ?? 'not run'}
                  {mlsSpikeStatus?.abiVersion === undefined
                    ? ''
                    : ` · ABI ${mlsSpikeStatus.abiVersion}`}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={nativeBusy}
                onPress={() => void runMlsSpike()}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  nativeBusy && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>Run experimental MLS self-test</Text>
              </Pressable>
            </View>

            <View style={styles.row}>
              <Text style={styles.statusLabel}>Android permissions</Text>
              <Text style={permissionStatus?.granted === true ? styles.ready : styles.blocked}>
                {permissionSummary(permissionStatus)}
              </Text>
            </View>
            {permissionStatus?.missing.map((permission) => (
              <Text key={permission} style={styles.detail}>
                {permission}
              </Text>
            ))}
            <Pressable
              accessibilityRole="button"
              disabled={nativeBusy}
              onPress={() => void requestPermissions()}
              style={({ pressed }) => [
                styles.secondaryButton,
                nativeBusy && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryButtonText}>Request required permissions</Text>
            </Pressable>

            <Text style={styles.label}>Nearby display name</Text>
            <TextInput
              accessibilityLabel="Nearby display name"
              editable={!nativeRunning}
              maxLength={64}
              onChangeText={setDisplayName}
              style={styles.input}
              value={displayName}
            />
            <Pressable
              accessibilityRole="button"
              disabled={nativeBusy}
              onPress={() => void (nativeRunning ? stopNative() : startNative())}
              style={({ pressed }) => [
                styles.button,
                nativeRunning && styles.stopButton,
                nativeBusy && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.buttonText}>
                {nativeRunning ? 'Stop advertising and discovery' : 'Start physical radio test'}
              </Text>
            </Pressable>

            <Text style={styles.sectionTitle}>Discovered devices</Text>
            {Object.entries(peers).length === 0 ? (
              <Text style={styles.emptyLight}>No physical peer discovered yet.</Text>
            ) : (
              Object.entries(peers).map(([endpointId, name]) => (
                <View key={endpointId} style={styles.peerCard}>
                  <View style={styles.flex}>
                    <Text style={styles.peerName}>{name}</Text>
                    <Text style={styles.detail}>{endpointId}</Text>
                  </View>
                  <Pressable
                    accessibilityLabel={`Connect to ${name}`}
                    accessibilityRole="button"
                    disabled={nativeBusy}
                    onPress={() => void connect(endpointId)}
                    style={styles.smallButton}
                  >
                    <Text style={styles.smallButtonText}>Connect</Text>
                  </Pressable>
                </View>
              ))
            )}

            {Object.values(pendingConnections).map((pendingConnection) => (
              <View key={pendingConnection.endpointId} style={styles.verificationCard}>
                <Text style={styles.sectionTitle}>Compare on both devices</Text>
                <Text style={styles.verificationDigits}>
                  {pendingConnection.authenticationDigits}
                </Text>
                <Text style={styles.detail}>
                  Accept only if these digits match on {pendingConnection.displayName}.
                </Text>
                <View style={styles.actionRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => respondToConnection(pendingConnection.endpointId, false)}
                    style={[styles.secondaryButton, styles.flex]}
                  >
                    <Text style={styles.secondaryButtonText}>Reject</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => respondToConnection(pendingConnection.endpointId, true)}
                    style={[styles.button, styles.flex]}
                  >
                    <Text style={styles.buttonText}>Digits match</Text>
                  </Pressable>
                </View>
              </View>
            ))}

            {connectedPeers.length === 0 ? null : (
              <View style={styles.sendCard}>
                <Text style={styles.sectionTitle}>Synthetic test message</Text>
                <TextInput
                  accessibilityLabel="Synthetic test message"
                  maxLength={32768}
                  onChangeText={setMessage}
                  style={styles.input}
                  value={message}
                />
                {connectedPeers.map((endpointId) => (
                  <Pressable
                    accessibilityLabel={`Send test message to ${endpointId}`}
                    accessibilityRole="button"
                    disabled={nativeBusy}
                    key={endpointId}
                    onPress={() => void sendMessage(endpointId)}
                    style={styles.button}
                  >
                    <Text style={styles.buttonText}>Send to {endpointId}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Physical transport log</Text>
            <View accessibilityLabel="Physical transport event log" style={styles.log}>
              {nativeEvents.length === 0 ? (
                <Text style={styles.empty}>Start the radio test on two Android devices.</Text>
              ) : (
                nativeEvents.map((event, index) => (
                  <Text key={`${index}-${event}`} style={styles.event}>
                    {String(index + 1).padStart(2, '0')} {event}
                  </Text>
                ))
              )}
            </View>
          </View>
        ) : (
          <Text style={styles.emptyLight}>
            Use the Android development build. Expo Go, web, and the current iOS placeholder cannot
            run the physical transport.
          </Text>
        )}

        <View style={styles.simulatedBanner}>
          <Text style={styles.simulatedBannerTitle}>SIMULATED TRANSPORT</Text>
          <Text style={styles.simulatedBannerBody}>
            This separate deterministic test never uses Bluetooth or Wi-Fi radio.
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={runSimulation} style={styles.button}>
          <Text style={styles.buttonText}>Run two-peer simulation</Text>
        </Pressable>
        <View accessibilityLabel="Simulation event log" style={styles.log}>
          {simulationEvents.length === 0 ? (
            <Text style={styles.empty}>
              Run the simulation to discover, connect, and exchange messages.
            </Text>
          ) : (
            simulationEvents.map((event, index) => (
              <Text key={`${index}-${event}`} style={styles.event}>
                {String(index + 1).padStart(2, '0')} {event}
              </Text>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { gap: 16, padding: 20, paddingBottom: 40 },
  nativeBanner: {
    backgroundColor: '#e8f7ef',
    borderColor: '#73bf95',
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
  },
  nativeBannerTitle: { color: '#115c3a', fontSize: 12, fontWeight: '900', letterSpacing: 1.1 },
  nativeBannerBody: { color: '#115c3a', fontSize: 14, marginTop: 5 },
  simulatedBanner: {
    backgroundColor: '#fff3d6',
    borderColor: '#e6b94d',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
    padding: 16,
  },
  simulatedBannerTitle: {
    color: '#714b00',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  simulatedBannerBody: { color: '#714b00', fontSize: 14, marginTop: 5 },
  section: { gap: 12 },
  sectionTitle: { color: '#17203b', fontSize: 16, fontWeight: '800', marginTop: 6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  actionRow: { flexDirection: 'row', gap: 12 },
  statusLabel: { color: '#17203b', fontSize: 15, fontWeight: '600' },
  ready: { color: '#16794d', flexShrink: 1, fontWeight: '700', textAlign: 'right' },
  blocked: { color: '#a33b2b', flexShrink: 1, fontWeight: '700', textAlign: 'right' },
  label: { color: '#17203b', fontSize: 14, fontWeight: '700' },
  detail: { color: '#69738b', fontSize: 12 },
  input: {
    backgroundColor: '#ffffff',
    borderColor: '#cbd2e1',
    borderRadius: 12,
    borderWidth: 1,
    color: '#17203b',
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  button: {
    alignItems: 'center',
    backgroundColor: '#4054b2',
    borderRadius: 12,
    minHeight: 48,
    padding: 14,
  },
  stopButton: { backgroundColor: '#a33b2b' },
  secondaryButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#4054b2',
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 48,
    padding: 14,
  },
  secondaryButtonText: { color: '#4054b2', fontSize: 15, fontWeight: '700' },
  smallButton: { backgroundColor: '#4054b2', borderRadius: 10, minHeight: 44, padding: 12 },
  smallButtonText: { color: '#ffffff', fontWeight: '700' },
  buttonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  peerCard: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#d8deeb',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 12,
  },
  peerName: { color: '#17203b', fontSize: 15, fontWeight: '700' },
  verificationCard: {
    backgroundColor: '#fff8e8',
    borderColor: '#e6b94d',
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  verificationDigits: {
    color: '#17203b',
    fontSize: 30,
    fontVariant: ['tabular-nums'],
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
  },
  sendCard: { gap: 12 },
  flex: { flex: 1 },
  log: { backgroundColor: '#17203b', borderRadius: 12, minHeight: 120, padding: 16 },
  empty: { color: '#aeb8d0', lineHeight: 22 },
  emptyLight: { color: '#69738b', lineHeight: 21 },
  event: { color: '#dce4ff', fontFamily: 'monospace', fontSize: 13, lineHeight: 24 },
});
