import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet, View } from 'react-native';
import { Directory } from 'expo-file-system';
import {
  ActivityIndicator,
  Card,
  Chip,
  MD3LightTheme,
  PaperProvider,
  Surface,
  Text,
} from 'react-native-paper';

import { buildBaseUrl, probeMediapireInstance } from './src/api/mediapire';
import { ConnectionSetupForm, type ConnectionForm } from './src/components/ConnectionSetupForm';
import { MediaDirectorySetup } from './src/components/MediaDirectorySetup';
import { SetupLandingScreen } from './src/components/SetupLandingScreen';
import {
  deleteStoredConnection,
  markSetupCompleted,
  readAppCache,
  type StoredConnection,
  type StoredMediaDirectory,
  writeStoredConnection,
  writeStoredMediaDirectory,
} from './src/storage/connectionCache';

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#8a3d12',
    secondary: '#b45309',
    surface: '#fffaf3',
    surfaceVariant: '#f4e7d7',
    background: '#f3ede3',
    error: '#b42318',
  },
};

type AppPhase = 'booting' | 'setupConnection' | 'connecting' | 'setupMediaDirectory' | 'ready';

type ConnectOptions = {
  nextPhaseOnSuccess: Exclude<AppPhase, 'booting' | 'connecting'>;
  persistOnSuccess: boolean;
  source: 'cache' | 'manual';
};

const defaultForm: ConnectionForm = {
  protocol: 'http',
  host: '',
  port: '8080',
};

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('booting');
  const [form, setForm] = useState<ConnectionForm>(defaultForm);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('Checking for a saved Mediapire instance...');
  const [activeConnection, setActiveConnection] = useState<StoredConnection | null>(null);
  const [mediaDirectory, setMediaDirectory] = useState<StoredMediaDirectory | null>(null);
  const [setupCompletedAt, setSetupCompletedAt] = useState<string | null>(null);

  useEffect(() => {
    void initializeApp();
  }, []);

  async function initializeApp() {
    setPhase('booting');
    setErrorMessage(null);
    setStatusMessage('Checking for a saved Mediapire instance...');

    try {
      const appCache = await readAppCache();
      const storedConnection = appCache.connection;

      setMediaDirectory(appCache.mediaDirectory);
      setSetupCompletedAt(appCache.setupCompletedAt);

      if (!storedConnection) {
        setPhase('setupConnection');
        setStatusMessage('No saved instance yet.');
        return;
      }

      setForm({
        protocol: storedConnection.protocol,
        host: storedConnection.host,
        port: storedConnection.port,
      });

      await connectToInstance(storedConnection, {
        nextPhaseOnSuccess:
          appCache.mediaDirectory && appCache.setupCompletedAt ? 'ready' : 'setupMediaDirectory',
        source: 'cache',
        persistOnSuccess: false,
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'We could not read the saved app state.'));
      setPhase('setupConnection');
    }
  }

  async function connectFromForm() {
    const validationError = validateForm(form);

    if (validationError) {
      setErrorMessage(validationError);
      setPhase('setupConnection');
      return;
    }

    const connection = toStoredConnection(form);
    await connectToInstance(connection, {
      nextPhaseOnSuccess: 'setupMediaDirectory',
      source: 'manual',
      persistOnSuccess: true,
    });
  }

  async function connectToInstance(connection: StoredConnection, options: ConnectOptions) {
    setPhase('connecting');
    setErrorMessage(null);
    setStatusMessage(
      options.source === 'cache'
        ? `Trying saved instance at ${connection.baseUrl}...`
        : `Connecting to ${connection.baseUrl}...`
    );

    const result = await probeMediapireInstance(connection);

    if (!result.ok) {
      setPhase('setupConnection');
      setErrorMessage(
        options.source === 'cache'
          ? `Saved instance could not be reached. ${result.message}`
          : `Could not connect. ${result.message}`
      );
      setStatusMessage('Connection failed.');
      return;
    }

    if (options.persistOnSuccess) {
      await writeStoredConnection(connection);
    }

    setActiveConnection(connection);
    setStatusMessage(
      result.status ? `Connected successfully with HTTP ${result.status}.` : result.message
    );
    setPhase(options.nextPhaseOnSuccess);
  }

  async function clearSavedInstance() {
    await deleteStoredConnection();
    setActiveConnection(null);
    setMediaDirectory(null);
    setSetupCompletedAt(null);
    setErrorMessage(null);
    setStatusMessage('Saved instance removed.');
    setForm(defaultForm);
    setPhase('setupConnection');
  }

  async function chooseMediaDirectory() {
    setErrorMessage(null);

    try {
      const initialUri = mediaDirectory?.uri;
      const pickedDirectory = initialUri
        ? await Directory.pickDirectoryAsync(initialUri)
        : await Directory.pickDirectoryAsync();

      if (!pickedDirectory?.uri) {
        return;
      }

      const nextDirectory: StoredMediaDirectory = {
        name: getDirectoryName(pickedDirectory.uri),
        selectedAt: new Date().toISOString(),
        uri: pickedDirectory.uri,
      };

      await writeStoredMediaDirectory(nextDirectory);
      setMediaDirectory(nextDirectory);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'We could not open the directory picker.'));
    }
  }

  async function finishSetup() {
    if (!mediaDirectory) {
      setErrorMessage('Choose a media folder before continuing.');
      setPhase('setupMediaDirectory');
      return;
    }

    const completedAt = new Date().toISOString();

    await markSetupCompleted(completedAt);
    setSetupCompletedAt(completedAt);
    setErrorMessage(null);
    setPhase('ready');
  }

  return (
    <PaperProvider theme={theme}>
      <SafeAreaView style={styles.container}>
        <Surface style={styles.hero} elevation={0}>
          <Chip compact icon="server-network" style={styles.chip}>
            Mediapire Setup
          </Chip>

          <Card style={styles.card} mode="elevated">
            <Card.Content style={styles.content}>
              {phase === 'booting' || phase === 'connecting' ? (
                <View style={styles.loadingBlock}>
                  <ActivityIndicator animating size="large" />
                  <Text variant="headlineSmall" style={styles.title}>
                    {phase === 'booting' ? 'Preparing your app' : 'Connecting to instance'}
                  </Text>
                  <Text variant="bodyLarge" style={styles.body}>
                    {statusMessage}
                  </Text>
                </View>
              ) : null}

              {phase === 'setupConnection' ? (
                <ConnectionSetupForm
                  errorMessage={errorMessage}
                  form={form}
                  onConnect={() => void connectFromForm()}
                  onFormChange={setForm}
                  onRetrySavedConnection={() => void initializeApp()}
                />
              ) : null}

              {phase === 'setupMediaDirectory' && activeConnection ? (
                <MediaDirectorySetup
                  activeConnection={activeConnection}
                  errorMessage={errorMessage}
                  mediaDirectory={mediaDirectory}
                  onChooseDirectory={() => void chooseMediaDirectory()}
                  onFinishSetup={() => void finishSetup()}
                />
              ) : null}

              {phase === 'ready' ? (
                <SetupLandingScreen />
              ) : null}
            </Card.Content>
          </Card>
        </Surface>

        <StatusBar style="dark" />
      </SafeAreaView>
    </PaperProvider>
  );
}

