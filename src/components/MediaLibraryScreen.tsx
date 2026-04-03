import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import {
  Button,
  Card,
  Checkbox,
  Chip,
  Surface,
  Text,
  TextInput,
} from "react-native-paper";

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
  const [filterInputValue, setFilterInputValue] = useState("");
  const [filterTerm, setFilterTerm] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const filteredItems = useMemo(
    () => mediaItems.filter(filterItem(filterTerm)),
    [filterTerm, mediaItems],
  );
  const selectedItemIdSet = useMemo(
    () => new Set(selectedItemIds),
    [selectedItemIds],
  );
  const selectedCount = selectedItemIds.length;

  useEffect(() => {
    const validItemIds = new Set(mediaItems.map((item) => item.id));

    setSelectedItemIds((current) =>
      current.filter((itemId) => validItemIds.has(itemId)),
    );
  }, [mediaItems]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setFilterTerm(filterInputValue);
    }, 200);

    return () => {
      clearTimeout(timeout);
    };
  }, [filterInputValue]);

  const toggleItemSelection = useCallback((itemId: string) => {
    setSelectedItemIds((current) =>
      current.includes(itemId)
        ? current.filter((currentItemId) => currentItemId !== itemId)
        : [...current, itemId],
    );
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: MediaItemWithNodeId }) => (
      <MediaLibraryItemCard
        item={item}
        isSelected={selectedItemIdSet.has(item.id)}
        onToggleSelection={toggleItemSelection}
      />
    ),
    [selectedItemIdSet, toggleItemSelection],
  );

  const keyExtractor = useCallback((item: MediaItemWithNodeId) => item.id, []);

  return (
    <FlatList
      data={filteredItems}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      contentContainerStyle={styles.content}
      ItemSeparatorComponent={ItemSeparator}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={20}
      maxToRenderPerBatch={24}
      windowSize={10}
      removeClippedSubviews
      ListHeaderComponent={
        <View style={styles.headerContent}>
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
              {filteredItems.length.toString()}
            </Text>
            <Text variant="bodyMedium" style={styles.summaryHint}>
              {selectedCount === 1
                ? "1 item selected"
                : `${selectedCount.toString()} items selected`}
            </Text>
          </Surface>

          <View style={styles.filterInputWrap}>
            <TextInput
              mode="outlined"
              label="Filter media"
              value={filterInputValue}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Search name or metadata"
              onChangeText={setFilterInputValue}
              style={styles.filterInput}
            />
            {filterInputValue ? (
              <Pressable
                accessibilityLabel="Clear filter"
                hitSlop={8}
                onPress={() => setFilterInputValue("")}
                style={styles.clearButton}
              >
                <Text style={styles.clearButtonText}>X</Text>
              </Pressable>
            ) : null}
          </View>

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
        </View>
      }
      ListEmptyComponent={
        <Surface style={styles.emptyState} elevation={0}>
          <Text variant="titleMedium" style={styles.emptyTitle}>
            {filterTerm ? "No matching media" : "No media found"}
          </Text>
          <Text variant="bodyMedium" style={styles.emptyBody}>
            {filterTerm
              ? "Try a different search term."
              : "This media library does not have any results yet."}
          </Text>
        </Surface>
      }
    />
  );
}

type MediaLibraryItemCardProps = {
  isSelected: boolean;
  item: MediaItemWithNodeId;
  onToggleSelection: (itemId: string) => void;
};

const MediaLibraryItemCard = memo(function MediaLibraryItemCard({
  isSelected,
  item,
  onToggleSelection,
}: MediaLibraryItemCardProps) {
  const handleToggle = useCallback(() => {
    onToggleSelection(item.id);
  }, [item.id, onToggleSelection]);

  return (
    <Card
      mode="elevated"
      style={[styles.card, isSelected ? styles.selectedCard : null]}
      onPress={handleToggle}
    >
      <Card.Content style={styles.cardContent}>
        <View style={styles.itemHeader}>
          <View style={styles.itemText}>
            <Text variant="titleMedium" style={styles.itemTitle}>
              {item.name}
            </Text>
            <Text variant="bodyMedium" style={styles.itemSubtitle}>
              {buildItemSubtitle(item)}
            </Text>
          </View>
          <Checkbox
            status={isSelected ? "checked" : "unchecked"}
            onPress={handleToggle}
          />
        </View>
      </Card.Content>
    </Card>
  );
});

const ItemSeparator = memo(function ItemSeparator() {
  return <View style={styles.listSeparator} />;
});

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

function filterItem(filterTerm: string) {
  return (mediaItem: MediaItemWithNodeId): boolean => {
    const trimmedFilterTerm = filterTerm.trim();

    if (!trimmedFilterTerm) {
      return true;
    }

    const filterTermLower = trimmedFilterTerm.toLowerCase();
    const itemName = mediaItem.name.toLowerCase();

    if (itemName.includes(filterTermLower)) {
      return true;
    }

    if (mediaItem.metadata) {
      for (const val of Object.values(mediaItem.metadata)) {
        if (typeof val === "string") {
          const lowerVal = val.toLowerCase();

          if (lowerVal.includes(filterTermLower)) {
            return true;
          }
        }
      }
    }

    return false;
  };
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    paddingBottom: 24,
  },
  headerContent: {
    gap: 12,
    marginBottom: 12,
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
  summaryHint: {
    color: "#6b4f3a",
  },
  filterInputWrap: {
    justifyContent: "center",
  },
  filterInput: {
    paddingRight: 40,
  },
  clearButton: {
    alignItems: "center",
    height: 24,
    justifyContent: "center",
    position: "absolute",
    right: 16,
    top: 20,
    width: 24,
  },
  clearButtonText: {
    color: "#6b4f3a",
    fontSize: 16,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  listSeparator: {
    height: 12,
  },
  card: {
    backgroundColor: "#fff7ee",
  },
  selectedCard: {
    borderColor: "#b45309",
    borderWidth: 2,
  },
  cardContent: {
    gap: 6,
  },
  itemHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  itemText: {
    flex: 1,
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
