import { Alert, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BalanceCard } from '@/components/receipts/BalanceCard';
import { SCREEN_STYLES, TAB_BAR_PADDING } from '@/constants/layout';
import { COLORS } from '@/constants/theme';
import { useOpenBalance } from '@/hooks/useOpenBalance';
import { describeNet } from '@/utils/balance';

const ScanScreen = () => {
  const { busy, scan, balance, openSince, settle } = useOpenBalance();

  const confirmSettle = () => {
    Alert.alert('Settle up?', `${describeNet(balance.net)}. This closes every open receipt.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Settle up', onPress: () => void settle() },
    ]);
  };

  return (
    <View style={SCREEN_STYLES.screen}>
      <SafeAreaView testID="scan-content" style={[SCREEN_STYLES.content, styles.content]}>
        <BalanceCard balance={balance} openSince={openSince} onSettle={confirmSettle} />

        <View style={styles.intro}>
          <Text variant="headlineLarge" style={styles.center}>
            Scan a receipt
          </Text>
          <Text variant="bodyLarge" style={[styles.center, styles.muted]}>
            Scan a receipt with the camera, or pick a photo of one, to get a list of its items and
            prices. For best results, lay it flat in good light.
          </Text>
        </View>

        {busy ? (
          <View style={styles.busy}>
            <ActivityIndicator size="large" />
            <Text variant="bodyLarge" style={styles.muted}>
              Reading receipt…
            </Text>
          </View>
        ) : (
          <View style={styles.actions}>
            {/* Labelled explicitly so the scan icon glyph isn't part of the button's name. */}
            <Button
              mode="contained"
              icon="line-scan"
              onPress={scan}
              accessibilityLabel="Scan receipt"
            >
              Scan receipt
            </Button>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
};

export default ScanScreen;

const styles = StyleSheet.create({
  content: { gap: 24, paddingHorizontal: 24, paddingBottom: TAB_BAR_PADDING },
  // 24 from the content gap plus 16 leaves 40 between the balance card and the intro.
  intro: { marginTop: 16, gap: 16 },
  center: { textAlign: 'center' },
  muted: { color: COLORS.onSurfaceVariant },
  busy: { alignItems: 'center', gap: 16, paddingVertical: 24 },
  actions: { gap: 16 },
});
