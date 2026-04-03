import { StyleSheet, View } from "react-native";
import { Button, Surface, Text } from "react-native-paper";

import type {
  StoredConnection,
  StoredMediaDirectory,
} from "../storage/connectionCache";

type MediaDirectorySetupProps = {
  activeConnection: StoredConnection;
  errorMessage: string | null;
  mediaDirectory: StoredMediaDirectory | null;
  onChooseDirectory: () => void | Promise<void>;
  onFinishSetup: () => void | Promise<void>;
};

export function MediaDirectorySetup({
  activeConnection,
  errorMessage,
  mediaDirectory,
  onChooseDirectory,
  onFinishSetup,
}: MediaDirectorySetupProps) {
  return (
    <View style={styles.content}>
      <Text variant="headlineMedium" style={styles.title}>
        Choose a media folder
      </Text>

      <Text variant="bodyLarge" style={styles.body}>
        Pick the folder on this device where Mediapire should store downloaded
        media.
      </Text>

      <Surface style={styles.summary} elevation={0}>
        <Text variant="labelLarge" style={styles.summaryLabel}>
          Connected instance
        </Text>
        <Text variant="titleMedium" style={styles.summaryValue}>
          {activeConnection.baseUrl}
        </Text>
      </Surface>

      <Surface style={styles.summary} elevation={0}>
        <Text variant="labelLarge" style={styles.summaryLabel}>
          Selected folder
        </Text>
        <Text variant="titleMedium" style={styles.summaryValue}>
          {mediaDirectory ? mediaDirectory.name : "No folder selected yet"}
        </Text>
        <Text variant="bodyMedium" style={styles.uriText}>
          {mediaDirectory
            ? mediaDirectory.uri
            : "Choose a device directory to continue."}
        </Text>
      </Surface>

      {errorMessage ? (
        <Text variant="bodyMedium" style={styles.errorText}>
          {errorMessage}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          mode="contained"
          icon="folder"
          onPress={() => void onChooseDirectory()}
        >
          {mediaDirectory ? "Change Folder" : "Choose Folder"}
        </Button>
        <Button
          mode="contained-tonal"
          disabled={!mediaDirectory}
          onPress={() => void onFinishSetup()}
        >
          Continue
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
  },
  title: {
    color: "#2c1810",
    fontWeight: "700",
  },
  body: {
    color: "#5b4638",
    lineHeight: 24,
  },
  summary: {
    borderRadius: 20,
    backgroundColor: "#f4e7d7",
    padding: 16,
    gap: 6,
  },
  summaryLabel: {
    color: "#8a3d12",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  summaryValue: {
    color: "#2c1810",
  },
  uriText: {
    color: "#6b4f3a",
  },
  note: {
    color: "#6b4f3a",
    lineHeight: 20,
  },
  errorText: {
    color: "#b42318",
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
});
