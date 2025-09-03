import maleAvatar from "@/assets/avatars/male.png";
import dailyTips from "@/assets/data/farmer_daily_tips.json";
import { AppText } from "@/components/AppText";
import { HelloWave } from "@/components/HelloWave";
import { useAuth } from '@/contexts/AuthContext';
import {
  Feather,
  FontAwesome,
  Ionicons,
  MaterialCommunityIcons
} from "@expo/vector-icons";
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Animated,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions
} from "react-native";
import { useProfileQuery } from "../../components/profilehelper";

/* ----- constants ----- */
const STATUS_TOP = Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) + 8 : 16;
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

interface WeatherData {
  forecast: {
    date: string;
    temperature: {
      min: number;
      max: number;
    };
    description: string;
    humidity: number;
    wind: number;
  }[];
}

export default function WelcomeScreen() {
  const { data: user } = useProfileQuery();
  const { token } = useAuth();
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isLargeScreen = width > 768;

  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [currentTipIndex, setCurrentTipIndex] = useState(0);
  const [coords, setCoords] = useState<{ lat: number, lon: number } | null>(null);
  const [locationName, setLocationName] = useState('Your Location');
  const fadeAnim = useState(new Animated.Value(0))[0];

  // Fetch weather data
  const { data: weatherData } = useQuery<WeatherData>({
    queryKey: ['weather', coords?.lat, coords?.lon],
    queryFn: async () => {
      if (!token || !coords) return { forecast: [] };
      const response = await fetch(`${API_BASE}/api/weather/coordinates?lat=${coords.lat}&lon=${coords.lon}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.json();
    },
    enabled: !!coords,
  });

  // Get current weather
  const currentWeather = weatherData?.forecast?.[0] || {
    temperature: { min: 0, max: 0 },
    description: 'Sunny',
    humidity: 0,
    wind: 0
  };

  // Get location
  useEffect(() => {
    const getLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        const location = await Location.getCurrentPositionAsync({});
        setCoords({
          lat: location.coords.latitude,
          lon: location.coords.longitude
        });

        // Reverse geocode to get location name
        const geocode = await Location.reverseGeocodeAsync({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
        if (geocode[0]?.city) {
          setLocationName(geocode[0].city);
        }
      } catch (error) {
        console.warn('Error getting location:', error);
      }
    };

    getLocation();
  }, []);

  // Rotate through tips every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        setCurrentTipIndex((prev) => (prev + 1) % dailyTips.length);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }).start();
      });
    }, 10000);

    return () => clearInterval(interval);
  }, [fadeAnim]);

  useEffect(() => {
    if (!user) return;
    const resolvedAvatar = user.user.profilePhoto ? user.user.profilePhoto : null;
    setAvatarUri(resolvedAvatar);
    setFirstName(user.user.firstName ?? '');
    setLastName(user.user.lastName ?? '');
  }, [user]);

  const handleNextTip = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start(() => {
      setCurrentTipIndex((prev) => (prev + 1) % dailyTips.length);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    });
  };

  const handlePrevTip = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start(() => {
      setCurrentTipIndex((prev) => (prev - 1 + dailyTips.length) % dailyTips.length);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    });
  };

  // Get weather icon based on description
  const getWeatherIcon = (description: string) => {
    const desc = description.toLowerCase();
    if (desc.includes('rain')) return 'weather-rainy';
    if (desc.includes('cloud')) return 'weather-cloudy';
    if (desc.includes('sun') || desc.includes('clear')) return 'weather-sunny';
    return 'weather-partly-cloudy';
  };

  return (
    <SafeAreaView style={styles.screen}>
      <LinearGradient
        colors={['#f8fff8', '#e0f7e0']}
        style={styles.background}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.container,
            isLargeScreen && styles.containerWeb
          ]}
        >
          {/* ---------- Header Section ---------- */}
          <View style={[
            styles.headerRow,
            isLargeScreen && styles.headerRowWeb
          ]}>
            <View style={styles.avatarWrapper}>
              <Image
                source={avatarUri ? { uri: avatarUri } : maleAvatar}
                resizeMode="cover"
                style={styles.avatar}
              />
            </View>
            <View style={styles.greetingCol}>
              <AppText style={styles.welcome}>Welcome! <HelloWave /></AppText>
              <AppText style={styles.greeting}>
                {firstName} {lastName}
              </AppText>
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <AppText style={styles.statusText}>Active Farmer</AppText>
              </View>
            </View>
          </View>

          {/* ---------- Main Content Area ---------- */}
          <View style={[
            styles.contentArea,
            isLargeScreen && styles.contentAreaWeb
          ]}>
            {/* Left Column - Tips and Weather (on web) */}
            <View style={[
              styles.leftColumn,
               isLargeScreen && styles.leftColumnWeb
            ]}>
              {/* Daily Tip Card */}
              <View style={styles.tipCard}>
                <View style={styles.tipHeader}>
                  <MaterialCommunityIcons name="lightbulb-on" size={24} color="#FFD700" />
                  <AppText style={styles.tipTitle}>Daily Farming Tip</AppText>
                  <View style={styles.tipControls}>
                    <TouchableOpacity onPress={handlePrevTip}>
                      <Ionicons name="chevron-back" size={20} color="#2E7D32" />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleNextTip}>
                      <Ionicons name="chevron-forward" size={20} color="#2E7D32" />
                    </TouchableOpacity>
                  </View>
                </View>
                <Animated.View style={{ opacity: fadeAnim }}>
                  <AppText style={styles.tipBody}>
                    {dailyTips[currentTipIndex].body}
                  </AppText>
                </Animated.View>
              </View>

              {/* Weather Preview (only shown on web) */}
              {isWeb && (
                <View style={styles.weatherPreview}>
                  <View style={styles.weatherInfo}>
                    <MaterialCommunityIcons
                      name={getWeatherIcon(currentWeather.description)}
                      size={36}
                      color="#FFF"
                    />
                    <View>
                      <AppText style={styles.weatherTemp}>
                        {Math.round((currentWeather.temperature.max + currentWeather.temperature.min) / 2)}°C
                      </AppText>
                      <AppText style={styles.weatherLocation}>{locationName}</AppText>
                    </View>
                  </View>
                  <View style={styles.weatherForecast}>
                    {weatherData?.forecast?.slice(0, 5).map((day, i) => (
                      <View key={day.date} style={styles.forecastDay}>
                        <AppText style={styles.forecastDayText}>
                          {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </AppText>
                        <MaterialCommunityIcons
                          name={getWeatherIcon(day.description)}
                          size={20}
                          color="#FFF"
                        />
                        <AppText style={styles.forecastTemp}>
                          {Math.round(day.temperature.max)}°
                        </AppText>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>

            {/* Right Column - Quick Links */}
            <View style={[
              styles.rightColumn,
              isLargeScreen && styles.rightColumnWeb
            ]}>
              <AppText style={styles.section}>Quick Links</AppText>
              <View style={styles.grid}>
                {links.map((item) => (
                  <TouchableOpacity
                    key={item.title}
                    style={[
                      styles.card,
                      isLargeScreen && { width: '48%' }
                    ]}
                    onPress={() => router.push(item.path)}
                  >
                    <LinearGradient
                      colors={['#E8F5E9', '#C8E6C9']}
                      style={styles.cardIconContainer}
                    >
                      {item.icon}
                    </LinearGradient>
                    <AppText style={styles.cardTitle}>{item.title}</AppText>
                    <AppText style={styles.cardDesc}>{item.desc}</AppText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const links = [
  {
    title: "News",
    path: "/news",
    desc: "Latest agri news",
    icon: <Feather name="book-open" size={26} color="#2E7D32" />,
  },
  {
    title: "Weather",
    path: "/weather",
    desc: "Forecast & alerts",
    icon: (
      <MaterialCommunityIcons
        name="weather-partly-cloudy"
        size={26}
        color="#2E7D32"
      />
    ),
  },
  {
    title: "Farming Tips",
    path: "/tips",
    desc: "Daily tips & guides",
    icon: <MaterialCommunityIcons name="lightbulb" size={26} color="#2E7D32" />,
  },
  {
    title: "Task Manager",
    path: "/tasks",
    desc: "Your to‑dos",
    icon: <FontAwesome name="tasks" size={24} color="#2E7D32" />,
  },
  {
    title: "Forum",
    path: "/forum",
    desc: "Chat & forum",
    icon: <Feather name="users" size={26} color="#2E7D32" />,
  },
  {
    title: "Marketplace",
    path: "/marketplace",
    desc: "Buy & sell",
    icon: <Feather name="shopping-cart" size={26} color="#2E7D32" />,
  },
];

/* ----- Styles ----- */
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: STATUS_TOP
  },
  background: {
    flex: 1,
  },
  container: {
    padding: 12,
    paddingBottom: 100
  },
  containerWeb: {
    paddingHorizontal: 32,
    paddingVertical: 24,
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%'
  },

  /* Header */
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  headerRowWeb: {
    marginBottom: 32,
    padding: 24
  },
  avatarWrapper: {
    width: 70,
    height: 70,
    borderRadius: 35,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#E0E0E0',
    marginRight: 16
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  greetingCol: {
    flex: 1,
  },
  greeting: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1B5E20",
    marginTop: 4
  },
  welcome: {
    fontSize: 22,
    color: "#1B5E20",
    fontWeight: '600'
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start'
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
    marginRight: 6
  },
  statusText: {
    fontSize: 12,
    color: '#2E7D32'
  },

  /* Content Area */
  contentArea: {
    flex: 1,
    gap: 16,
  },
  contentAreaWeb: {
    flexDirection: 'row',
    alignItems: 'flex-start',
     gap: 24,
  },
  leftColumn: {
    // flex: 1,
    gap: 16,
  },
  leftColumnWeb: {
    flex: 0.4,
    marginRight: 24,
    position: 'sticky',
    top: 24,
    gap: 16,
  },
  rightColumn: {
    flex: 1,
    marginTop: 16,
  },
  rightColumnWeb: {
    flex: 0.6,
    marginTop: 0,
  },

  /* Tip Card */
  tipCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12
  },
  tipTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginLeft: 8,
    color: "#2E7D32",
    flex: 1
  },
  tipBody: {
    fontSize: 15,
    color: "#555",
    lineHeight: 22
  },
  tipControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },

  /* Weather Preview */
  weatherPreview: {
    backgroundColor: '#4CAF50',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  weatherInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16
  },
  weatherTemp: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFF',
    marginLeft: 16
  },
  weatherLocation: {
    fontSize: 14,
    color: '#E0F7FA',
    marginLeft: 16,
    marginTop: 4
  },
  weatherForecast: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 12
  },
  forecastDay: {
    alignItems: 'center'
  },
  forecastDayText: {
    color: '#FFF',
    fontSize: 12,
    marginBottom: 6
  },
  forecastTemp: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4
  },

  section: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
    color: "#1B5E20",
  },

  /* Grid */
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12
  },
  card: {
  width: '100%',
  backgroundColor: "#FFF",
  borderRadius: 12,
  padding: 12, 
  marginBottom: 12, 
  alignItems: "flex-start",
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 2,
},
  cardIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1B5E20",
  },
  cardDesc: {
    fontSize: 13,
    color: "#555",
    marginTop: 4,
    textAlign: 'left'
  },
});