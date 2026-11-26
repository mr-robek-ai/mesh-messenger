import { Link, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppStore } from '../src/state/app-store';

export default function IdentityScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const identity = useAppStore((state) => state.identity);
  const hydration = useAppStore((state) => state.hydration);
  const storageError = useAppStore((state) => state.storageError);
  const createIdentity = useAppStore((state) => state.createIdentity);

  useEffect(() => {
    if (hydration === 'ready' && identity !== undefined) router.replace('/servers');
  }, [hydration, identity, router]);

  const create = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await createIdentity(name);
      setError(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create identity');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.page} edges={['bottom']}>
      <Text style={styles.eyebrow}>OFFLINE-FIRST</Text>
      <Text style={styles.title}>A local identity, owned by you.</Text>
      <Text style={styles.body}>
        No phone number or internet account. This milestone creates a temporary development profile;
        this profile is stored using the platform secure store, but cryptographic identity keys are
        not enabled yet.
      </Text>
      <Text style={styles.label}>Display name</Text>
      <TextInput
        accessibilityLabel="Display name"
        autoCapitalize="words"
        maxLength={64}
        onChangeText={setName}
        placeholder="How nearby members will see you"
        style={styles.input}
        value={name}
      />
      {storageError === undefined ? null : <Text style={styles.error}>{storageError}</Text>}
      {error === undefined ? null : <Text style={styles.error}>{error}</Text>}
      <Pressable
        accessibilityRole="button"
        disabled={submitting || hydration === 'loading'}
        onPress={() => void create()}
        style={({ pressed }) => [
          styles.button,
          (submitting || hydration === 'loading') && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.buttonText}>
          {submitting ? 'Saving profile…' : 'Create local profile'}
        </Text>
      </Pressable>
      <Link accessibilityRole="link" href="/diagnostics" style={styles.link}>
        Open simulated networking diagnostics →
      </Link>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 24, gap: 14 },
  eyebrow: { color: '#5469d4', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: '#17203b', fontSize: 32, fontWeight: '800', lineHeight: 38 },
  body: { color: '#556079', fontSize: 16, lineHeight: 24 },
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
  button: {
    alignItems: 'center',
    backgroundColor: '#4054b2',
    borderRadius: 12,
    minHeight: 52,
    padding: 16,
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.55 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  error: { color: '#b42318' },
  link: {
    color: '#4054b2',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 'auto',
    paddingVertical: 16,
  },
});
