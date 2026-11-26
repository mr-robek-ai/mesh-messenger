import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { useAppStore } from '../src/state/app-store';

export default function RootLayout() {
  const hydrate = useAppStore((state) => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#17203b' },
        headerTintColor: '#f6f7fb',
        contentStyle: { backgroundColor: '#f6f7fb' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Set up your identity' }} />
      <Stack.Screen name="servers" options={{ title: 'Your workspaces' }} />
      <Stack.Screen name="diagnostics" options={{ title: 'Networking diagnostics' }} />
    </Stack>
  );
}
