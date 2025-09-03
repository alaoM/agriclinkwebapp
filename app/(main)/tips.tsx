import tipsJson from '@/assets/data/farmer_daily_tips.json';
import guidesJson from '@/assets/data/farmer_how_to_guides.json';
import logo from '@/assets/images/icon.png';
import { AppText } from '@/components/AppText';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';

// Types
interface Tip {
  id: string;
  title: string;
  body: string;
}

interface Guide {
  id: string;
  title: string;
  summary: string;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STATUS_TOP = Platform.OS === 'android' 
  ? (StatusBar.currentHeight ?? 24) + 8 
  : 16;
const TIP_CARD_WIDTH = SCREEN_WIDTH - 80; // 40px padding on each side
const AUTO_SCROLL_INTERVAL = 10000; // 10 seconds

const TipCard = ({ tip, style }: { tip: Tip; style?: any }) => (
  <Animated.View style={[styles.tipCard, style]}>
    <View style={styles.tipContent}>
      <View style={styles.tipIcon}>
        <AppText style={styles.tipIconText}>💡</AppText>
      </View>
      <View style={styles.tipText}>
        <AppText style={styles.tipTitle}>{tip.title}</AppText>
        <AppText style={styles.tipDescription}>{tip.body}</AppText>
      </View>
    </View>
  </Animated.View>
);

export default function TipsScreen() {
  const tipsToday = useMemo(() => getDailySelection(tipsJson, 5), []);
  const guidesToday = useMemo(() => getDailySelection(guidesJson, 10), []);
  const [activeTipIndex, setActiveTipIndex] = useState(0);
  const tipsRef = useRef<FlatList>(null);
  const autoScrollTimer = useRef<NodeJS.Timeout>();

  // Auto-scroll functionality
  useEffect(() => {
    const scrollToNext = () => {
      const nextIndex = (activeTipIndex + 1) % tipsToday.length;
      setActiveTipIndex(nextIndex);
      tipsRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true
      });
    };

    autoScrollTimer.current = setInterval(scrollToNext, AUTO_SCROLL_INTERVAL);
    
    return () => {
      if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
    };
  }, [activeTipIndex, tipsToday.length]);

  const handleManualScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const contentOffset = event.nativeEvent.contentOffset.x;
    const newIndex = Math.round(contentOffset / TIP_CARD_WIDTH);
    
    if (newIndex !== activeTipIndex) {
      setActiveTipIndex(newIndex);
      if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
      autoScrollTimer.current = setInterval(() => {
        const nextIndex = (newIndex + 1) % tipsToday.length;
        setActiveTipIndex(nextIndex);
        tipsRef.current?.scrollToIndex({
          index: nextIndex,
          animated: true
        });
      }, AUTO_SCROLL_INTERVAL);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView 
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <AppText style={styles.headerTitle}>Daily Insights</AppText>
        </View>

        {/* Horizontal Tips Carousel */}
        <View style={styles.section}>
          <AppText style={styles.sectionTitle}>Today's Tips</AppText>
          <FlatList
            ref={tipsRef}
            data={tipsToday}
            renderItem={({ item }) => <TipCard tip={item} />}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            snapToInterval={TIP_CARD_WIDTH + 20}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tipsContainer}
            onMomentumScrollEnd={handleManualScroll}
          />
          {/* Pagination indicators */}
          <View style={styles.pagination}>
            {tipsToday.map((_, index) => (
              <View 
                key={index} 
                style={[
                  styles.paginationDot,
                  index === activeTipIndex && styles.paginationDotActive
                ]} 
              />
            ))}
          </View>
        </View>

        {/* Vertical Guides List */}
        <View style={styles.section}>
          <AppText style={styles.sectionTitle}>How-To Guides</AppText>
          {guidesToday.map((guide: Guide, index: number) => (
            <TouchableOpacity 
              key={guide.id}
              activeOpacity={0.8}
              onPress={() => router.push(`/guide/${guide.id}`)}
            >
              <View style={[styles.guideCard, index === guidesToday.length - 1 && { marginBottom: 0 }]}>
                <View style={styles.guideContent}>
                  <Image 
                    source={logo} 
                    style={styles.guideImage} 
                  />
                  <View style={styles.guideText}>
                    <AppText style={styles.guideTitle}>{guide.title}</AppText>
                    <AppText style={styles.guideSubtitle}>{guide.summary}</AppText>
                  </View>
                </View>
                <View style={styles.guideFooter}>
                  <AppText style={styles.guideAction}>View Guide →</AppText>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scroll: {
    paddingTop: STATUS_TOP,
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  section: {
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 16,
    paddingLeft: 8,
  },
  tipsContainer: {
    paddingHorizontal: 20,
  },
  tipCard: {
    width: SCREEN_WIDTH - 80,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    marginRight: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
   shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  tipContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tipIcon: {
    backgroundColor: 'rgba(75, 181, 67, 0.1)',
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  tipIconText: {
    fontSize: 20,
  },
  tipText: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 6,
  },
  tipDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: '#666',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ccc',
    marginHorizontal: 4,
  },
  paginationDotActive: {
    backgroundColor: '#4bb543',
    width: 18,
  },
  guideCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
     shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  guideContent: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  guideImage: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#f0f0f0',
    marginRight: 16,
  },
  guideText: {
    flex: 1,
  },
  guideTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  guideSubtitle: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  guideFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  guideAction: {
    color: '#4bb543',
    fontWeight: '500',
    fontSize: 14,
  },
});

function getDailySelection<T>(array: T[], count: number): T[] {
  const today = new Date();
  const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  let value = seed;
  const random = () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
  const clone = array.slice();
  for (let i = clone.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [clone[i], clone[j]] = [clone[j], clone[i]];
  }
  return clone.slice(0, count);
}