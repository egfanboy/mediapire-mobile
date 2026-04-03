import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Surface, Text } from 'react-native-paper';

type MediaTypeSelectionScreenProps = {
  activeMediaType: string | null;
  errorMessage: string | null;
  mediaTypes: string[];
  onRetry: () => void | Promise<void>;
  onSelectMediaType: (mediaType: string) => void | Promise<void>;
};

export function MediaTypeSelectionScreen({
  activeMediaType,
  errorMessage,
  mediaTypes,
  onRetry,
  onSelectMediaType,
}: MediaTypeSelectionScreenProps) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text variant="headlineMedium" style={styles.title}>
        Choose a media library
      </Text>

      <Text variant="bodyLarge" style={styles.body}>
        Pick which Mediapire media type you want to browse on this device.
      </Text>

      {mediaTypes.length > 0 ? (
        <View style={styles.list}>
          {mediaTypes.map((mediaType) => (
            <Card
              key={mediaType}
              mode="elevated"
              style={styles.card}
              onPress={() => void onSelectMediaType(mediaType)}
            >
              <Card.Content style={styles.cardContent}>
                <Text variant="labelLarge" style={styles.cardLabel}>
                  Media type
                </Text>
                <Text variant="titleMedium" style={styles.cardValue}>
                  {mediaType}
                </Text>
                {activeMediaType === mediaType ? (
                  <Text variant="bodySmall" style={styles.cardHint}>
                    Last used on this device
                  </Text>
                ) : null}
              </Card.Content>
            </Card>
          ))}
        </View>
      ) : (
        <Surface style={styles.emptyState} elevation={0}>
          <Text variant="titleMedium" style={styles.emptyTitle}>
            No media libraries available
          </Text>
          <Text variant="bodyMedium" style={styles.emptyBody}>
            Mediapire did not return any configured media types from settings.
          </Text>
        </Surface>
      )}

      {errorMessage ? (
        <Text variant="bodyMedium" style={styles.errorText}>
          {errorMessage}
        </Text>
      ) : null}

      <Button mode="text" onPress={() => void onRetry()}>
        Retry
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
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
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: '#fff7ee',
  },
  cardContent: {
    gap: 6,
  },
  cardLabel: {
    color: '#8a3d12',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardValue: {
    color: '#2c1810',
  },
  cardHint: {
    color: '#6b4f3a',
  },
  emptyState: {
    borderRadius: 20,
    backgroundColor: '#f4e7d7',
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    color: '#2c1810',
  },
  emptyBody: {
    color: '#6b4f3a',
    lineHeight: 20,
  },
  errorText: {
    color: '#b42318',
  },
});
