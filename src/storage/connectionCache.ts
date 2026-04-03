import AsyncStorage from '@react-native-async-storage/async-storage';

export type ConnectionProtocol = 'http' | 'https';

export type StoredConnection = {
  protocol: ConnectionProtocol;
  host: string;
  port: string;
  baseUrl: string;
  savedAt: string;
};

export type StoredMediaDirectory = {
  name: string;
  selectedAt: string;
  uri: string;
};

export type AppCache = {
  connection: StoredConnection | null;
  mediaDirectory: StoredMediaDirectory | null;
  selectedMediaType: string | null;
  setupCompletedAt: string | null;
};

const CONNECTION_CACHE_KEY = 'mediapire/app-state';

const emptyAppCache: AppCache = {
  connection: null,
  mediaDirectory: null,
  selectedMediaType: null,
  setupCompletedAt: null,
};

export async function readAppCache(): Promise<AppCache> {
  const raw = await AsyncStorage.getItem(CONNECTION_CACHE_KEY);

  if (!raw) {
    return emptyAppCache;
  }

  return normalizeAppCache(JSON.parse(raw) as unknown);
}

export async function writeAppCache(appCache: AppCache): Promise<void> {
  await AsyncStorage.setItem(CONNECTION_CACHE_KEY, JSON.stringify(appCache));
}

export async function readStoredConnection(): Promise<StoredConnection | null> {
  return (await readAppCache()).connection;
}

export async function writeStoredConnection(connection: StoredConnection): Promise<void> {
  const currentCache = await readAppCache();
  await writeAppCache({
    ...currentCache,
    connection,
  });
}

export async function readStoredMediaDirectory(): Promise<StoredMediaDirectory | null> {
  return (await readAppCache()).mediaDirectory;
}

export async function writeStoredMediaDirectory(
  mediaDirectory: StoredMediaDirectory,
): Promise<void> {
  const currentCache = await readAppCache();
  await writeAppCache({
    ...currentCache,
    mediaDirectory,
  });
}

export async function readStoredSelectedMediaType(): Promise<string | null> {
  return (await readAppCache()).selectedMediaType;
}

export async function writeStoredSelectedMediaType(selectedMediaType: string | null): Promise<void> {
  const currentCache = await readAppCache();
  await writeAppCache({
    ...currentCache,
    selectedMediaType,
  });
}

export async function markSetupCompleted(completedAt = new Date().toISOString()): Promise<void> {
  const currentCache = await readAppCache();
  await writeAppCache({
    ...currentCache,
    setupCompletedAt: completedAt,
  });
}

export async function deleteStoredConnection(): Promise<void> {
  await AsyncStorage.removeItem(CONNECTION_CACHE_KEY);
}

function normalizeAppCache(raw: unknown): AppCache {
  if (isStoredConnection(raw)) {
    return {
      ...emptyAppCache,
      connection: raw,
    };
  }

  if (!raw || typeof raw !== 'object') {
    return emptyAppCache;
  }

  const appCache = raw as Partial<AppCache>;

  return {
    connection: isStoredConnection(appCache.connection) ? appCache.connection : null,
    mediaDirectory: isStoredMediaDirectory(appCache.mediaDirectory) ? appCache.mediaDirectory : null,
    selectedMediaType:
      typeof appCache.selectedMediaType === 'string' ? appCache.selectedMediaType : null,
    setupCompletedAt:
      typeof appCache.setupCompletedAt === 'string' ? appCache.setupCompletedAt : null,
  };
}

function isStoredConnection(value: unknown): value is StoredConnection {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const connection = value as Partial<StoredConnection>;

  return (
    (connection.protocol === 'http' || connection.protocol === 'https') &&
    typeof connection.host === 'string' &&
    typeof connection.port === 'string' &&
    typeof connection.baseUrl === 'string' &&
    typeof connection.savedAt === 'string'
  );
}

function isStoredMediaDirectory(value: unknown): value is StoredMediaDirectory {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const mediaDirectory = value as Partial<StoredMediaDirectory>;

  return (
    typeof mediaDirectory.name === 'string' &&
    typeof mediaDirectory.selectedAt === 'string' &&
    typeof mediaDirectory.uri === 'string'
  );
}
