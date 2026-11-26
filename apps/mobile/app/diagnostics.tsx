import { SimulatedNetwork, type TransportEvent } from '@mesh/networking';
import { ManualClock } from '@mesh/testing';
import { isNativeMeshAvailable } from '@mesh/mesh-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function describe(event: TransportEvent): string {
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

export default function DiagnosticsScreen() {
  const [events, setEvents] = useState<string[]>([]);

  const runSimulation = () => {
    const clock = new ManualClock();
    const network = new SimulatedNetwork(clock, { latencyMs: 20 });
    const local = network.createTransport('this-device');
    const nearby = network.createTransport('nearby-demo');
    const next: string[] = [];
    local.subscribe((event) => next.push(describe(event)));
    nearby.subscribe((event) => next.push(`Remote: ${describe(event)}`));
    network.setLink('this-device', 'nearby-demo', true);
    void nearby.startAdvertising('Simulated nearby device');
    void local.startDiscovery();
    void local.connect('nearby-demo');
    clock.runAll();
    void local.sendBytes('nearby-demo', new TextEncoder().encode('offline hello'));
    void nearby.sendBytes('this-device', new TextEncoder().encode('hello back'));
    clock.runAll();
    setEvents(next);
  };

  return (
    <SafeAreaView style={styles.page} edges={['bottom']}>
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>SIMULATED TRANSPORT</Text>
        <Text style={styles.bannerBody}>No Bluetooth or Wi-Fi radio is used by this test.</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.statusLabel}>Android native module</Text>
        <Text style={isNativeMeshAvailable() ? styles.ready : styles.blocked}>
          {isNativeMeshAvailable() ? 'available' : 'not in this runtime'}
        </Text>
      </View>
      <Pressable accessibilityRole="button" onPress={runSimulation} style={styles.button}>
        <Text style={styles.buttonText}>Run two-peer simulation</Text>
      </Pressable>
      <ScrollView accessibilityLabel="Simulation event log" style={styles.log}>
        {events.length === 0 ? (
          <Text style={styles.empty}>
            Run the simulation to discover, connect, and exchange messages.
          </Text>
        ) : (
          events.map((event, index) => (
            <Text key={`${index}-${event}`} style={styles.event}>
              {String(index + 1).padStart(2, '0')} {event}
            </Text>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: 16, padding: 20 },
  banner: {
    backgroundColor: '#fff3d6',
    borderColor: '#e6b94d',
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
  },
  bannerTitle: { color: '#714b00', fontSize: 12, fontWeight: '900', letterSpacing: 1.1 },
  bannerBody: { color: '#714b00', fontSize: 14, marginTop: 5 },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  statusLabel: { color: '#17203b', fontSize: 15, fontWeight: '600' },
  ready: { color: '#16794d', fontWeight: '700' },
  blocked: { color: '#a33b2b', fontWeight: '700' },
  button: { alignItems: 'center', backgroundColor: '#4054b2', borderRadius: 12, padding: 16 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  log: { backgroundColor: '#17203b', borderRadius: 12, flex: 1, padding: 16 },
  empty: { color: '#aeb8d0', lineHeight: 22 },
  event: { color: '#dce4ff', fontFamily: 'monospace', fontSize: 13, lineHeight: 24 },
});
