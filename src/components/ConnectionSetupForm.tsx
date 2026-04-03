import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, SegmentedButtons, Surface, Text, TextInput } from 'react-native-paper';

import { buildBaseUrl } from '../api/mediapire';
import type { ConnectionProtocol } from '../storage/connectionCache';

export type ConnectionForm = {
  protocol: ConnectionProtocol;
  host: string;
  port: string;
};

type ConnectionSetupFormProps = {
  errorMessage: string | null;
  form: ConnectionForm;
  onConnect: () => void | Promise<void>;
  onFormChange: (form: ConnectionForm) => void;
  onRetrySavedConnection: () => void | Promise<void>;
};

export function ConnectionSetupForm({
  errorMessage,
  form,
  onConnect,
  onFormChange,
  onRetrySavedConnection,
}: ConnectionSetupFormProps) {
  const hostHasError = form.host.trim().length > 0 && !isHostValid(form.host);
  const portHasError = form.port.trim().length > 0 && !isPortValid(form.port);

  return (
    <ScrollView contentContainerStyle={styles.formContent}>
      <Text variant="headlineMedium" style={styles.title}>
        Connect to your Mediapire instance
      </Text>

      <Text variant="bodyLarge" style={styles.body}>
        Enter the protocol, host, and port for the server. Once a connection succeeds, the app
        stores it in its local cache and tries that same endpoint on the next launch.
      </Text>

      <SegmentedButtons
        value={form.protocol}
        onValueChange={(value) =>
          onFormChange({
            ...form,
            protocol: value as ConnectionProtocol,
          })
        }
        buttons={[
          { value: 'http', label: 'HTTP' },
          { value: 'https', label: 'HTTPS' },
        ]}
      />

      <TextInput
        mode="outlined"
        label="IP address or host"
        value={form.host}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="192.168.1.25 or media.local"
        error={hostHasError}
        onChangeText={(host) =>
          onFormChange({
            ...form,
            host,
          })
        }
      />
      <HelperText type={hostHasError ? 'error' : 'info'}>
        Use the device-reachable address for your Mediapire server.
      </HelperText>

      <TextInput
        mode="outlined"
        label="Port"
        value={form.port}
        keyboardType="number-pad"
        placeholder="8080"
        error={portHasError}
        onChangeText={(port) =>
          onFormChange({
            ...form,
            port,
          })
        }
      />
      <HelperText type={portHasError ? 'error' : 'info'}>
        Common values are `80`, `443`, or a custom app port such as `8080`.
      </HelperText>

      <Surface style={styles.summary} elevation={0}>
        <Text variant="labelLarge" style={styles.summaryLabel}>
          Preview
        </Text>
        <Text variant="titleMedium" style={styles.summaryValue}>
          {buildPreviewUrl(form)}
        </Text>
      </Surface>

      {errorMessage ? (
        <Text variant="bodyMedium" style={styles.errorText}>
          {errorMessage}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button mode="contained" icon="lan-connect" onPress={() => void onConnect()}>
          Connect and Save
        </Button>
        <Button mode="text" onPress={() => void onRetrySavedConnection()}>
          Retry Saved Connection
        </Button>
      </View>
    </ScrollView>
  );
}

function isHostValid(host: string): boolean {
  return /^[a-zA-Z0-9.-]+$/.test(host.trim());
}

function isPortValid(port: string): boolean {
  const parsed = Number(port.trim());
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535;
}

function buildPreviewUrl(form: ConnectionForm): string {
  if (!form.host.trim() || !form.port.trim()) {
    return `${form.protocol}://host:port`;
  }

  return buildBaseUrl({
    protocol: form.protocol,
    host: form.host,
    port: form.port,
  });
}

const styles = StyleSheet.create({
  formContent: {
    gap: 12,
  },
  title: {
    color: '#2c1810',
    fontWeight: '700',
  },
  body: {
    color: '#5b4638',
    lineHeight: 24,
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
  errorText: {
    color: '#b42318',
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
});
