import { AppText } from '@/components/AppText';
import PriceHistoryChart from '@/components/PriceHistoryChart';
import { useAuth } from '@/contexts/AuthContext';
import { Feather } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View
} from 'react-native';


// Status bar height adjustment for Android
const STATUS_TOP = Platform.OS === 'android'
  ? (StatusBar.currentHeight ?? 24) + 8
  : 16;



interface MarketItem {
  id: string;
  commodity: string;
  date: string;
  price: number;
  unit: string;
  priceChange?: number;
  image: string;
  category: string;
}

interface PriceHistoryItem {
  _id: string;
  commodity: string;
  date: string;
  price: number;
}

interface ApiResponse {
  success: boolean;
  range: string;
  count: number;
  data: PriceHistoryItem[];
}

const COMMODITIES = [
  'Brown beans',
  'Garri',
  'Imported rice',
  'Local rice',
  'Maize white',
  'Maize yellow',
  'Sorghum',
  'Soyabeans',
  'White beans',
  'Yam'
];

const TIME_RANGES = ['1w', '1m', '3m'];

// API service functions
const API_BASE = `${process.env.EXPO_PUBLIC_API_BASE}`;

async function fetchMarketPrices(token: string, commodity: string, range: string = '1w'): Promise<MarketItem[]> {
   
  const response = await fetch(`${API_BASE}/api/market-price/search?commodity=${encodeURIComponent(commodity)}&range=${range}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch market data');
  }

  const result: ApiResponse = await response.json();

 

  if (!result.success || !result.data || result.data.length === 0) {
    return [];
  }

  // Calculate price change between first and last item in the range
  const priceChange = result.data.length > 1
    ? ((result.data[0].price - result.data[result.data.length - 1].price) /
      result.data[result.data.length - 1].price) * 100
    : 0;

  // Transform API data to MarketItem format
  return result.data.map((item, index) => ({
    id: item._id,
    commodity: item.commodity,
    date: new Date(item.date).toLocaleDateString(),
    price: item.price,
    unit: 'kg',
    priceChange: index === 0 ? priceChange : undefined,
    image: getCommodityImage(item.commodity),
    category: getCommodityCategory(item.commodity)
  }));
}

function getCommodityImage(commodity: string): any {
  const images: Record<string, any> = {
    'Brown beans': require('@/assets/commodities/brown_beans.jpg'),
    'Garri': require('@/assets/commodities/garri.jpeg'),
    'Imported rice': require('@/assets/commodities/foreign_rice.jpeg'),
    'Local rice': require('@/assets/commodities/local_rice.jpg'),
    'Maize white': require('@/assets/commodities/white_corn.jpg'),
    'Maize yellow': require('@/assets/commodities/maize_yellow.jpg'),
    'Sorghum': require('@/assets/commodities/sorghum.jpg'),
    'Soyabeans': require('@/assets/commodities/soyabeans.jpg'),
    'White beans': require('@/assets/commodities/white_beans.jpg'),
    'Yam': require('@/assets/commodities/yam.jpg'),
  };

  // Return the image if found, otherwise return a placeholder
  return images[commodity] || require('@/assets/images/adaptive-icon.png');
}
function getCommodityCategory(commodity: string): string {
  const categories: Record<string, string> = {
    'Brown beans': 'Legumes',
    'Garri': 'Tubers',
    'Imported rice': 'Grains',
    'Local rice': 'Grains',
    'Maize white': 'Grains',
    'Maize yellow': 'Grains',
    'Sorghum': 'Grains',
    'Soyabeans': 'Legumes',
    'White beans': 'Legumes',
    'Yam': 'Tubers'
  };
  return categories[commodity] || 'Grains';
}


// Status bar height adjustment for Android
 
// Color palette
const COLORS = {
  primary: '#4CAF50',
  primaryLight: '#E8F5E9',
  primaryDark: '#388E3C',
  background: '#FFFFFF',
  text: '#2C3E50',
  textLight: '#7F8C8D',
  error: '#F44336',
  success: '#4CAF50',
  warning: '#FFC107',
  cardBackground: '#FFFFFF',
  border: '#E0E0E0',
};

// Modern shadow styles
const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
};

// ... (keep all your existing interfaces and constants)

export default function MarketplaceScreen() {
   const { token } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedCommodity, setSelectedCommodity] = useState<string>('Soyabeans');
  const [selectedRange, setSelectedRange] = useState<string>('1w');
  const [scrollY] = useState(new Animated.Value(0));
  const [selectedItem, setSelectedItem] = useState<MarketItem | null>(null);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
 const { width } = useWindowDimensions();
    const isWeb = Platform.OS === 'web';
    const isLargeScreen = width > 768;
  const {
    data: marketData = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching
  } = useQuery({
    queryKey: ['marketPrices', selectedCommodity, selectedRange],
    queryFn: () => fetchMarketPrices(token, selectedCommodity, selectedRange),
    enabled: !!token, // Only fetch if token exists
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  
  const onRefresh = async () => {
    await refetch();
  };

  // Get latest price for each commodity (first item in the array is latest)
  const latestPrices = useMemo(() => {
    return marketData.filter((item, index, array) => {
      return index === 0 || item.commodity !== array[index - 1].commodity;
    });
  }, [marketData]);

  // Filter market data based on search query and selected category
  const filteredMarketData = useMemo(() => {
    return latestPrices.filter(item => {
      const matchesSearch = item.commodity.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory ? item.category === selectedCategory : true;
      return matchesSearch && matchesCategory;
    });
  }, [latestPrices, searchQuery, selectedCategory]);

  // Calculate header opacity based on scroll position
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [0, 1],
    extrapolate: 'clamp'
  });

  const handleViewDetails = (item: MarketItem) => {
    const commodityPrices = marketData.filter(i => i.commodity === item.commodity);
    setSelectedItem({ ...item, priceChange: commodityPrices[0].priceChange });
    setDetailsModalVisible(true);
  };

  const handleCloseDetails = () => {
    setDetailsModalVisible(false);
    setTimeout(() => setSelectedItem(null), 300);
  };

   if (isLoading && marketData.length === 0) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <AppText style={styles.loadingText}>Loading market data...</AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (isError) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.errorContainer}>
          <Feather name="alert-triangle" size={48} color="#F44336" />
          <AppText style={styles.errorText}>
            {error instanceof Error ? error.message : 'Failed to load market data'}
          </AppText>
          <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
            <AppText style={styles.retryText}>Try Again</AppText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.screen}>
      <Animated.View
        style={[styles.stickyHeaderBg, { opacity: headerOpacity }]}
        pointerEvents="none"
      />

      <ScrollView
        contentContainerStyle={styles.scroll }
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
      >
        {/* Modern Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <AppText style={styles.heading}>Market Prices</AppText>
            <AppText style={styles.subheading}>Track agricultural commodity prices in real-time</AppText>
          </View>
          <View style={styles.headerDecoration} />
        </View>

        {/* Commodity Picker - Modern Tabs */}
        <View style={[styles.section,  isLargeScreen && styles.containerWeb]}>
          <AppText style={styles.sectionTitle}>Select Commodity</AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.commodityFilters}
          >
            {COMMODITIES.map(commodity => (
              <TouchableOpacity
                key={commodity}
                style={[
                  styles.commodityTab,
                  selectedCommodity === commodity && styles.activeCommodityTab
                ]}
                onPress={() => setSelectedCommodity(commodity)}
              >
                <AppText style={[
                  styles.commodityTabText,
                  selectedCommodity === commodity && styles.activeCommodityTabText
                ]}>
                  {commodity}
                </AppText>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Search Bar */}
        {/* <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search products..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View> */}

        {/* Category Filters */}
     {/*    <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryFilters}
        >
          <TouchableOpacity
            style={[styles.categoryChip, !selectedCategory && styles.activeCategoryChip]}
            onPress={() => setSelectedCategory(null)}
          >
            <AppText style={[styles.categoryChipText, !selectedCategory && styles.activeCategoryChipText]}>All</AppText>
          </TouchableOpacity>
          {['Grains', 'Legumes', 'Tubers'].map(category => (
            <TouchableOpacity
              key={category}
              style={[styles.categoryChip, selectedCategory === category && styles.activeCategoryChip]}
              onPress={() => setSelectedCategory(category)}
            >
              <AppText style={[styles.categoryChipText, selectedCategory === category && styles.activeCategoryChipText]}>{category}</AppText>
            </TouchableOpacity>
          ))}
        </ScrollView> */}

        {/* Time Range Picker - Segmented Control */}
        <View style={[styles.section,  isLargeScreen && styles.containerWeb]}>
          <AppText style={styles.sectionTitle}>Time Range</AppText>
          <View style={styles.rangeContainer}>
            {TIME_RANGES.map(range => (
              <TouchableOpacity
                key={range}
                style={[
                  styles.rangeOption,
                  selectedRange === range && styles.activeRangeOption
                ]}
                onPress={() => setSelectedRange(range)}
              >
                <AppText style={[
                  styles.rangeOptionText,
                  selectedRange === range && styles.activeRangeOptionText
                ]}>
                  {range}
                </AppText>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Market Price Cards - Modern Design */}
        <View style={[styles.section, ,  isLargeScreen && styles.containerWeb]}>
          <AppText style={styles.sectionTitle}>Current Prices</AppText>
          <View style={styles.marketItemsContainer}>
            {filteredMarketData.length > 0 ? (
              filteredMarketData.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.marketItemCard}
                  onPress={() => handleViewDetails(item)}
                >
                  <View style={styles.marketItemHeader}>
                    <Image
                      source={typeof item.image === 'number' ? item.image : { uri: item.image }}
                      style={styles.marketItemImage}
                      defaultSource={require('@/assets/images/adaptive-icon.png')}
                    />
                    <View style={styles.marketItemInfo}>
                      <AppText style={styles.marketItemName}>{item.commodity}</AppText>
                      <View style={[
                        styles.categoryTag,
                        styles[`${item.category.toLowerCase()}Tag` as keyof typeof styles]
                      ]}>
                        <AppText style={styles.categoryTagText}>{item.category}</AppText>
                      </View>
                    </View>
                    <View style={styles.priceBadge}>
                      <AppText style={styles.priceBadgeText}>₦{item.price.toFixed(2)}</AppText>
                      <AppText style={styles.priceBadgeUnit}>/{item.unit}</AppText>
                    </View>
                  </View>

                  {item.priceChange !== undefined && (
                    <View style={styles.priceChangeBadge}>
                      <Feather
                        name={item.priceChange > 0 ? 'trending-up' : item.priceChange < 0 ? 'trending-down' : 'minus'}
                        size={16}
                        color={item.priceChange > 0 ? COLORS.success : item.priceChange < 0 ? COLORS.error : COLORS.textLight}
                      />
                      <AppText
                        style={[
                          styles.priceChangeBadgeText,
                          item.priceChange > 0 ? styles.priceIncrease :
                            item.priceChange < 0 ? styles.priceDecrease :
                              styles.priceUnchanged
                        ]}
                      >
                        {item.priceChange > 0 ? '+' : ''}{item.priceChange.toFixed(2)}%
                      </AppText>
                    </View>
                  )}
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.noResultsContainer}>
                <Feather name="package" size={48} color={COLORS.textLight} />
                <AppText style={styles.noResultsText}>No products found</AppText>
                <AppText style={styles.noResultsSubtext}>Try selecting a different commodity</AppText>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modern Modal */}
      {detailsModalVisible && selectedItem && (
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={handleCloseDetails}
          />

        <View style={[styles.modalContainer, isWeb && styles.modalContainerWeb]}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <AppText style={styles.modalTitle}>{selectedItem.commodity}</AppText>
              <TouchableOpacity onPress={handleCloseDetails} style={styles.closeButton}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalImageContainer}>
                <Image
                  source={typeof selectedItem.image === 'number' ? selectedItem.image : { uri: selectedItem.image }}
                  style={styles.modalImage}
                  resizeMode="cover"
                  defaultSource={require('@/assets/images/adaptive-icon.png')}
                />
                <View style={[
                  styles.categoryTag,
                  styles[`${selectedItem.category.toLowerCase()}Tag` as keyof typeof styles],
                  styles.modalCategoryTag
                ]}>
                  <AppText style={styles.categoryTagText}>{selectedItem.category}</AppText>
                </View>
              </View>

              <View style={styles.modalPriceSection}>
                <View style={styles.modalPriceGroup}>
                  <AppText style={styles.modalPriceLabel}>Current Price</AppText>
                  <AppText style={styles.modalPriceValue}>
                    ₦{selectedItem.price.toFixed(2)}
                    <AppText style={styles.modalPriceUnit}>/{selectedItem.unit}</AppText>
                  </AppText>
                </View>

                {selectedItem.priceChange !== undefined && (
                  <View style={styles.modalPriceGroup}>
                    <AppText style={styles.modalPriceLabel}>Price Change ({selectedRange})</AppText>
                    <View style={styles.priceChangeValueContainer}>
                      <Feather
                        name={selectedItem.priceChange > 0 ? 'trending-up' : selectedItem.priceChange < 0 ? 'trending-down' : 'minus'}
                        size={16}
                        color={selectedItem.priceChange > 0 ? COLORS.success : selectedItem.priceChange < 0 ? COLORS.error : COLORS.textLight}
                      />
                      <AppText
                        style={[
                          styles.modalPriceChangeValue,
                          selectedItem.priceChange > 0 ? styles.priceIncrease :
                            selectedItem.priceChange < 0 ? styles.priceDecrease :
                              styles.priceUnchanged
                        ]}
                      >
                        {selectedItem.priceChange > 0 ? '+' : ''}{selectedItem.priceChange.toFixed(2)}%
                      </AppText>
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.modalSection}>
                <AppText style={styles.modalSectionTitle}>Price History</AppText>
                <View style={styles.chartContainer}>
                  <PriceHistoryChart
                    data={marketData.filter(item => item.commodity === selectedItem.commodity)}
                    range={selectedRange}
                  />
                </View>
              </View>

              <View style={styles.modalSection}>
                <AppText style={styles.modalSectionTitle}>Recent Prices</AppText>
                <View style={styles.historyTable}>
                  {marketData
                    .filter(item => item.commodity === selectedItem.commodity)
                    .reverse()
                    .map((item, index, array) => (
                      <View key={item.id} style={styles.historyRow}>
                        <AppText style={styles.historyDate}>{item.date}</AppText>
                        <AppText style={styles.historyPrice}>₦{item.price.toFixed(2)}</AppText>
                        {index < array.length - 1 && (
                          <View style={styles.priceChangeContainer}>
                            <Feather
                              name={item.price > array[index + 1].price ? 'trending-up' : item.price < array[index + 1].price ? 'trending-down' : 'minus'}
                              size={14}
                              color={item.price > array[index + 1].price ? COLORS.success : item.price < array[index + 1].price ? COLORS.error : COLORS.textLight}
                            />
                            <AppText
                              style={[
                                styles.historyChange,
                                item.price > array[index + 1].price ? styles.priceIncrease :
                                  item.price < array[index + 1].price ? styles.priceDecrease :
                                    styles.priceUnchanged
                              ]}
                            >
                              {((item.price - array[index + 1].price) / array[index + 1].price * 100).toFixed(2)}%
                            </AppText>
                          </View>
                        )}
                      </View>
                    ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalActionButton}>
                <Feather name="bell" size={20} color={COLORS.background} />
                <AppText style={styles.modalActionButtonText}>Set Price Alert</AppText>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalActionButton, styles.secondaryActionButton]}>
                <Feather name="share-2" size={20} color={COLORS.primary} />
                <AppText style={[styles.modalActionButtonText, styles.secondaryActionButtonText]}>Share</AppText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Base styles
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  containerWeb: {
    paddingHorizontal: 32,
    paddingVertical: 24,
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%'
  },

  // Header styles
  header: {
    marginBottom: 24,
    position: 'relative',
  },
  headerContent: {
    paddingTop: 16,
  },
  headerDecoration: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 150,
    height: 150,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 75,
    opacity: 0.3,
    transform: [{ translateX: 50 }, { translateY: -50 }],
  },
  heading: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  subheading: {
    fontSize: 16,
    color: COLORS.textLight,
    lineHeight: 24,
  },

  // Section styles
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },

  // Commodity tabs
  commodityFilters: {
    paddingBottom: 8,
  },
  commodityTab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activeCommodityTab: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  commodityTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  activeCommodityTabText: {
    color: COLORS.background,
  },

  // Range selector
  rangeContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rangeOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  activeRangeOption: {
    backgroundColor: COLORS.primaryLight,
  },
  rangeOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  activeRangeOptionText: {
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Market item cards
  marketItemsContainer: {
    marginBottom: 16,
  },
  marketItemCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...SHADOWS.sm,
  },
  marketItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  marketItemImage: {
    width: 56,
    height: 56,
    borderRadius: 12,
    marginRight: 16,
  },
  marketItemInfo: {
    flex: 1,
  },
  marketItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  categoryTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  grainsTag: {
    backgroundColor: 'rgba(227, 242, 253, 0.7)',
  },
  legumesTag: {
    backgroundColor: 'rgba(232, 245, 233, 0.7)',
  },
  tubersTag: {
    backgroundColor: 'rgba(255, 243, 224, 0.7)',
  },
  categoryTagText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.text,
  },
  priceBadge: {
    alignItems: 'flex-end',
  },
  priceBadgeText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  priceBadgeUnit: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  priceChangeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(236, 239, 241, 0.5)',
  },
  priceChangeBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  priceIncrease: {
    color: COLORS.success,
  },
  priceDecrease: {
    color: COLORS.error,
  },
  priceUnchanged: {
    color: COLORS.textLight,
  },

  // No results
  noResultsContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noResultsText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
    marginBottom: 8,
  },
  noResultsSubtext: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
  },

  // Modal styles
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 1000,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
    modalContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingBottom: 16,
  },
  modalContainerWeb: {
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
    borderRadius: 24,
    maxHeight: '90%',
    marginVertical: 40,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginVertical: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalScrollContent: {
    paddingHorizontal: 24,
  },
  modalImageContainer: {
    position: 'relative',
    marginBottom: 24,
    borderRadius: 16,
    overflow: 'hidden',
    height: 160,
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  modalCategoryTag: {
    position: 'absolute',
    bottom: 12,
    left: 12,
  },
  modalPriceSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  modalPriceGroup: {
    flex: 1,
  },
  modalPriceLabel: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 4,
  },
  modalPriceValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalPriceUnit: {
    fontSize: 16,
    color: COLORS.textLight,
  },
  modalPriceChangeValue: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 4,
  },
  modalSection: {
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
  },
  chartContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  historyTable: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  historyDate: {
    flex: 2,
    color: COLORS.text,
  },
  historyPrice: {
    flex: 1,
    textAlign: 'right',
    color: COLORS.text,
    fontWeight: '600',
  },
  priceChangeContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  historyChange: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  modalActions: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginTop: 16,
  },
  modalActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    marginHorizontal: 8,
  },
  secondaryActionButton: {
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  modalActionButtonText: {
    color: COLORS.background,
    fontWeight: '600',
    marginLeft: 8,
  },
  secondaryActionButtonText: {
    color: COLORS.primary,
  },

  // Loading and error states
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.text,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: COLORS.background,
  },
  errorText: {
    fontSize: 18,
    color: COLORS.text,
    marginVertical: 16,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryText: {
    color: COLORS.background,
    fontWeight: '600',
  },

  // Sticky header background
  stickyHeaderBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: COLORS.background,
    zIndex: 1,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
});