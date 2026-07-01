import { Tabs } from 'expo-router';

export default function RootLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#FF385C', 
        tabBarStyle: { backgroundColor: '#FFFFFF' },
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTitleStyle: { fontWeight: 'bold' },
        headerShown: false
      }}
    >
      <Tabs.Screen
        name="(tabs)/index"
        options={{
          title: 'Browse',
          headerTitle: 'Campus Closet',
        }}
      />
      <Tabs.Screen
        name="(tabs)/create"
        options={{
          title: 'List',
          headerTitle: 'List',
        }}
      />
      <Tabs.Screen
        name="(tabs)/orders"
        options={{
          title: 'Orders',
          headerTitle: 'Orders',
        }}
      />
      <Tabs.Screen
        name="(tabs)/profile"
        options={{
          title: 'Profile',
          headerTitle: 'Student Wallet & Setup',
        }}
      />
    </Tabs>
  );
}