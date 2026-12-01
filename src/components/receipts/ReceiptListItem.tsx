import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Icon, List, Text } from 'react-native-paper';

import { COLORS } from '@/constants/theme';
import type { ReceiptSummary } from '@/types/receipt';
import { formatDate } from '@/utils/date';
import { formatPrice } from '@/utils/price';

export type ReceiptListItemProps = {
  receipt: ReceiptSummary;
  onPress: () => void;
  onLongPress?: () => void;
  /** Ticked for deleting: the row is highlighted and the thumbnail turns into a check mark. */
  selected?: boolean;
};

/** A history row: thumbnail, date, item count, who paid and the total. */
export const ReceiptListItem = ({
  receipt,
  onPress,
  onLongPress,
  selected = false,
}: ReceiptListItemProps) => {
  const itemCountLabel = `${receipt.item_count} ${receipt.item_count === 1 ? 'item' : 'items'}`;
  const payerLabel = receipt.paid_by ? `paid by ${receipt.paid_by}` : 'no payer yet';

  return (
    <List.Item
      title={formatDate(receipt.created_at)}
      description={`${itemCountLabel} · ${payerLabel}`}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.card, selected && styles.selectedCard]}
      left={() => <Thumbnail imageUri={receipt.image_uri} selected={selected} />}
      right={() => (
        <Text variant="titleSmall" style={styles.total}>
          {formatPrice(receipt.items_total)}
        </Text>
      )}
    />
  );
};

/** The receipt photo, a placeholder without one, or a check mark while selected. */
const Thumbnail = ({ imageUri, selected }: { imageUri: string | null; selected: boolean }) => {
  if (selected) {
    return (
      <View testID="receipt-selected" style={[styles.thumbnail, styles.check]}>
        <Icon source="check" size={28} color={COLORS.onPrimary} />
      </View>
    );
  }
  if (!imageUri) {
    return (
      <View testID="receipt-thumbnail-placeholder" style={[styles.thumbnail, styles.placeholder]} />
    );
  }
  return (
    <Image
      testID="receipt-thumbnail"
      source={{ uri: imageUri }}
      style={styles.thumbnail}
      contentFit="cover"
    />
  );
};

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    paddingLeft: 8,
    paddingRight: 16,
  },
  thumbnail: { width: 48, height: 48, borderRadius: 8 },
  selectedCard: { backgroundColor: COLORS.surfaceVariant },
  placeholder: { backgroundColor: COLORS.surfaceVariant },
  check: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary },
  total: { alignSelf: 'center' },
});
