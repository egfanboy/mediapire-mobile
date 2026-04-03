import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaView, StyleSheet, View } from "react-native";
import { Directory } from "expo-file-system";
import {
  ActivityIndicator,
  Card,
  Chip,
  MD3LightTheme,
  PaperProvider,
  Surface,
  Text,
} from "react-native-paper";

import {
  DEFAULT_SORTING_BY_TYPE,
  getMedia,
  type MediaItemWithNodeId,
} from "./src/api/media";
import {
  buildBaseUrl,
  getSettings,
  probeMediapireInstance,
} from "./src/api/mediapire";
import {
  ConnectionSetupForm,
  type ConnectionForm,
} from "./src/components/ConnectionSetupForm";
import { MediaLibraryScreen } from "./src/components/MediaLibraryScreen";
import { MediaDirectorySetup } from "./src/components/MediaDirectorySetup";
import { MediaTypeSelectionScreen } from "./src/components/MediaTypeSelectionScreen";
import {
  deleteStoredConnection,
  markSetupCompleted,
  readAppCache,
  type StoredConnection,
  type StoredMediaDirectory,
  writeStoredSelectedMediaType,
  writeStoredConnection,
  writeStoredMediaDirectory,
} from "./src/storage/connectionCache";

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: "#8a3d12",
    secondary: "#b45309",
    surface: "#fffaf3",
    surfaceVariant: "#f4e7d7",
    background: "#f3ede3",
    error: "#b42318",
  },
};

type AppPhase =
  | "booting"
  | "setupConnection"
  | "connecting"
  | "setupMediaDirectory"
  | "resolvingLibrary"
  | "selectingMediaType"
  | "loadingMedia"
  | "mediaLibrary";

const SETUP_PHASES = ["setupConnection", "setupMediaDirectory", "connecting"];
type ConnectOptions = {
  onSuccess: (connection: StoredConnection) => Promise<void>;
  persistOnSuccess: boolean;
  source: "cache" | "manual";
};

const defaultForm: ConnectionForm = {
  protocol: "http",
  host: "",
  port: "8080",
};

