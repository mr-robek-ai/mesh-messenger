import { parseDevelopmentIdentityProfile, type LocalIdentityProfile } from '@mesh/core';
import * as SecureStore from 'expo-secure-store';

const IDENTITY_KEY = 'mesh.identity.profile.v1';

export async function loadIdentityProfile(): Promise<LocalIdentityProfile | undefined> {
  if (!(await SecureStore.isAvailableAsync())) return undefined;
  const encoded = await SecureStore.getItemAsync(IDENTITY_KEY);
  if (encoded === null) return undefined;
  return parseDevelopmentIdentityProfile(JSON.parse(encoded) as unknown);
}

export async function saveIdentityProfile(identity: LocalIdentityProfile): Promise<void> {
  if (!(await SecureStore.isAvailableAsync())) {
    throw new Error('Secure local profile storage is unavailable in this runtime');
  }
  await SecureStore.setItemAsync(IDENTITY_KEY, JSON.stringify(identity));
}
