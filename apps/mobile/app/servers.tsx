import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppStore } from '../src/state/app-store';

export default function ServersScreen() {
  const identity = useAppStore((state) => state.identity);
  const [query, setQuery] = useState('');
  const [searchMessage, setSearchMessage] = useState<string>();

  const search = () => {
    if (query.trim().length === 0) {
      setSearchMessage('Enter a workspace name to search nearby.');
      return;
    }
    setSearchMessage(
      'No reachable match is available in this runtime. This does not prove that the workspace does not exist.',
    );
  };

  if (identity === undefined) {
    return (
      <SafeAreaView style={styles.page} edges={['bottom']}>
        <Text style={styles.title}>Create a local identity first</Text>
        <Link accessibilityRole="link" href="/" style={styles.link}>
          Return to identity setup
        </Link>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.page} edges={['bottom']}>
      <Text style={styles.eyebrow}>LOCAL PROFILE</Text>
      <Text style={styles.title}>Hello, {identity.displayName}</Text>
      <Text style={styles.warning}>
        Development identity — cryptographic keys and secure server creation are not available yet.
      </Text>
      <Text style={styles.label}>Find a nearby workspace</Text>
      <TextInput
        accessibilityLabel="Workspace name"
        maxLength={80}
        onChangeText={setQuery}
        placeholder="Enter the exact workspace name"
        style={styles.input}
        value={query}
      />
      <Pressable accessibilityRole="button" onPress={search} style={styles.button}>
        <Text style={styles.buttonText}>Search nearby</Text>
      </Pressable>
      {searchMessage === undefined ? null : (
        <View accessibilityLiveRegion="polite" style={styles.card}>
          <Text style={styles.cardText}>{searchMessage}</Text>
          <Text style={styles.cardHint}>Retry, use an invitation, or create explicitly later.</Text>
        </View>
      )}
      <View style={styles.blockedCard}>
        <Text style={styles.blockedTitle}>Secure workspace creation unavailable</Text>
        <Text style={styles.cardText}>
          This build will not create an impersonable workspace using development-only keys.
        </Text>
      </View>
      <Link accessibilityRole="link" href="/diagnostics" style={styles.link}>
        Open networking diagnostics →
      </Link>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: 14, padding: 24 },
  eyebrow: { color: '#5469d4', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: '#17203b', fontSize: 30, fontWeight: '800', lineHeight: 36 },
  warning: { color: '#8a4b08', fontSize: 14, lineHeight: 20 },
  label: { color: '#17203b', fontSize: 14, fontWeight: '700', marginTop: 10 },
  input: {
    backgroundColor: '#ffffff',
    borderColor: '#cbd2e1',
    borderRadius: 12,
    borderWidth: 1,
    color: '#17203b',
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  button: { alignItems: 'center', backgroundColor: '#4054b2', borderRadius: 12, padding: 16 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: '#e9ecfa', borderRadius: 12, gap: 8, padding: 16 },
  blockedCard: { backgroundColor: '#fff3d6', borderRadius: 12, gap: 8, padding: 16 },
  blockedTitle: { color: '#714b00', fontSize: 15, fontWeight: '800' },
  cardText: { color: '#414b64', fontSize: 14, lineHeight: 21 },
  cardHint: { color: '#556079', fontSize: 13, fontWeight: '600' },
  link: { color: '#4054b2', fontSize: 15, fontWeight: '700', marginTop: 'auto', padding: 16 },
});