export default function App() {
  const [phase, setPhase] = useState<AppPhase>("booting");
  const [form, setForm] = useState<ConnectionForm>(defaultForm);
  const [setupErrorMessage, setSetupErrorMessage] = useState<string | null>(
    null,
  );
  const [libraryErrorMessage, setLibraryErrorMessage] = useState<string | null>(
    null,
  );
  const [statusMessage, setStatusMessage] = useState(
    "Checking for a saved Mediapire instance...",
  );
  const [activeConnection, setActiveConnection] =
    useState<StoredConnection | null>(null);
  const [mediaDirectory, setMediaDirectory] =
    useState<StoredMediaDirectory | null>(null);
  const [availableMediaTypes, setAvailableMediaTypes] = useState<string[]>([]);
  const [libraryItems, setLibraryItems] = useState<MediaItemWithNodeId[]>([]);
  const [selectedMediaType, setSelectedMediaType] = useState<string | null>(
    null,
  );
  const [setupCompletedAt, setSetupCompletedAt] = useState<string | null>(null);

  useEffect(() => {
    void initializeApp();
  }, []);

  async function initializeApp() {
    setPhase("booting");
    setSetupErrorMessage(null);
    setLibraryErrorMessage(null);
    setStatusMessage("Checking for a saved Mediapire instance...");

    try {
      const appCache = await readAppCache();
      const storedConnection = appCache.connection;

      setActiveConnection(storedConnection);
      setMediaDirectory(appCache.mediaDirectory);
      setSelectedMediaType(appCache.selectedMediaType);
      setSetupCompletedAt(appCache.setupCompletedAt);
      setLibraryItems([]);
      setAvailableMediaTypes([]);

      if (!storedConnection) {
        setPhase("setupConnection");
        setStatusMessage("No saved instance yet.");
        return;
      }

      setForm({
        protocol: storedConnection.protocol,
        host: storedConnection.host,
        port: storedConnection.port,
      });

      await connectToInstance(storedConnection, {
        onSuccess: async (connection) => {
          if (appCache.mediaDirectory && appCache.setupCompletedAt) {
            await resolveLibraryEntry(connection, appCache.selectedMediaType);
            return;
          }

          setPhase("setupMediaDirectory");
        },
        source: "cache",
        persistOnSuccess: false,
      });
    } catch (error) {
      setSetupErrorMessage(
        getErrorMessage(error, "We could not read the saved app state."),
      );
      setPhase("setupConnection");
    }
  }

  async function connectFromForm() {
    const validationError = validateForm(form);

    if (validationError) {
      setSetupErrorMessage(validationError);
      setPhase("setupConnection");
      return;
    }

    const connection = toStoredConnection(form);
    await connectToInstance(connection, {
      onSuccess: async () => {
        setPhase("setupMediaDirectory");
      },
      source: "manual",
      persistOnSuccess: true,
    });
  }

  async function connectToInstance(
    connection: StoredConnection,
    options: ConnectOptions,
  ) {
    setPhase("connecting");
    setSetupErrorMessage(null);
    setLibraryErrorMessage(null);
    setStatusMessage(
      options.source === "cache"
        ? `Trying saved instance at ${connection.baseUrl}...`
        : `Connecting to ${connection.baseUrl}...`,
    );

    const result = await probeMediapireInstance(connection);

    if (!result.ok) {
      setPhase("setupConnection");
      setSetupErrorMessage(
        options.source === "cache"
          ? `Saved instance could not be reached. ${result.message}`
          : `Could not connect. ${result.message}`,
      );
      setStatusMessage("Connection failed.");
      return;
    }

    if (options.persistOnSuccess) {
      await writeStoredConnection(connection);
    }

    setActiveConnection(connection);
    setStatusMessage(
      result.status
        ? `Connected successfully with HTTP ${result.status}.`
        : result.message,
    );
    await options.onSuccess(connection);
  }

  async function clearSavedInstance() {
    await deleteStoredConnection();
    setActiveConnection(null);
    setMediaDirectory(null);
    setAvailableMediaTypes([]);
    setLibraryItems([]);
    setSelectedMediaType(null);
    setSetupCompletedAt(null);
    setSetupErrorMessage(null);
    setLibraryErrorMessage(null);
    setStatusMessage("Saved instance removed.");
    setForm(defaultForm);
    setPhase("setupConnection");
  }

  async function chooseMediaDirectory() {
    setSetupErrorMessage(null);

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
      setSetupErrorMessage(
        getErrorMessage(error, "We could not open the directory picker."),
      );
    }
  }

  async function finishSetup() {
    if (!mediaDirectory) {
      setSetupErrorMessage("Choose a media folder before continuing.");
      setPhase("setupMediaDirectory");
      return;
    }

    const completedAt = new Date().toISOString();

    await markSetupCompleted(completedAt);
    setSetupCompletedAt(completedAt);
    setSetupErrorMessage(null);

    if (!activeConnection) {
      setSetupErrorMessage("The active Mediapire connection is missing.");
      setPhase("setupConnection");
      return;
    }

    await resolveLibraryEntry(activeConnection, selectedMediaType);
  }

  async function resolveLibraryEntry(
    connection: StoredConnection,
    storedSelectedMediaType: string | null,
  ) {
    setPhase("resolvingLibrary");
    setLibraryErrorMessage(null);
    setStatusMessage("Loading your available media libraries...");

    try {
      const settings = await getSettings(connection);
      const mediaTypes = settings.fileTypes;

      setAvailableMediaTypes(mediaTypes);

      const validSelectedMediaType =
        storedSelectedMediaType && mediaTypes.includes(storedSelectedMediaType)
          ? storedSelectedMediaType
          : null;

      if (storedSelectedMediaType && !validSelectedMediaType) {
        await writeStoredSelectedMediaType(null);
        setSelectedMediaType(null);
      }

      if (validSelectedMediaType) {
        await loadMediaLibrary(connection, validSelectedMediaType);
        return;
      }

      if (mediaTypes.length === 1) {
        await selectMediaType(connection, mediaTypes[0]);
        return;
      }

      setLibraryItems([]);
      setPhase("selectingMediaType");
    } catch (error) {
      setAvailableMediaTypes([]);
      setLibraryItems([]);
      setLibraryErrorMessage(
        getErrorMessage(error, "We could not load Mediapire settings."),
      );
      setPhase("selectingMediaType");
    }
  }

  async function selectMediaType(
    connection: StoredConnection,
    mediaType: string,
  ) {
    await writeStoredSelectedMediaType(mediaType);
    setSelectedMediaType(mediaType);
    await loadMediaLibrary(connection, mediaType);
  }

  async function loadMediaLibrary(
    connection: StoredConnection,
    mediaType: string,
  ) {
    setPhase("loadingMedia");
    setLibraryErrorMessage(null);
    setStatusMessage(`Loading ${mediaType} media...`);

    try {
      const sortBy = DEFAULT_SORTING_BY_TYPE[mediaType];
      const response = await getMedia(connection, {
        mediaType,
        sortBy,
      });

      setSelectedMediaType(mediaType);
      setLibraryItems(response.results);
      setPhase("mediaLibrary");
    } catch (error) {
      setSelectedMediaType(mediaType);
      setLibraryItems([]);
      setLibraryErrorMessage(
        getErrorMessage(error, "We could not load your media library."),
      );
      setPhase("mediaLibrary");
    }
  }

  async function retryLibrary() {
    if (!activeConnection) {
      setSetupErrorMessage("The active Mediapire connection is missing.");
      setPhase("setupConnection");
      return;
    }

    await resolveLibraryEntry(activeConnection, selectedMediaType);
  }

  async function refreshLibrary() {
    if (!activeConnection || !selectedMediaType) {
      await retryLibrary();
      return;
    }

    await loadMediaLibrary(activeConnection, selectedMediaType);
  }

  async function handleMediaTypeSelection(mediaType: string) {
    if (!activeConnection) {
      setSetupErrorMessage("The active Mediapire connection is missing.");
      setPhase("setupConnection");
      return;
    }

    await selectMediaType(activeConnection, mediaType);
  }

  function showMediaTypeSelection() {
    setLibraryErrorMessage(null);
    setPhase("selectingMediaType");
  }

  return (
    <PaperProvider theme={theme}>
      <SafeAreaView style={styles.container}>
        <Surface style={styles.hero} elevation={0}>
          {SETUP_PHASES.includes(phase) && (
            <Chip compact icon="server-network" style={styles.chip}>
              Mediapire Setup
            </Chip>
          )}

          <Card style={styles.card} mode="elevated">
            <Card.Content style={styles.content}>
              {phase === "booting" ||
              phase === "connecting" ||
              phase === "resolvingLibrary" ||
              phase === "loadingMedia" ? (
                <View style={styles.loadingBlock}>
                  <ActivityIndicator animating size="large" />
                  <Text variant="headlineSmall" style={styles.title}>
                    {getLoadingTitle(phase)}
                  </Text>
                  <Text variant="bodyLarge" style={styles.body}>
                    {statusMessage}
                  </Text>
                </View>
              ) : null}

              {phase === "setupConnection" ? (
                <ConnectionSetupForm
                  errorMessage={setupErrorMessage}
                  form={form}
                  onConnect={() => void connectFromForm()}
                  onFormChange={setForm}
                  onRetrySavedConnection={() => void initializeApp()}
                />
              ) : null}

              {phase === "setupMediaDirectory" && activeConnection ? (
                <MediaDirectorySetup
                  activeConnection={activeConnection}
                  errorMessage={setupErrorMessage}
                  mediaDirectory={mediaDirectory}
                  onChooseDirectory={() => void chooseMediaDirectory()}
                  onFinishSetup={() => void finishSetup()}
                />
              ) : null}

              {phase === "selectingMediaType" ? (
                <MediaTypeSelectionScreen
                  activeMediaType={selectedMediaType}
                  errorMessage={libraryErrorMessage}
                  mediaTypes={availableMediaTypes}
                  onRetry={() => void retryLibrary()}
                  onSelectMediaType={(mediaType) =>
                    void handleMediaTypeSelection(mediaType)
                  }
                />
              ) : null}

              {phase === "mediaLibrary" && selectedMediaType ? (
                <MediaLibraryScreen
                  activeMediaType={selectedMediaType}
                  errorMessage={libraryErrorMessage}
                  mediaItems={libraryItems}
                  mediaTypes={availableMediaTypes}
                  onChangeMediaType={showMediaTypeSelection}
                  onRefresh={() => void refreshLibrary()}
                />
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
    return "Enter a valid IP address or hostname.";
  }

  if (!isPortValid(form.port)) {
    return "Enter a valid port between 1 and 65535.";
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
  const trimmedUri = uri.replace(/\/+$/, "");
  const segments = trimmedUri.split("/");
  return segments[segments.length - 1] || "Selected folder";
}

function getLoadingTitle(phase: AppPhase): string {
  switch (phase) {
    case "booting":
      return "Preparing your app";
    case "connecting":
      return "Connecting to instance";
    case "resolvingLibrary":
      return "Finding your libraries";
    case "loadingMedia":
      return "Loading your media";
    default:
      return "Loading";
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3ede3",
  },
  hero: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  chip: {
    alignSelf: "flex-start",
    backgroundColor: "#f4e7d7",
  },
  card: {
    borderRadius: 28,
    backgroundColor: "#fffaf3",
    maxHeight: "88%",
  },
  content: {
    paddingVertical: 8,
  },
  title: {
    color: "#2c1810",
    fontWeight: "700",
  },
  body: {
    color: "#5b4638",
    lineHeight: 24,
  },
  loadingBlock: {
    alignItems: "center",
    gap: 16,
    paddingVertical: 36,
  },
});
