import { AppText } from '@/components/AppText';
import UniversalLottie from '@/components/UniveralLottie';
import { useAuth } from '@/contexts/AuthContext';
import { Feather } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
} from 'react-native';
import { RefreshControl } from 'react-native-gesture-handler';

const STATUS_TOP = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 16;
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;
const DEFAULT_CITY = 'Ilorin';

interface WeatherData {
  success: boolean;
  source: string;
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

interface DailyForecast {
  date: string;
  day: string;
  high: number;
  low: number;
  icon: string;
  description: string;
  humidity: number;
  wind: number;
}

interface WeatherUI {
  condition: 'Sunny' | 'Cloudy' | 'Rainy' | 'Snowy' | 'Stormy' | 'Foggy';
  tempC: number;
  humidity: number;
  wind: number;
  daily: DailyForecast[];
}

// Add this interface at the top of your file
interface LocationData {
  coords: {
    latitude: number;
    longitude: number;
    altitude: number | null;
    accuracy: number;
    altitudeAccuracy: number | null;
    heading: number | null;
    speed: number | null;
  };
  timestamp: number;
}

async function fetchWeatherByCoordinates(token: string, lat: number, lon: number): Promise<WeatherData> {
  if (!token || typeof lat !== 'number' || typeof lon !== 'number') {
    throw new Error('Invalid parameters');
  }

  const response = await fetch(`${API_BASE}/api/weather/coordinates?lat=${lat}&lon=${lon}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Failed to fetch weather data');
  const data = await response.json(); // ✅ Only read once
  return data
}

async function fetchWeatherByCity(token: string, city: string): Promise<WeatherData> {
  if (!token || !city) {
    throw new Error('Invalid parameters');
  }

  const response = await fetch(`${API_BASE}/api/weather?city=${encodeURIComponent(city)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json(); // ✅ Only read once


  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch weather data');
  }

  return data;
}


type WeatherCondition = 'Sunny' | 'Cloudy' | 'Rainy' | 'Snowy' | 'Stormy' | 'Foggy';
const getIcon = (description: string) => {
    const desc = description.toLowerCase();

    if (desc.includes('thunderstorm')) return '⛈️';
    if (desc.includes('rain')) return '🌧️';
    if (desc.includes('snow')) return '❄️';
    if (desc.includes('fog') || desc.includes('mist')) return '🌫️';
    if (desc.includes('cloud')) return '☁️';

    return '☀️'; // Default to sunny
  }
function mapApiToUI(api: WeatherData): WeatherUI | null {
  if (!api.forecast?.length) return null;

  const today = api.forecast[0];

  const getCondition = (desc: string): WeatherCondition => {
    desc = desc.toLowerCase();
    if (desc.includes('thunder')) return 'Stormy';
    if (desc.includes('rain') || desc.includes('drizzle')) return 'Rainy';
    if (desc.includes('snow') || desc.includes('sleet')) return 'Snowy';
    if (desc.includes('fog') || desc.includes('mist')) return 'Foggy';
    if (desc.includes('cloud')) return 'Cloudy';
    return 'Sunny';
  };

  
  const daily: DailyForecast[] = api.forecast.map((day, index) => {
    const date = new Date(day.date);
    const dayName = index === 0 ? 'Today' : index === 1 ? 'Tomorrow' :
      date.toLocaleDateString('en-US', { weekday: 'short' });

    return {
      date: day.date,
      day: dayName,
      high: Math.round(day.temperature.max),
      low: Math.round(day.temperature.min),
      icon: getIcon(day.description),
      description: day.description,
      humidity: day.humidity,
      wind: day.wind,
    };
  });

 

  return {
    condition: getCondition(today.description),
    tempC: Math.round((today.temperature.max + today.temperature.min) / 2),
    humidity: today.humidity,
    wind: today.wind,
    daily,
  };
}

 
const getWeatherIcon = (condition: WeatherCondition) => {
  switch (condition) {
    case 'Rainy': return 'cloud-rain';
    case 'Stormy': return 'cloud-lightning';
    case 'Snowy': return 'cloud-snow';
    case 'Foggy': return 'cloud';
    case 'Cloudy': return 'cloud';
    default: return 'unny';
  }
};

 

const getTheme = (condition: WeatherCondition) => {
  switch (condition) {
    case 'Rainy':
      return { 
        gradient: ['#4B79CF', '#4B79CF', '#283E51'],
        lottie: require('@/assets/lottie/rain.json'),
        icon: getWeatherIcon(condition)
      };
    case 'Stormy':
      return { 
        gradient: ['#0F2027', '#203A43', '#2C5364'],
        lottie: require('@/assets/lottie/thunder.json'),
        icon: getWeatherIcon(condition)
      };
    case 'Snowy':
      return { 
        gradient: ['#E6DADA', '#274046'],
        lottie: require('@/assets/lottie/snow.json'),
        icon: getWeatherIcon(condition)
      };
    case 'Foggy':
      return { 
        gradient: ['#606C88', '#3F4C6B'],
        lottie: require('@/assets/lottie/fog.json'),
        icon: getWeatherIcon(condition)
      };
    case 'Cloudy':
      return { 
        gradient: ['#757F9A', '#D7DDE8'],
        lottie: require('@/assets/lottie/cloudy.json'),
        icon: getWeatherIcon(condition)
      };
    default: // Sunny
      return { 
        gradient: ['#56CCF2', '#2F80ED'],
        lottie: require('@/assets/lottie/sunny.json'),
        icon: getWeatherIcon(condition)
      };
  }
};

 

export default function WeatherScreen() {
  const { token } = useAuth();
  const [city, setCity] = useState<string>(DEFAULT_CITY);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [currentDate] = useState(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchSuggestions, setSearchSuggestions] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ lat: number, lon: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);

  const { width } = useWindowDimensions();
    const isWeb = Platform.OS === 'web';
    const isLargeScreen = width > 768;

  // Update your useQuery function
  const { data: api, isLoading, error, refetch } = useQuery<WeatherData, Error>({
    queryKey: ['weather', coords?.lat, coords?.lon, city],
    queryFn: async () => {
      if (!token) {
        throw new Error('Authentication token is missing');
      }
      try {
        if (coords) {
          return await fetchWeatherByCoordinates(token, coords.lat, coords.lon);

        } else {
          return await fetchWeatherByCity(token, city);
        }
      } catch (err) {
        // console.log('Error fetching weather data:', err);
        throw new Error(err instanceof Error ? err.message : 'Failed to fetch weather data');
      }
    },
    staleTime: 1000 * 60 * 30,
  });

  const data = useMemo(() => api ? mapApiToUI(api) : null, [api]);
  const theme = useMemo(() => getTheme(data?.condition ?? 'Sunny'), [data]); 


  useEffect(() => {
    getLocationCity();
  }, []);

  const getLocationCity = async () => {
    setIsGeocoding(true);
    setLocationError(null);

    try {
      const networkState = await NetInfo.fetch();
      if (!networkState.isConnected) {
        throw new Error('No internet connection');
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Location permission denied');
      }

      // Add timeout for location request
      /*     const locationPromise = Location.getCurrentPositionAsync({});
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Location request timed out')), GEOLOCATION_TIMEOUT));
     */
      const location = await Location.getCurrentPositionAsync({}) as LocationData;

      setCoords({
        lat: location.coords.latitude,
        lon: location.coords.longitude
      });

      try {
        const geocode = await Location.reverseGeocodeAsync({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });

        if (geocode[0]?.city) {
          setCity(geocode[0].city);
        } else if (geocode[0]?.region) {
          setCity(geocode[0].region); // Fallback to region
        } else {
          setLocationError('Could not determine city name');
          setCity(`${location.coords.latitude.toFixed(2)}, ${location.coords.longitude.toFixed(2)}`);
        }
      } catch (geocodeError) {
        console.warn('Reverse geocoding failed:', geocodeError);
        setLocationError('Location service unavailable - using coordinates');
      }
    } catch (err: any) {
      // console.warn('Location error:', err);
      setLocationError(err.message);
      setCity(DEFAULT_CITY);
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await getLocationCity();
      await refetch();
    } finally {
      setIsRefreshing(false);
    }
  };

  const getSearchSuggestions = async (query: string) => {
    if (query.length < 2) return [];
    const mockCities = ['Ibadan', 'Lagos', 'Abuja', 'Kano', 'Port Harcourt', 'Enugu', 'Abeokuta'];
    return mockCities.filter(c => c.toLowerCase().includes(query.toLowerCase()));
  };

  useEffect(() => {
    const loadSuggestions = async () => {
      const suggestions = await getSearchSuggestions(searchQuery);
      setSearchSuggestions(suggestions);
    };

    if (searchQuery) {
      loadSuggestions();
    } else {
      setSearchSuggestions([]);
    }
  }, [searchQuery]);

  const handleSearchSubmit = () => {
    if (searchQuery.trim()) {
      setCity(searchQuery.trim());
      setCoords(null);
      setSearchQuery('');
      setIsSearching(false);
      setLocationError(null);
    }
  };

  const handleSuggestionPress = (suggestion: string) => {
    setCity(suggestion);
    setSearchQuery('');
    setIsSearching(false);
    setLocationError(null);
  };

  if (isLoading && !api) {
    return (
      <SafeAreaView style={[styles.flex1, { backgroundColor: '#fff' }]}>
        <View style={styles.loadingContainer}>
          <UniversalLottie
            animationData={require('@/assets/lottie/weather-loading.json')}
            autoPlay
            loop
            style={styles.loadingAnimation}
          />
          <AppText style={styles.loadingText}>Fetching weather data...</AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (isGeocoding) {
    return (
      <SafeAreaView style={[styles.flex1, { backgroundColor: '#fff' }]}>
        <View style={styles.loadingContainer}>
          <UniversalLottie
            animationData={require('@/assets/lottie/weather-loading.json')}
            autoPlay
            loop
            style={styles.loadingAnimation}
          />
          <AppText style={styles.loadingText}>Determining your location...</AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (error && !data) {
    return (
      <SafeAreaView style={[styles.flex1, { backgroundColor: '#FF6B6B' }]}>
        <View style={styles.errorContainer}>
          <Feather name="alert-triangle" size={48} color="#FFF" />
          <AppText style={styles.errorText}>{error.message}</AppText>
          <AppText style={styles.errorSubtext}>Failed to load weather data</AppText>
          <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
            <AppText style={styles.retryText}>Try Again</AppText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!data) {
    return (
      <SafeAreaView style={[styles.flex1, { backgroundColor: '#FF6B6B' }]}>
        <View style={styles.errorContainer}>
          <Feather name="alert-triangle" size={48} color="#FFF" />
          <AppText style={styles.errorText}>Weather data unavailable</AppText>
          <AppText style={styles.errorSubtext}>No forecast data was returned</AppText>
          <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
            <AppText style={styles.retryText}>Try Again</AppText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.flex1}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={theme.gradient}
        style={styles.flex1}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.dateContainer}>
            <Feather name="calendar" size={18} color="#FFF" />
            <AppText style={styles.dateText}>
              {currentDate.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric'
              })}
            </AppText>
          </View>

          {isSearching ? (
            <View style={styles.searchContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Search city..."
                placeholderTextColor="rgba(255,255,255,0.7)"
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearchSubmit}
                autoFocus
              />
              <TouchableOpacity onPress={() => setIsSearching(false)}>
                <Feather name="x" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.locationContainer}
              onPress={() => setIsSearching(true)}
              disabled={isGeocoding}
            >
              <Feather name="map-pin" size={16} color="#FFF" />
              {isGeocoding ? (
                <ActivityIndicator size="small" color="#FFF" style={{ marginHorizontal: 8 }} />
              ) : (
                <>
                  <AppText style={styles.locationText}>{city}</AppText>
                  <Feather name="search" size={16} color="#FFF" style={styles.searchIcon} />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {locationError && (
          <View style={styles.locationErrorContainer}>
            <AppText style={styles.locationErrorText}>{locationError}</AppText>
          </View>
        )}

        {/* Search Suggestions */}
        {isSearching && searchSuggestions.length > 0 && (
          <View style={styles.suggestionsContainer}>
            <FlatList
              data={searchSuggestions}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.suggestionItem}
                  onPress={() => handleSuggestionPress(item)}
                >
                  <AppText style={styles.suggestionText}>{item}</AppText>
                </TouchableOpacity>
              )}
              keyboardShouldPersistTaps="always"
            />
          </View>
        )}

        <ScrollView
          contentContainerStyle={[styles.scrollContent,             isLargeScreen && styles.containerWeb]}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#FFF"
            />
          }
        >
          {/* Current Weather */}
          <View style={styles.currentWeather}>
            <UniversalLottie
              animationData={theme.lottie}
              autoPlay
              loop
              style={styles.weatherAnimation}
            />
            <AppText style={styles.temperature}>{data.tempC}°C</AppText>
            <View style={styles.weatherCondition}>
              
           <>{console.log(theme.icon)}</>
              <Feather name={theme.icon} size={24} color="#FFF" />
              <AppText style={styles.conditionText}>{data.condition}</AppText>
            </View>
          </View>

          {/* Weather Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Feather name="droplet" size={20} color="#FFF" />
              <AppText style={styles.statValue}>{data.humidity}%</AppText>
              <AppText style={styles.statLabel}>Humidity</AppText>
            </View>

            <View style={styles.statItem}>
              <Feather name="wind" size={20} color="#FFF" />
              <AppText style={styles.statValue}>{data.wind} km/h</AppText>
              <AppText style={styles.statLabel}>Wind</AppText>
            </View>

            <View style={styles.statItem}>
              <Feather name="compass" size={20} color="#FFF" />
              <AppText style={styles.statValue}>NE</AppText>
              <AppText style={styles.statLabel}>Direction</AppText>
            </View>
          </View>

          {/* Daily Forecast */}
          <View style={styles.forecastContainer}>
            <AppText style={styles.sectionTitle}>Daily Forecast</AppText>

            {data.daily.map((day, index) => (
              <View key={index} style={styles.forecastItem}>
                <AppText style={styles.forecastDay}>{day.day}</AppText>
                <AppText style={styles.forecastIcon}>{day.icon}</AppText>
                <AppText style={styles.forecastTemp}>
                  {day.high}° <AppText style={styles.forecastTempLow}>{day.low}°</AppText>
                </AppText>
              </View>
            ))}
          </View>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingAnimation: {
    width: 500,
    height: 500,
  },
  loadingText: {
    color: '#000',
    fontSize: 18,
    marginTop: 20,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    color: '#FFF',
    fontSize: 18,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorSubtext: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    marginBottom: 24,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFF',
    fontWeight: '600',
  },
  containerWeb: {
    paddingHorizontal: 32,
    paddingVertical: 24,
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: STATUS_TOP,
    paddingBottom: 16,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    color: '#FFF',
    fontSize: 16,
    marginLeft: 8,
    fontWeight: '500',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    minWidth: 120,
  },
  locationText: {
    color: '#FFF',
    fontSize: 14,
    marginLeft: 6,
  },
  locationErrorContainer: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    padding: 8,
    marginHorizontal: 20,
    borderRadius: 8,
    marginTop: -8,
    marginBottom: 8,
  },
  locationErrorText: {
    color: '#FFF',
    fontSize: 12,
    textAlign: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  currentWeather: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
  },
  weatherAnimation: {
    width: 180,
    height: 180,
  },
  temperature: {
    fontSize: 72,
    fontWeight: '200',
    color: '#FFF',
    marginTop: -30,
  },
  weatherCondition: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  conditionText: {
    color: '#FFF',
    fontSize: 20,
    marginLeft: 8,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 20,
    marginBottom: 30,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    padding: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '600',
    marginVertical: 4,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
  },
  forecastContainer: {
    marginHorizontal: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    padding: 16,
  },
  sectionTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  forecastItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.3)',
  },
  forecastDay: {
    color: '#FFF',
    fontSize: 16,
    flex: 1,
  },
  forecastIcon: {
    fontSize: 24,
    width: 40,
    textAlign: 'center',
  },
  forecastTemp: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    width: 80,
    textAlign: 'right',
  },
  forecastTempLow: {
    color: 'rgba(255,255,255,0.7)',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flex: 1,
    maxWidth: '70%',
  },
  searchInput: {
    color: '#FFF',
    fontSize: 14,
    flex: 1,
    paddingVertical: 0,
  },
  searchIcon: {
    marginLeft: 8,
  },
  suggestionsContainer: {
    position: 'absolute',
    top: STATUS_TOP + 50,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    maxHeight: 200,
    width: '70%',
    zIndex: 100,
  },
  suggestionItem: {
    padding: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.2)',
  },
  suggestionText: {
    color: '#FFF',
  },
}); 