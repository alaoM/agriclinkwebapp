import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

// Conditionally import WebView only for native platforms
let WebView: any = null;
if (Platform.OS !== 'web') {
  try {
    WebView = require('react-native-webview').WebView;
  } catch (error) {
    console.warn('WebView not available on this platform');
  }
}

const STATUS_TOP = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 0;
const isWeb = Platform.OS === 'web';
const { width, height } = Dimensions.get('window');

// Responsive breakpoints
const BREAKPOINTS = {
  SMALL: 576,
  MEDIUM: 768,
  LARGE: 992,
  XL: 1200,
  XXL: 1400
};

interface Article {
  article_id?: string;
  title: string;
  link: string;
  image_url?: string | null;
  source_name?: string;
  pubDate: string;
  description?: string;
  country?: string[];
  url?: string;
}

interface NewsResponse {
  success: boolean;
  articles: Article[];
}

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';

const fetchAgricultureNews = async (token: string): Promise<NewsResponse> => {
  const res = await fetch(`${API_BASE}/api/news/agriculture-news/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) throw new Error('Failed to fetch news');
  return res.json();
};

const fetchExternalNews = async (): Promise<NewsResponse> => {
  const apiKey = 'c3dcf426b3674bfd89f1404d43863e5c';
  const res = await fetch(
    `https://newsapi.org/v2/everything?q=agriculture+africa&language=en&sortBy=publishedAt&apiKey=${apiKey}`
  );
  if (!res.ok) throw new Error('Failed to fetch external news');
  const data = await res.json();
  return {
    success: true,
    articles: data.articles.map((article: any) => ({
      title: article.title,
      link: article.url,
      image_url: article.urlToImage,
      source_name: article.source?.name,
      pubDate: article.publishedAt,
      description: article.description,
      url: article.url,
    })),
  };
};

