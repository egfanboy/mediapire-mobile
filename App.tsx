import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Card,
  Chip,
  MD3LightTheme,
  PaperProvider,
  Surface,
  Text,
} from 'react-native-paper';

import { buildBaseUrl, probeMediapireInstance } from './src/api/mediapire';
import { ConnectionSetupForm, type ConnectionForm } from './src/components/ConnectionSetupForm';
import {
  deleteStoredConnection,
  type StoredConnection,
  readStoredConnection,
  writeStoredConnection,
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

type AppPhase = 'booting' | 'setup' | 'connecting' | 'connected';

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

  useEffect(() => {
    void initializeApp();
  }, []);

  async function initializeApp() {
    setPhase('booting');
    setErrorMessage(null);
    setStatusMessage('Checking for a saved Mediapire instance...');

    try {
      const storedConnection = await readStoredConnection();

      if (!storedConnection) {
        setPhase('setup');
        setStatusMessage('No saved instance yet.');
        return;
      }

      setForm({
        protocol: storedConnection.protocol,
        host: storedConnection.host,
        port: storedConnection.port,
      });

      await connectToInstance(storedConnection, {
        source: 'cache',
        persistOnSuccess: false,
      });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'We could not read the saved app state.'));
      setPhase('setup');
    }
  }

  async function connectFromForm() {
    const validationError = validateForm(form);

    if (validationError) {
      setErrorMessage(validationError);
      setPhase('setup');
      return;
    }

    const connection = toStoredConnection(form);
    await connectToInstance(connection, {
      source: 'manual',
      persistOnSuccess: true,
    });
  }

  async function connectToInstance(
    connection: StoredConnection,
    options: { source: 'cache' | 'manual'; persistOnSuccess: boolean }
  ) {
    setPhase('connecting');
    setErrorMessage(null);
    setStatusMessage(
      options.source === 'cache'
        ? `Trying saved instance at ${connection.baseUrl}...`
        : `Connecting to ${connection.baseUrl}...`
    );

    const result = await probeMediapireInstance(connection);

    if (!result.ok) {
      setPhase('setup');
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
    setPhase('connected');
    setStatusMessage(
      result.status ? `Connected successfully with HTTP ${result.status}.` : result.message
    );
  }

  async function clearSavedInstance() {
    await deleteStoredConnection();
    setActiveConnection(null);
    setErrorMessage(null);
    setStatusMessage('Saved instance removed.');
    setForm(defaultForm);
    setPhase('setup');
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

              {phase === 'setup' ? (
                <ConnectionSetupForm
                  errorMessage={errorMessage}
                  form={form}
                  onConnect={() => void connectFromForm()}
                  onFormChange={setForm}
                  onRetrySavedConnection={() => void initializeApp()}
                />
              ) : null}

              {phase === 'connected' && activeConnection ? (
                <View style={styles.connectedBlock}>
                  <Text variant="headlineMedium" style={styles.title}>
                    Connected
                  </Text>

                  <Text variant="bodyLarge" style={styles.body}>
                    The app can reach your Mediapire instance and will reuse this cached
                    connection the next time it opens.
                  </Text>

                  <Surface style={styles.summary} elevation={0}>
                    <Text variant="labelLarge" style={styles.summaryLabel}>
                      Active instance
                    </Text>
                    <Text variant="titleMedium" style={styles.summaryValue}>
                      {activeConnection.baseUrl}
                    </Text>
                  </Surface>

                  <Text variant="bodyMedium" style={styles.connectedHint}>
                    {statusMessage}
                  </Text>

                  <View style={styles.actions}>
                    <Button mode="contained-tonal" onPress={() => void connectToInstance(activeConnection, { source: 'manual', persistOnSuccess: false })}>
                      Reconnect
                    </Button>
                    <Button mode="text" onPress={() => void clearSavedInstance()}>
                      Change Instance
                    </Button>
                  </View>
                </View>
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
  connectedBlock: {
    gap: 18,
  },
  connectedHint: {
    color: '#6b4f3a',
  },
  summary: {
    borderRadius: 20,
    backgroundColor: '#f4e7d7',
    padding: 16,
    gap: 6,
  },
  summaryLabel: {
    color: '#8a3d12',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryValue: {
    color: '#2c1810',
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
});
