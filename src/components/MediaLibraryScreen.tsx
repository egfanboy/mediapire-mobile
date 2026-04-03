import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Card, Chip, Surface, Text } from "react-native-paper";

import type { MediaItemWithNodeId } from "../api/media";

type MediaLibraryScreenProps = {
  activeMediaType: string;
  errorMessage: string | null;
  mediaItems: MediaItemWithNodeId[];
  mediaTypes: string[];
  onChangeMediaType: () => void;
  onRefresh: () => void | Promise<void>;
};

export function MediaLibraryScreen({
  activeMediaType,
  errorMessage,
  mediaItems,
  mediaTypes,
  onChangeMediaType,
  onRefresh,
}: MediaLibraryScreenProps) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="headlineMedium" style={styles.title}>
            Media library
          </Text>
          <Text variant="bodyLarge" style={styles.body}>
            Browse the media Mediapire returned for the selected library.
          </Text>
        </View>
        <Chip compact style={styles.chip}>
          {activeMediaType}
        </Chip>
      </View>

      <Surface style={styles.summary} elevation={0}>
        <Text variant="labelLarge" style={styles.summaryLabel}>
          Items loaded
        </Text>
        <Text variant="titleMedium" style={styles.summaryValue}>
          {mediaItems.length.toString()}
        </Text>
      </Surface>

      {errorMessage ? (
        <Text variant="bodyMedium" style={styles.errorText}>
          {errorMessage}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          mode="contained-tonal"
          icon="refresh"
          onPress={() => void onRefresh()}
        >
          Refresh
        </Button>
        {mediaTypes.length > 1 ? (
          <Button mode="text" onPress={onChangeMediaType}>
            Change Library
          </Button>
        ) : null}
      </View>

      {mediaItems.length > 0 ? (
        <View style={styles.list}>
          {mediaItems.map((item) => (
            <Card key={item.id} mode="elevated" style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <Text variant="titleMedium" style={styles.itemTitle}>
                  {item.name}
                </Text>
                <Text variant="bodyMedium" style={styles.itemSubtitle}>
                  {buildItemSubtitle(item)}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </View>
      ) : (
        <Surface style={styles.emptyState} elevation={0}>
          <Text variant="titleMedium" style={styles.emptyTitle}>
            No media found
          </Text>
          <Text variant="bodyMedium" style={styles.emptyBody}>
            This media library does not have any results yet.
          </Text>
        </Surface>
      )}
    </ScrollView>
  );
}

function buildItemSubtitle(item: MediaItemWithNodeId): string {
  const detailParts: string[] = [];
  const artist = getMetadataText(item, "artist");
  const album = getMetadataText(item, "album");

  if (artist) {
    detailParts.push(artist);
  }

  if (album) {
    detailParts.push(album);
  }

  return detailParts.join(" • ");
}

function getMetadataText(
  item: MediaItemWithNodeId,
  key: string,
): string | null {
  const value = item.metadata[key];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
  },
  header: {
    gap: 12,
  },
  headerText: {
    gap: 6,
  },
  chip: {
    alignSelf: "flex-start",
    backgroundColor: "#f4e7d7",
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
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: "#fff7ee",
  },
  cardContent: {
    gap: 6,
  },
  itemTitle: {
    color: "#2c1810",
  },
  itemSubtitle: {
    color: "#6b4f3a",
  },
  emptyState: {
    borderRadius: 20,
    backgroundColor: "#f4e7d7",
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    color: "#2c1810",
  },
  emptyBody: {
    color: "#6b4f3a",
    lineHeight: 20,
  },
  errorText: {
    color: "#b42318",
  },
});
