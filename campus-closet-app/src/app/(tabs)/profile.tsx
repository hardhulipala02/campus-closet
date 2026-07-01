import { StyleSheet, Text, View } from 'react-native';

export default function ProfileScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>🎓 Student Wallet</Text>
      <Text style={styles.subtitle}>Verify your .edu email and link your bank payout routing.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAFAFA', padding: 20 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#222' },
  subtitle: { fontSize: 16, color: '#666', textAlign: 'center' },
});