function validateForm(form: ConnectionForm): string | null {
  if (!isHostValid(form.host)) {
    return 'Enter a valid IP address or hostname.';
  }

  if (!isPortValid(form.port)) {
    return 'Enter a valid port between 1 and 65535.';
  }

  return null;
}

function isHostValid(host: string): boolean {
  return /^[a-zA-Z0-9.-]+$/.test(host.trim());
}

function isPortValid(port: string): boolean {
  const parsed = Number(port.trim());
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535;
}

function toStoredConnection(form: ConnectionForm): StoredConnection {
  return {
    protocol: form.protocol,
    host: form.host.trim(),
    port: form.port.trim(),
    baseUrl: buildBaseUrl(form),
    savedAt: new Date().toISOString(),
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getDirectoryName(uri: string): string {
  const trimmedUri = uri.replace(/\/+$/, '');
  const segments = trimmedUri.split('/');
  return segments[segments.length - 1] || 'Selected folder';
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3ede3',
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: '#f4e7d7',
  },
  card: {
    borderRadius: 28,
    backgroundColor: '#fffaf3',
    maxHeight: '88%',
  },
  content: {
    paddingVertical: 8,
  },
  title: {
    color: '#2c1810',
    fontWeight: '700',
  },
  body: {
    color: '#5b4638',
    lineHeight: 24,
  },
  loadingBlock: {
    alignItems: 'center',
    gap: 16,
    paddingVertical: 36,
  },
});
