import { AppText } from '@/components/AppText';
import { useAuth } from '@/contexts/AuthContext';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
} from 'react-native';
import ShimmerPlaceholder from 'react-native-shimmer-placeholder';
import { io, Socket } from 'socket.io-client';

/* -------------------------------------------------- */
/* Types & Constants                                  */
/* -------------------------------------------------- */
export interface Forum {
  _id: string;
  topic: string;
  description: string;
  image: string;
  createdAt: string;
  memberCount: number;
}

export interface CreateForumPayload {
  topic: string;
  description: string;
  image?: { uri: string; name: string; type: string };
}

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';
const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL ?? API_BASE;
const STATUS_TOP = Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) + 8 : 16;

// Color palette
const COLORS = {
  primary: '#2E7D32',
  primaryLight: '#4CAF50',
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#1F2937',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
  accent: '#10B981',
  error: '#EF4444',
};

/* -------------------------------------------------- */
/* API helpers                                        */
/* -------------------------------------------------- */
const withAuth = (token: string | null | undefined, init: RequestInit = {}): RequestInit => ({
  ...init,
  headers: {
    Accept: 'application/json',
    ...(init.headers ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
});

const normaliseImage = (img: string): string =>
  !img ? '' : img.startsWith('http') ? img : `${API_BASE}/${img.replace(/^\/?/, '')}`;

/* -------------------------------------------------- */
/* API calls                                          */
/* -------------------------------------------------- */
const getForums = async (token: string | null): Promise<Forum[]> => {
  const res = await fetch(`${API_BASE}/api/forum/get`, withAuth(token));
  if (!res.ok) throw new Error('Failed to load forums');
  const data = await res.json();
  
  if (!data || typeof data !== 'object' || !Array.isArray(data.forums)) {
    throw new Error('Unexpected API response');
  }

  return data.forums.map((f: any): Forum => ({
    _id: f._id,
    topic: f.topic ?? '',
    description: f.description ?? '',
    image: normaliseImage(f.image ?? ''),
    createdAt: f.createdAt ?? '',
    memberCount: Number(f.memberCount ?? 0),
  }));
};

const createForum = async (token: string, payload: CreateForumPayload): Promise<Forum> => {
  const form = new FormData();
  form.append('topic', payload.topic);
  form.append('description', payload.description);
  if (payload.image) {
    form.append('image', payload.image as unknown as Blob);
  }

  const res = await fetch(
    `${API_BASE}/api/forum/create`, 
    withAuth(token, { method: 'POST', body: form })
  );
  
  if (!res.ok) throw new Error(await res.text());
  
  const forum = await res.json();
  return {
    _id: forum._id,
    topic: forum.topic ?? '',
    description: forum.description ?? '',
    image: normaliseImage(forum.image ?? ''),
    createdAt: forum.createdAt ?? new Date().toISOString(),
    memberCount: Number(forum.memberCount ?? 0),
  };
};

/* -------------------------------------------------- */
/* Component                                          */
/* -------------------------------------------------- */
export default function ForumScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const isLargeScreen = width > 768;

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredForums, setFilteredForums] = useState<Forum[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<CreateForumPayload['image'] | null>(null);

  // Socket connection
  useEffect(() => {
    if (!token) return;

    const socket: Socket = io(SOCKET_URL, { auth: { token } });
    socket.emit('join', 'forums');

    socket.on('forum:new', (forum: any) => {
      qc.setQueryData<Forum[]>(['forums', token], (prev = []) => [
        {
          _id: forum._id,
          topic: forum.topic ?? '',
          description: forum.description ?? '',
          image: normaliseImage(forum.image ?? ''),
          createdAt: forum.createdAt ?? new Date().toISOString(),
          memberCount: Number(forum.memberCount ?? 0),
        },
        ...prev,
      ]);
    });

    socket.on('forum:update', (forum: any) => {
      qc.setQueryData<Forum[]>(['forums', token], (prev = []) =>
        prev.map((f) => (f._id === forum._id ? { ...f, ...forum } : f)),
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [token, qc]);

  // Data fetching
  const {
    data: forums = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<Forum[], Error>({
    queryKey: ['forums', token],
    queryFn: () => getForums(token),
    enabled: !!token,
  });

  // Search filtering
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredForums(forums);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = forums.filter(forum => 
        forum.topic.toLowerCase().includes(query) ||
        forum.description.toLowerCase().includes(query)
      );
      setFilteredForums(filtered);
    }
  }, [searchQuery, forums]);

  // Form handling
  const formIncomplete = topic.trim() === '' || description.trim() === '';

  const createMutation = useMutation({
    mutationFn: (payload: CreateForumPayload) => createForum(token!, payload),
    onSuccess: () => {
      qc.invalidateQueries(['forums', token]);
      resetForm();
    },
  });

  const resetForm = () => {
    setModalVisible(false);
    setTopic('');
    setDescription('');
    setImage(null);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setImage({
        uri: asset.uri,
        name: asset.fileName ?? 'upload.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
    }
  };

  const handleSubmit = () => {
    if (formIncomplete || !token) return;
    createMutation.mutate({ 
      topic: topic.trim(), 
      description, 
      image: image ?? undefined 
    });
  };

  // Render helpers
  const renderForumItem = ({ item }: { item: Forum }) => (
    <TouchableOpacity 
      style={[
        styles.card,
        isLargeScreen && styles.cardLarge
      ]} 
      onPress={() => router.push(`/forum/${item._id}`)}
    >
      {item.image ? (
        <Image 
          source={{ uri: item.image }} 
          style={[
            styles.avatar,
            isLargeScreen && styles.avatarLarge
          ]} 
        />
      ) : (
        <View style={[
          styles.avatarFallback,
          isLargeScreen && styles.avatarLarge
        ]}>
          <MaterialCommunityIcons 
            name="forum" 
            size={isLargeScreen ? 32 : 24} 
            color="#FFF" 
          />
        </View>
      )}

      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <AppText style={styles.title} numberOfLines={1}>
            {item.topic || 'Untitled'}
          </AppText>
          <View style={styles.memberBadge}>
            <Ionicons name="people" size={14} color={COLORS.primary} />
            <AppText style={styles.memberCount}>{item.memberCount}</AppText>
          </View>
        </View>
        
        <AppText numberOfLines={2} style={styles.desc}>
          {item.description}
        </AppText>

        <View style={styles.cardFooter}>
          <AppText style={styles.date}>
            {new Date(item.createdAt).toLocaleDateString()}
          </AppText>
          <View style={styles.joinButton}>
            <AppText style={styles.joinText}>Join</AppText>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderShimmerItem = () => (
    <View style={[
      styles.card,
      isLargeScreen && styles.cardLarge
    ]}>
      <ShimmerPlaceholder
        LinearGradient={LinearGradient}
        style={[
          styles.avatar,
          isLargeScreen && styles.avatarLarge
        ]}
      />
      <View style={styles.cardContent}>
        <ShimmerPlaceholder
          LinearGradient={LinearGradient}
          style={{ width: '60%', height: 20, marginBottom: 8, borderRadius: 6 }}
        />
        <ShimmerPlaceholder
          LinearGradient={LinearGradient}
          style={{ width: '80%', height: 16, marginBottom: 8, borderRadius: 6 }}
        />
        <ShimmerPlaceholder
          LinearGradient={LinearGradient}
          style={{ width: '40%', height: 14, borderRadius: 6 }}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={[
        styles.header,
        isLargeScreen && styles.headerLarge
      ]}>
        <View>
          <AppText style={styles.titleLarge}>Community Forums</AppText>
          <AppText style={styles.subtitle}>
            Join discussions and connect with other farmers
          </AppText>
        </View>
        
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color={COLORS.textSecondary} />
            <TextInput
              placeholder="Search forums..."
              placeholderTextColor={COLORS.textSecondary}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>

      {/* Content */}
      <View style={[
        styles.content,
        isLargeScreen && styles.contentLarge
      ]}>
        {isError ? (
          <View style={styles.errorContainer}>
            <MaterialCommunityIcons 
              name="cloud-off-outline" 
              size={48} 
              color={COLORS.textSecondary} 
            />
            <AppText style={styles.errorText}>Couldn't load forums</AppText>
            <AppText style={styles.errorSubtext}>
              Please check your connection and try again
            </AppText>
            <TouchableOpacity 
              style={styles.retryButton}
              onPress={() => refetch()}
            >
              <AppText style={styles.retryText}>Try Again</AppText>
            </TouchableOpacity>
          </View>
        ) : isLoading ? (
          <FlatList
            data={[1, 2, 3, 4, 5]}
            renderItem={renderShimmerItem}
            keyExtractor={(item) => item.toString()}
            contentContainerStyle={styles.listContent}
            numColumns={isLargeScreen ? 2 : 1}
            columnWrapperStyle={isLargeScreen ? styles.columnWrapper : undefined}
          />
        ) : (
          <FlatList
            data={filteredForums}
            renderItem={renderForumItem}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.listContent}
            numColumns={isLargeScreen ? 2 : 1}
            columnWrapperStyle={isLargeScreen ? styles.columnWrapper : undefined}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons 
                  name="forum-outline" 
                  size={64} 
                  color={COLORS.textSecondary} 
                />
                <AppText style={styles.emptyTitle}>
                  {searchQuery ? 'No forums found' : 'No forums yet'}
                </AppText>
                <AppText style={styles.emptyText}>
                  {searchQuery 
                    ? 'Try a different search term' 
                    : 'Be the first to create a forum topic'
                  }
                </AppText>
              </View>
            }
          />
        )}
      </View>

      {/* Create Forum FAB */}
      <TouchableOpacity 
        onPress={() => setModalVisible(true)} 
        style={[
          styles.fab,
          isLargeScreen && styles.fabLarge
        ]}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>

      {/* Create Forum Modal */}
      <Modal transparent visible={modalVisible} animationType="slide">
        <View style={styles.backdrop}>
          <View style={[
            styles.modal,
            isLargeScreen && styles.modalLarge
          ]}>
            <View style={styles.modalHeader}>
              <AppText style={styles.modalTitle}>Create New Forum</AppText>
              <TouchableOpacity onPress={resetForm}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={pickImage} style={styles.imageUpload}>
              {image ? (
                <Image source={{ uri: image.uri }} style={styles.preview} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Ionicons name="camera" size={32} color={COLORS.textSecondary} />
                  <AppText style={styles.imagePlaceholderText}>
                    Add forum image
                  </AppText>
                </View>
              )}
            </TouchableOpacity>

            <TextInput
              placeholder="Forum topic name"
              value={topic}
              onChangeText={setTopic}
              style={styles.input}
              placeholderTextColor={COLORS.textSecondary}
            />
            
            <TextInput
              placeholder="Description (max 120 characters)"
              value={description}
              onChangeText={(t) => t.length <= 120 && setDescription(t)}
              multiline
              style={[styles.input, styles.textArea]}
              placeholderTextColor={COLORS.textSecondary}
            />
            
            <AppText style={styles.charCount}>
              {description.length}/120 characters
            </AppText>

            <View style={styles.modalActions}>
              <TouchableOpacity 
                onPress={resetForm} 
                style={[styles.modalButton, styles.cancelButton]}
              >
                <AppText style={styles.cancelButtonText}>Cancel</AppText>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={handleSubmit}
                style={[
                  styles.modalButton,
                  styles.createButton,
                  (createMutation.isPending || formIncomplete) && styles.createButtonDisabled
                ]}
                disabled={createMutation.isPending || formIncomplete}
              >
                {createMutation.isPending ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <AppText style={styles.createButtonText}>Create Forum</AppText>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* -------------------------------------------------- */
/* Styles                                             */
/* -------------------------------------------------- */
const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.card,
    padding: 16,
    paddingTop: STATUS_TOP,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerLarge: {
    paddingHorizontal: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleLarge: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  searchContainer: {
    marginTop: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    paddingVertical: 0,
    marginLeft: 12,
  },
  content: {
    flex: 1,
  },
  contentLarge: {
    paddingHorizontal: 24,
  },
  listContent: {
    padding: 16,
  },
  columnWrapper: {
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardLarge: {
    width: '48%',
    marginBottom: 16,
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  cardContent: {
    flex: 1,
    marginLeft: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    flex: 1,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  memberCount: {
    fontSize: 12,
    color: COLORS.primary,
    marginLeft: 4,
    fontWeight: '600',
  },
  desc: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  date: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  joinButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  joinText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 16,
    marginBottom: 12,
  },
  avatarFallback: {
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    backgroundColor: COLORS.primary,
    borderRadius: 30,
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  fabLarge: {
    right: 40,
    bottom: 40,
    width: 64,
    height: 64,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 16,
  },
  modal: {
    backgroundColor: COLORS.card,
    width: '100%',
    borderRadius: 20,
    padding: 24,
    maxWidth: 500,
  },
  modalLarge: {
    maxWidth: 600,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  imageUpload: {
    width: '100%',
    height: 150,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    marginBottom: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
  },
  preview: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  imagePlaceholder: {
    alignItems: 'center',
  },
  imagePlaceholderText: {
    marginTop: 8,
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  charCount: {
    textAlign: 'right',
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    minWidth: 120,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelButtonText: {
    color: COLORS.text,
    fontWeight: '600',
  },
  createButton: {
    backgroundColor: COLORS.primary,
  },
  createButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  createButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    fontSize: 18,
    color: COLORS.text,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  errorSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryText: {
    color: '#FFF',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    color: COLORS.text,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});