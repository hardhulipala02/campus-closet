import { StyleSheet, Text, View } from 'react-native';

export default function OrdersScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>🔒 Escrow Vault Tracker</Text>
      <Text style={styles.subtitle}>Scan your peer-to-peer QR code at meetup to unlock funds.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAFA', padding: 20 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#222' },
  subtitle: { fontSize: 16, color: '#666', textAlign: 'center' },
});