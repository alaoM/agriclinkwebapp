// app/_layout.tsx
import toastConfig from '@/components/toast/toastConfig';
import { AuthProvider } from '@/contexts/AuthContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';

import { useEnforceStoreUpdate } from '@/components/useEnforceStoreUpdate';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

const queryClient = new QueryClient();


export default function RootLayout() {
  const isBlocked = useEnforceStoreUpdate(); 
  if (isBlocked) {
    return (
      <View style={styles.blockedContainer}>
        <Text style={styles.blockedText}>
          🚫 Your version of the app is outdated. Please update to continue using Agrilink.
        </Text>
      </View>
    );
  }  
  return (
  
    <QueryClientProvider client={queryClient}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <FontScaleProvider>
          
          <AuthProvider>
            <Stack screenOptions={{ headerShown: false }}>
              {/* Splash Screen */}
              <Stack.Screen
                name="(splash)"
                options={{ presentation: 'fullScreenModal' }}
              />

              {/* Auth Screens */}
              <Stack.Screen name="(auth)" />

              {/* Main (protected) area */}
              <Stack.Screen name="(main)" />

              {/* Stand‑alone screens */}
              <Stack.Screen
                name="profile-edit"
                options={{ headerShown: true, title: 'Edit Profile' }}
              />
              <Stack.Screen name="guide/[id]" />

              {/* Fallback */}
              <Stack.Screen name="+not-found" />
            </Stack>
            <Toast config={toastConfig} />
          </AuthProvider>
     
      </FontScaleProvider>
    </GestureHandlerRootView>
    </QueryClientProvider>
  
  );
}

const styles = StyleSheet.create({
  blockedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },
  blockedText: {
    fontSize: 18,
    color: '#d00',
    textAlign: 'center',
  },
});