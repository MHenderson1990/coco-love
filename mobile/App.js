import { ActivityIndicator, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import TabNavigator from './src/navigation/TabNavigator';
import AdminScreen from './src/screens/AdminScreen';
import AnnouncementsScreen from './src/screens/AnnouncementsScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import UpgradeScreen from './src/screens/UpgradeScreen';
import VideoPlayerScreen from './src/screens/VideoPlayerScreen';
import ManageVideosScreen from './src/screens/ManageVideosScreen';
import ManageAudioScreen from './src/screens/ManageAudioScreen';
import ManageAffirmationsScreen from './src/screens/ManageAffirmationsScreen';
import ThemedBackground from './src/components/ThemedBackground';
import RewardScreen from './src/screens/RewardScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import LoadingScreen from './src/screens/LoadingScreen';
import VideoSplash from './src/components/VideoSplash';
import * as SplashScreen from 'expo-splash-screen';
import SavedScreen from './src/screens/SavedScreen';
import { useFonts, Lora_400Regular, Lora_400Regular_Italic, Lora_700Bold } from '@expo-google-fonts/lora';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { PassionsConflict_400Regular } from '@expo-google-fonts/passions-conflict';
import { PlaywriteGBS_400Regular } from '@expo-google-fonts/playwrite-gb-s';
import { PlayfairDisplay_400Regular, PlayfairDisplay_500Medium, PlayfairDisplay_400Regular_Italic, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { Dongle_400Regular } from '@expo-google-fonts/dongle';
import EngagementScreen from './src/screens/EngagementScreen';
import { usePushToken } from './src/hooks/usePushToken';
import { useState } from 'react';
import MessageBankScreen from './src/screens/MessageBankScreen';
import MembersScreen from './src/screens/MembersScreen';
import useTimezoneSync from './src/hooks/useTimezoneSync';

let Stack = createNativeStackNavigator();
SplashScreen.preventAutoHideAsync().catch(() => {});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function Root() {
  let { user, loading } = useAuth();
  let { colors } = useTheme();
  let [fontsLoaded] = useFonts({
    Lora_400Regular, Lora_400Regular_Italic, Lora_700Bold,
    BebasNeue_400Regular,
    PassionsConflict_400Regular,
    PlaywriteGBS_400Regular,
    PlayfairDisplay_400Regular, PlayfairDisplay_500Medium, PlayfairDisplay_400Regular_Italic, PlayfairDisplay_700Bold,
    Dongle_400Regular,
  });
  
  let [splashDone, setSplashDone] = useState(false);

  usePushToken(user); // ← registers for push once the app is up
  useTimezoneSync(user);

  const ready = !loading && fontsLoaded;

  const app = (
    <ThemedBackground>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          {user ? (
            <>
              <Stack.Screen name="Main" component={TabNavigator} />
              <Stack.Screen name="Admin" component={AdminScreen} />
              <Stack.Screen name="Engagement" component={EngagementScreen} />
              <Stack.Screen name="Announcements" component={AnnouncementsScreen} />
              <Stack.Screen name="History" component={HistoryScreen} />
              <Stack.Screen name="Upgrade" component={UpgradeScreen} />
              <Stack.Screen name="VideoPlayer" component={VideoPlayerScreen} />
              <Stack.Screen name="MessageBank" component={MessageBankScreen} />
              <Stack.Screen name="Members" component={MembersScreen} />
              <Stack.Screen name="ManageVideos" component={ManageVideosScreen} />
              <Stack.Screen name="ManageAudio" component={ManageAudioScreen} />
              <Stack.Screen name="ManageAffirmations" component={ManageAffirmationsScreen} />
              <Stack.Screen name="Reward" component={RewardScreen} />
              <Stack.Screen name="Saved" component={SavedScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Signup" component={SignupScreen} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </ThemedBackground>
  );

  return (
    <View style={{ flex: 1 }}>
      {ready ? app : <LoadingScreen />}
      {!splashDone && (
        <VideoSplash
          onReady={() => SplashScreen.hideAsync().catch(() => {})}
          onDone={() => {
            SplashScreen.hideAsync().catch(() => {});
            setSplashDone(true);
          }}
        />
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <Root />
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}