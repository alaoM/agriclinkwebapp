import guidesJson from '@/assets/data/farmer_how_to_guides.json';
import logo from '@/assets/images/icon.png';
import { AppText } from '@/components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import {
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

const STATUS_TOP = Platform.OS === 'android'
  ? (StatusBar.currentHeight ?? 24) + 8
  : 16;

export default function GuideDetailScreen() {
  const { id } = useLocalSearchParams();
  const numericId = Number(id);

  const guide = useMemo(
    () => guidesJson.find((g) => g.id === numericId),
    [numericId]
  );

  if (!guide) {
    return (
      <SafeAreaView style={styles.centered}>
        <AppText style={styles.notFound}>Guide not found.</AppText>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <AppText style={styles.backText}>Go Back</AppText>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
  <SafeAreaView style={styles.screen}>
  {/* Gradient Header */}
  <LinearGradient
    colors={['#4BB543', '#2D823A']}
    style={styles.header}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
  >
    <TouchableOpacity style={styles.fab} onPress={() => router.back()}>
      <Ionicons name="arrow-back" size={24} color="#fff" />
    </TouchableOpacity>
    <Image source={logo} style={styles.headerIcon} />
    <AppText style={styles.headerTitle}>{guide.title}</AppText>
    <AppText style={styles.headerSubtitle}>
      {guide.summary}
    </AppText>
  </LinearGradient>

  <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
    {guide.steps.map((step, index) => (
      <View key={index} style={styles.card}>
        <Image source={logo} style={styles.cardImage} />
        <View style={{ flex: 1 }}>
          <AppText style={styles.cardTitle}>{`Step ${index + 1}`}</AppText>
          <AppText style={styles.cardText} numberOfLines={2}>{step}</AppText>
        </View>
      </View>
    ))}

    {guide.tips?.length > 0 && (
      <>
        <AppText style={styles.sectionHeading}>Pro Tips</AppText>
        {guide.tips.map((tip, idx) => (
          <View key={idx} style={styles.tipRow}>
            <Ionicons name="bulb" size={18} color="#4BB543" style={{ marginRight: 8 }} />
            <AppText style={styles.tipText}>{tip}</AppText>
          </View>
        ))}
      </>
    )}
  </ScrollView>
</SafeAreaView>

  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    paddingBottom: 60,
  },
  header: {
    paddingTop: STATUS_TOP + 40,
    paddingHorizontal: 24,
    paddingBottom: 36,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    alignItems: 'center',
    backgroundColor: '#4BB543',
  },
  headerIcon: {
    width: 60,
    height: 60,
    marginBottom: 12,
    borderRadius: 30,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 300,
  },
  fab: {
    position: 'absolute',
    top: STATUS_TOP + 12,
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#F8F8F8',
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
    alignItems: 'center',
  },
  cardImage: {
    width: 50,
    height: 50,
    borderRadius: 10,
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    marginBottom: 4,
  },
  cardText: {
    fontSize: 13,
    color: '#555',
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2D823A',
    marginVertical: 12,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F7EF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  tipText: {
    color: '#444',
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  notFound: { fontSize: 18, marginBottom: 20, color: '#222' },
  backBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#4BB543',
    borderRadius: 14,
  },
  backText: { color: '#fff', fontSize: 16 },
});