const AgricultureNewsScreen = () => {
  const { token } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'local'>('all');
  const [mergedNews, setMergedNews] = useState<Article[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [webViewVisible, setWebViewVisible] = useState(false);
  const [screenWidth, setScreenWidth] = useState(width);

  // Handle screen rotation and resize
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenWidth(window.width);
    });
    return () => subscription?.remove();
  }, []);

  // Calculate responsive values
  const getColumns = () => {
    if (screenWidth >= BREAKPOINTS.XL) return 3;
    if (screenWidth >= BREAKPOINTS.LARGE) return 3;
    if (screenWidth >= BREAKPOINTS.MEDIUM) return 2;
    return 1;
  };

  const getCardWidth = () => {
    const columns = getColumns();
    const spacing = 16 * (columns - 1); // Total horizontal spacing
    return (screenWidth - spacing - 32) / columns; // 32 = horizontal padding
  };

  const isLargeScreen = screenWidth >= BREAKPOINTS.MEDIUM;
  const columns = getColumns();
  const cardWidth = getCardWidth();

  const {
    data: localNews,
    isLoading: localLoading,
    error: localError,
    refetch: refetchLocal,
  } = useQuery<NewsResponse>({
    queryKey: ['agricultureNews', token],
    queryFn: () => fetchAgricultureNews(token || ''),
    enabled: !!token,
  });

  const {
    data: externalNews,
    isLoading: externalLoading,
    error: externalError,
    refetch: refetchExternal,
  } = useQuery<NewsResponse>({
    queryKey: ['externalAgricultureNews'],
    queryFn: fetchExternalNews,
    enabled: false,
  });

  useEffect(() => {
    if (localNews?.articles) {
      let combined = [...localNews.articles];

      if (activeTab === 'all' && externalNews?.articles) {
        combined = [...combined, ...externalNews.articles];
      }

      combined.sort(
        (a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime()
      );

      setMergedNews(combined);
    }
  }, [localNews, externalNews, activeTab]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchLocal(), activeTab === 'all' && refetchExternal()]);
    setRefreshing(false);
  };

  const toggleNewsSource = (tab: 'all' | 'local') => {
    setActiveTab(tab);
    if (tab === 'all' && !externalNews?.articles) {
      refetchExternal();
    }
  };

  const openArticle = (article: Article) => {
    if (isWeb) {
      window.open(article.link, '_blank');
    } else {
      setSelectedArticle(article);
      setWebViewVisible(true);
    }
  };

  const renderNewsItem = ({ item }: { item: Article }) => (
    <View style={[styles.newsCardContainer, { width: cardWidth }]}>
      <TouchableOpacity
        style={styles.newsCard}
        onPress={() => openArticle(item)}
        activeOpacity={0.8}
      >
        {item.image_url && (
          <Image
            source={{ uri: item.image_url }}
            style={styles.newsImage}
            resizeMode="cover"
          />
        )}

        <LinearGradient
          colors={['rgba(0,0,0,0.8)', 'rgba(0,0,0,0.4)', 'transparent']}
          style={styles.titleGradient}
        >
          <Text style={styles.newsTitle} numberOfLines={2}>
            {item.title}
          </Text>
        </LinearGradient>

        <View style={styles.newsContent}>
          <View style={styles.newsMeta}>
            <Text style={styles.newsSource} numberOfLines={1}>
              {item.source_name || 'Unknown Source'}
            </Text>
            <Text style={styles.newsDate}>
              {new Date(item.pubDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: screenWidth >= BREAKPOINTS.SMALL ? 'numeric' : undefined
              })}
            </Text>
          </View>

          {item.description && (
            <Text style={styles.newsDesc} numberOfLines={3}>
              {item.description}
            </Text>
          )}

          <View style={styles.newsFooter}>
            {item.country?.includes('nigeria') && (
              <View style={styles.countryTag}>
                <Ionicons name="location" size={12} color="#2E7D32" />
                <Text style={styles.countryText}>Nigeria</Text>
              </View>
            )}
            <Ionicons name="open-outline" size={16} color="#6c757d" />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );

  if (localLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Loading news...</Text>
      </View>
    );
  }

  if (localError) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={48} color="#dc3545" />
        <Text style={styles.errorText}>Failed to load news</Text>
        <Text style={styles.errorSubText}>Please check your connection and try again</Text>
        <TouchableOpacity onPress={() => refetchLocal()} style={styles.retryButton}>
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Agriculture News</Text>
        <Text style={styles.headerSubtitle}>Stay updated with the latest agricultural developments</Text>
        
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.tabsContainer}
          contentContainerStyle={styles.tabsContent}
        >
          <TouchableOpacity
            style={[styles.tab, activeTab === 'local' && styles.activeTab]}
            onPress={() => toggleNewsSource('local')}
          >
            <Text style={[styles.tabText, activeTab === 'local' && styles.activeTabText]}>
              Local News
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'all' && styles.activeTab]}
            onPress={() => toggleNewsSource('all')}
          >
            <Text style={[styles.tabText, activeTab === 'all' && styles.activeTabText]}>
              All Sources
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <FlatList
        data={mergedNews}
        renderItem={renderNewsItem}
        keyExtractor={(item) => item.article_id || item.url || Math.random().toString()}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2E7D32']}
            tintColor="#2E7D32"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="newspaper-outline" size={64} color="#ddd" />
            <Text style={styles.emptyText}>No agriculture news found</Text>
            <Text style={styles.emptySubText}>Try refreshing or check back later</Text>
          </View>
        }
        ListFooterComponent={
          externalLoading && activeTab === 'all' ? (
            <View style={styles.footerContainer}>
              <ActivityIndicator size="small" color="#2E7D32" />
              <Text style={styles.footerText}>Loading more news...</Text>
            </View>
          ) : null
        }
        numColumns={columns}
        key={columns} // Re-render when columns change
        showsVerticalScrollIndicator={true}
      />

      {!isWeb && WebView && (
        <Modal
          visible={webViewVisible}
          animationType="slide"
          onRequestClose={() => setWebViewVisible(false)}
          presentationStyle={isLargeScreen ? 'pageSheet' : 'fullScreen'}
        >
          <SafeAreaView style={styles.modalContainer}>
            <View style={styles.webViewHeader}>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setWebViewVisible(false)}
              >
                <Ionicons name="arrow-back" size={24} color="#000" />
              </TouchableOpacity>
              {selectedArticle && (
                <Text style={styles.webViewTitle} numberOfLines={1}>
                  {selectedArticle.title}
                </Text>
              )}
              {selectedArticle?.link && (
                <TouchableOpacity
                  onPress={() => Linking.openURL(selectedArticle.link)}
                  style={styles.openExternalButton}
                >
                  <Ionicons name="open-outline" size={20} color="#007bff" />
                </TouchableOpacity>
              )}
            </View>
            {selectedArticle && (
              <WebView
                source={{ uri: selectedArticle.link }}
                style={styles.webviewContent}
                startInLoadingState={true}
                renderLoading={() => (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#2E7D32" />
                  </View>
                )}
              />
            )}
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6c757d',
    marginBottom: 16,
  },
  tabsContainer: {
    marginHorizontal: -8,
  },
  tabsContent: {
    paddingHorizontal: 8,
  },
  tab: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginRight: 12,
    borderRadius: 25,
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  activeTab: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6c757d',
  },
  activeTabText: {
    color: '#fff',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  newsCardContainer: {
    margin: 8,
  },
  newsCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    height: 380,
  },
  newsImage: {
    width: '100%',
    height: 180,
  },
  titleGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
    padding: 16,
    zIndex: 1,
    justifyContent: 'flex-end',
  },
  newsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    lineHeight: 20,
  },
  newsContent: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  newsMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  newsSource: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E7D32',
    flex: 1,
    marginRight: 8,
  },
  newsDate: {
    fontSize: 11,
    color: '#6c757d',
  },
  newsDesc: {
    fontSize: 13,
    color: '#495057',
    lineHeight: 18,
    flex: 1,
    marginBottom: 12,
  },
  newsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    paddingTop: 12,
  },
  countryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countryText: {
    fontSize: 11,
    color: '#2E7D32',
    marginLeft: 4,
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    color: '#6c757d',
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    fontSize: 18,
    color: '#dc3545',
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  errorSubText: {
    fontSize: 14,
    color: '#6c757d',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 60,
  },
  emptyText: {
    fontSize: 18,
    color: '#6c757d',
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubText: {
    fontSize: 14,
    color: '#adb5bd',
    textAlign: 'center',
  },
  footerContainer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    marginTop: 8,
    color: '#6c757d',
    fontSize: 14,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  webViewHeader: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  closeButton: {
    padding: 8,
    marginRight: 8,
  },
  webViewTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginHorizontal: 12,
  },
  openExternalButton: {
    padding: 8,
  },
  webviewContent: {
    flex: 1,
  },
});

export default AgricultureNewsScreen;