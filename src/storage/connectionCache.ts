import AsyncStorage from '@react-native-async-storage/async-storage';

export type ConnectionProtocol = 'http' | 'https';

export type StoredConnection = {
  protocol: ConnectionProtocol;
  host: string;
  port: string;
  baseUrl: string;
  savedAt: string;
};

const CONNECTION_CACHE_KEY = 'mediapire/app-state';

export async function readStoredConnection(): Promise<StoredConnection | null> {
  const raw = await AsyncStorage.getItem(CONNECTION_CACHE_KEY);

  if (!raw) {
    return null;
  }

  return JSON.parse(raw) as StoredConnection;
}

export async function writeStoredConnection(connection: StoredConnection): Promise<void> {
  await AsyncStorage.setItem(CONNECTION_CACHE_KEY, JSON.stringify(connection));
}

export async function deleteStoredConnection(): Promise<void> {
  await AsyncStorage.removeItem(CONNECTION_CACHE_KEY);
}
