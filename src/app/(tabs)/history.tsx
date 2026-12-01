import { router } from 'expo-router';
import { Alert, SectionList, StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReceiptListItem } from '@/components/receipts/ReceiptListItem';
import { SCREEN_STYLES, TAB_BAR_PADDING } from '@/constants/layout';
import { COLORS } from '@/constants/theme';
import { useReceiptList } from '@/hooks/useReceiptList';

const HistoryScreen = () => {
  const { sections, selectedIds, selecting, toggleSelected, clearSelection, deleteSelected } =
    useReceiptList();

  const count = selectedIds.length;

  const confirmDelete = () => {
    Alert.alert(
      count === 1 ? 'Delete receipt?' : `Delete ${count} receipts?`,
      'This removes them with all their items and photos. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void deleteSelected() },
      ]
    );
  };

  return (
    <View style={SCREEN_STYLES.screen}>
      <SafeAreaView style={SCREEN_STYLES.content} edges={['top', 'left', 'right']}>
        {selecting ? (
          <View style={[styles.header, styles.selectionBar]}>
            <IconButton
              icon="close"
              onPress={clearSelection}
              accessibilityLabel="Cancel selection"
            />
            <Text variant="titleLarge" style={styles.selectionCount}>
              {`${count} selected`}
            </Text>
            <Button
              mode="text"
              icon="delete"
              textColor={COLORS.error}
              onPress={confirmDelete}
              accessibilityLabel="Delete selected receipts"
            >
              Delete
            </Button>
          </View>
        ) : (
          <View style={styles.header}>
            <Text variant="headlineLarge" style={styles.title}>
              History
            </Text>
          </View>
        )}
        <SectionList
          testID="receipt-list"
          sections={sections}
          extraData={selectedIds}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text variant="bodyLarge" style={styles.muted}>
              No receipts yet. Scan one first.
            </Text>
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text variant="titleMedium">{section.title}</Text>
              <Text variant="bodyMedium" style={styles.muted}>
                {section.summary}
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ReceiptListItem
              receipt={item}
              selected={selectedIds.includes(item.id)}
              onLongPress={() => toggleSelected(item.id)}
              onPress={() => {
                // While selecting, a tap ticks the receipt instead of opening it.
                if (selecting) {
                  toggleSelected(item.id);
                  return;
                }
                router.push({ pathname: '/receipt/[id]', params: { id: String(item.id) } });
              }}
            />
          )}
        />
      </SafeAreaView>
    </View>
  );
};

export default HistoryScreen;

const styles = StyleSheet.create({
  // Same height in both modes, so the list doesn't jump when selection starts or ends.
  header: { height: 72, justifyContent: 'center' },
  title: { paddingHorizontal: 24 },
  selectionBar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12 },
  selectionCount: { flex: 1 },
  list: { gap: 8, paddingHorizontal: 24, paddingBottom: TAB_BAR_PADDING },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 16,
  },
  muted: { color: COLORS.onSurfaceVariant },
});
