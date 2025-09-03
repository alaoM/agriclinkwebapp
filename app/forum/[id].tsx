import { AppText } from '@/components/AppText';
import SwipeableRow from '@/components/SwipeableRow';
import { useAuth } from '@/contexts/AuthContext';
import useForumSocket from '@/hooks/useForumSocket';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { ResizeMode, Video } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as MediaLibrary from 'expo-media-library';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StatusBar,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
    useWindowDimensions
} from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ShimmerPlaceHolder from 'react-native-shimmer-placeholder';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';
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
    success: '#10B981',
    warning: '#F59E0B',
    incomingMessage: '#FFFFFF',
    outgoingMessage: '#DCF8C6',
    typingIndicator: '#E8F5E8',
};

// Type definitions (keep your existing types, adding new ones as needed)
type MediaType = 'image' | 'video';
type MediaPreview = { uri: string; type: MediaType } | null;

type User = {
    _id: string;
    username?: string;
    email?: string;
    profilePhoto?: string;
};

type MessageReply = {
    user: {
        _id: string;
        username?: string;
    };
    message: string;
};

type Message = {
    _id: string;
    forumId: string;
    user?: User;
    content?: string;
    image?: string | null;
    video?: string | null;
    replyTo?: MessageReply | null;
    createdAt: string;
    __v?: number;
};

type ForumData = {
    forum: {
        _id: string;
        topic: string;
        description?: string;
        image?: string;
        members: { _id: string; email: string }[];
        createdAt: string;
        __v: number;
    };
    messages: Message[];
};

// API functions
const fetchForumData = async (forumId: string, token: string): Promise<ForumData> => {
    try {
        const res = await fetch(`${API_BASE}/api/forum/get/messages/${forumId}`, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const json = await res.json();
        if (!json.success) throw new Error('Failed to fetch forum data');

        return json;
    } catch (error) {
        console.error('Fetch forum error:', error);
        throw error;
    }
};

const uploadMedia = async (uri: string, type: MediaType, token: string): Promise<string> => {
    const formData = new FormData();
    const fileType = type === 'image' ? 'image/jpeg' : 'video/mp4';
    const fileName = type === 'image' ? 'chat.jpg' : 'chat.mp4';

    formData.append('image', {
        uri,
        type: fileType,
        name: fileName,
    } as any);

    const endpoint = '/api/forum/upload/chat-image'; // Assuming same endpoint for both

    const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
    });

    if (!res.ok) throw new Error(`Upload failed with status ${res.status}`);

    const json = await res.json();
    if (!json.image) throw new Error('No URL returned from upload');

    return json.image;
};

// Component
const ChatScreen = () => {
    const { id: forumId } = useLocalSearchParams<{ id: string }>();
    const { token, user } = useAuth();
    const { socket } = useForumSocket();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const isLargeScreen = width > 768;
    const flatListRef = useRef<FlatList>(null);
    const inputRef = useRef<TextInput>(null);

    // State (keep your existing state, adding new ones as needed)
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [selectedMedia, setSelectedMedia] = useState<{ uri: string; type: MediaType } | null>(null);
    const [showMediaMenu, setShowMediaMenu] = useState(false);
    const [preview, setPreview] = useState<MediaPreview>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [hasMediaPermission, setHasMediaPermission] = useState(false);
    const [replyingTo, setReplyingTo] = useState<Message | null>(null);
    const [isTyping, setIsTyping] = useState(false);
    const [typingUsers, setTypingUsers] = useState<{ id: string, username: string }[]>([]);
    const [forumName, setForumName] = useState('');
    const [forumDesc, setForumDesc] = useState('');
    const [forumImage, setForumImage] = useState<string | null>(null);

    // Query for forum data
    const { data, error: forumError, isLoading } = useQuery({
        queryKey: ['forum', forumId, token],
        queryFn: () => fetchForumData(forumId!, token!),
        enabled: !!forumId && !!token,
    });


    // Check media permissions
    useEffect(() => {
        const checkPermissions = async () => {
            const { status } = await MediaLibrary.requestPermissionsAsync();
            setHasMediaPermission(status === 'granted');

            if (status !== 'granted') {
                Alert.alert(
                    'Permission Required',
                    'We need access to your media library to attach photos and videos',
                    [{ text: 'OK' }]
                );
            }
        };

        checkPermissions();
    }, []);

    // Process forum data when loaded
    useEffect(() => {
        if (!data) return;

        setMessages(data.messages);
        setForumName(data.forum.topic);
        setForumDesc(data.forum.description ?? '');
        setForumImage(data.forum.image ?? null);
    }, [data]);

    // Typing indicator handler
    useEffect(() => {
        if (!socket || !user) return;

        const typingTimer = setTimeout(() => {
            if (isTyping) {
                socket.emit('user_typing', {
                    userId: user.id,
                    username: user.username,
                    isTyping: false
                });
                setIsTyping(false);
            }
        }, 2000);

        return () => clearTimeout(typingTimer);
    }, [isTyping, socket, user]);

    // Handle typing events from other users
    useEffect(() => {
        if (!socket) return;

        const handleUserTyping = (data: { userId: string, username: string, isTyping: boolean }) => {
            setTypingUsers(prev => {
                if (data.isTyping) {
                    return [...prev.filter(u => u.id !== data.userId), { id: data.userId, username: data.username }];
                } else {
                    return prev.filter(u => u.id !== data.userId);
                }
            });
        };

        socket.on('user_typing', handleUserTyping);

        return () => {
            socket.off('user_typing', handleUserTyping);
        };
    }, [socket]);

    // Socket event handlers
    useEffect(() => {
        if (!socket || !forumId) return;

        const handleSocketError = (error: Error) => {
            console.error('Socket error:', error);
            Alert.alert('Connection Error', 'There was a problem with the chat connection');
        };

        const handleNewMessage = (raw: Message) => {
            setMessages(prev => {
                // Remove optimistic message if exists
                const filtered = prev.filter(m => !(m as any).pending || m._id !== `temp-${raw._id}`);
                return [...filtered, raw];
            });
        };

        socket.emit('join_forum', forumId);
        socket.on('forum_message', handleNewMessage);
        socket.on('error', handleSocketError);

        return () => {
            socket.emit('leave_forum', forumId);
            socket.off('forum_message', handleNewMessage);
            socket.off('error', handleSocketError);
        };
    }, [socket, forumId]);

    // Handle typing events
    const handleInputChange = useCallback((text: string) => {
        setInput(text);
        if (!isTyping && text.length > 0 && socket && user) {
            socket.emit('user_typing', {
                userId: user.id,
                username: user.username,
                isTyping: true
            });
            setIsTyping(true);
        }
    }, [isTyping, socket, user]);

    // Media handling
    const handleTakePhoto = async () => {
        if (!hasMediaPermission) return;

        try {
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.7,
            });

            if (!result.canceled && result.assets[0]) {
                setSelectedMedia({ uri: result.assets[0].uri, type: 'image' });
            }
        } catch (error) {
            console.error('Camera error:', error);
            Alert.alert('Error', 'Failed to take photo');
        } finally {
            setShowMediaMenu(false);
        }
    };

    const handleChooseImage = async () => {
        if (!hasMediaPermission) return;

        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.7,
            });

            if (!result.canceled && result.assets[0]) {
                setSelectedMedia({ uri: result.assets[0].uri, type: 'image' });
            }
        } catch (error) {
            console.error('Image picker error:', error);
            Alert.alert('Error', 'Failed to select image');
        } finally {
            setShowMediaMenu(false);
        }
    };

    const handleChooseVideo = async () => {
        if (!hasMediaPermission) return;

        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Videos,
            });

            if (!result.canceled && result.assets[0]) {
                setSelectedMedia({ uri: result.assets[0].uri, type: 'video' });
            }
        } catch (error) {
            console.error('Video picker error:', error);
            Alert.alert('Error', 'Failed to select video');
        } finally {
            setShowMediaMenu(false);
        }
    };

    // Message sending
    const sendMessage = useCallback(async () => {
        if (!socket || (!input.trim() && !selectedMedia)) return;
        if (!user?.id) {
            Alert.alert('Error', 'You must be logged in to send messages');
            return;
        }

        setIsUploading(true);

        try {
            let mediaUrl: string | undefined;
            if (selectedMedia) {
                mediaUrl = await uploadMedia(selectedMedia.uri, selectedMedia.type, token!);
            }

            const tempId = `temp-${Date.now()}`;
            const optimisticMessage: Message & { pending?: boolean } = {
                _id: tempId,
                forumId: forumId!,
                user: {
                    _id: user.id,
                    username: user.username,
                    email: user.email,
                    // profilePhoto: user.profilePhoto,
                },
                content: input.trim(),
                image: selectedMedia?.type === 'image' ? mediaUrl : null,
                video: selectedMedia?.type === 'video' ? mediaUrl : null,
                replyTo: replyingTo ? {
                    user: {
                        _id: replyingTo.user?._id || '',
                        username: replyingTo.user?.username,
                    },
                    message: replyingTo.content || (replyingTo.image ? 'Photo' : replyingTo.video ? 'Video' : ''),
                } : null,
                createdAt: new Date().toISOString(),
                pending: true,
            };



            setMessages(prev => [...prev, optimisticMessage]);

            socket.emit('forum_message', {
                forumId,
                content: input.trim(),
                image: selectedMedia?.type === 'image' ? mediaUrl : null,
                video: selectedMedia?.type === 'video' ? mediaUrl : null,
                replyTo: replyingTo ? {
                    user: {
                        _id: replyingTo.user?._id || '',
                        username: replyingTo.user?.username,
                    },
                    message: replyingTo.content || (replyingTo.image ? 'Photo' : replyingTo.video ? 'Video' : ''),
                } : null,
            });

            setInput('');
            setSelectedMedia(null);
            setReplyingTo(null);

            // Notify that user stopped typing
            if (socket && user) {
                socket.emit('user_typing', {
                    userId: user.id,
                    username: user.username,
                    isTyping: false
                });
                setIsTyping(false);
            }
        } catch (error) {
            console.error('Send message error:', error);
            Alert.alert('Error', 'Failed to send message');
            setMessages(prev => prev.map(m =>
                (m as any).pending ? { ...m, error: true, pending: false } : m
            ));
        } finally {
            setIsUploading(false);
        }
    }, [socket, input, selectedMedia, token, user, forumId, replyingTo]);

    // Cancel reply
    const cancelReply = useCallback(() => {
        setReplyingTo(null);
    }, []);

    // Keyboard handling
    useEffect(() => {
        const keyboardShowListener = Keyboard.addListener('keyboardDidShow', () => {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
        });

        return () => {
            keyboardShowListener.remove();
        };
    }, []);

    // Message component with improved design
    const renderMessage = useCallback(({ item }: { item: Message }) => {
        const isMe = item.user?._id === user?.id;
        console.log('Message from:', item.user?._id, 'My ID:', user?.id, 'Is me:', isMe);
        const isPending = (item as any).pending;
        const hasError = (item as any).error;

        const messageContent = (
            <View style={[
                styles.messageRow,
                isMe ? styles.messageRowRight : styles.messageRowLeft,
                isLargeScreen && {
                    maxWidth: '80%',
                    alignSelf: isMe ? 'flex-end' : 'flex-start'
                }
            ]}>
                {!isMe && (
                    <View style={styles.avatar}>
                        {item.user?.profilePhoto ? (
                            <Image
                                source={{ uri: item.user.profilePhoto }}
                                style={styles.avatarImage}
                                accessibilityLabel={`${item.user.username}'s avatar`}
                            />
                        ) : (
                            <View style={styles.avatarFallback}>
                                <AppText style={styles.avatarFallbackText}>
                                    {item.user?.username?.charAt(0).toUpperCase() || 'U'}
                                </AppText>
                            </View>
                        )}
                    </View>
                )}

                <View style={styles.messageContent}>
                    {!isMe && item.user?.username && (
                        <AppText style={styles.usernameText}>
                            {item.user.username}
                        </AppText>
                    )}

                    <View
                        style={[
                            styles.messageBubble,
                            isMe ? styles.bubbleRight : styles.bubbleLeft,
                            isPending && styles.pendingBubble,
                            hasError && styles.errorBubble
                        ]}
                    >
                        {item.replyTo && (
                            <View style={[
                                styles.replyContainer,
                                isMe ? styles.replyContainerRight : styles.replyContainerLeft
                            ]}>
                                <AppText style={styles.replyToText}>
                                    Replying to {item.replyTo.user.username || 'user'}
                                </AppText>
                                <AppText
                                    style={styles.replyContent}
                                    numberOfLines={1}
                                >
                                    {item.replyTo.message}
                                </AppText>
                            </View>
                        )}

                        {item.content && (
                            <AppText style={[
                                styles.messageText,
                                isMe ? styles.messageTextRight : styles.messageTextLeft
                            ]}>
                                {item.content}
                            </AppText>
                        )}

                        {item.image && (
                            <Pressable
                                onPress={() => setPreview({ uri: item.image!, type: 'image' })}
                                accessibilityLabel="View image"
                            >
                                <Image
                                    source={{ uri: item.image }}
                                    style={styles.messageMedia}
                                    resizeMode="cover"
                                />
                            </Pressable>
                        )}

                        {item.video && (
                            <TouchableOpacity
                                onPress={() => setPreview({ uri: item.video!, type: 'video' })}
                                accessibilityLabel="View video"
                            >
                                <Video
                                    source={{ uri: item.video }}
                                    style={styles.messageMedia}
                                    resizeMode={ResizeMode.COVER}
                                    useNativeControls={false}
                                    isMuted
                                    shouldPlay={false}
                                />
                                <Ionicons
                                    name="play-circle"
                                    size={40}
                                    color="white"
                                    style={styles.playIconOverlay}
                                />
                            </TouchableOpacity>
                        )}

                        <AppText style={[
                            styles.timeText,
                            isMe ? styles.timeTextRight : styles.timeTextLeft
                        ]}>
                            {new Date(item.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                            })}
                        </AppText>

                        {hasError && (
                            <AppText style={styles.errorText}>Failed to send</AppText>
                        )}
                    </View>
                </View>

                {isMe && (
                    <View style={styles.avatar}>
                        {item.user?.profilePhoto ? (
                            <Image
                                source={{ uri: item.user.profilePhoto }}
                                style={styles.avatarImage}
                                accessibilityLabel={`${item.user.username}'s avatar`}
                            />
                        ) : (
                            <View style={styles.avatarFallback}>
                                <AppText style={styles.avatarFallbackText}>
                                    {item.user?.username?.charAt(0).toUpperCase() || 'ME'}
                                </AppText>
                            </View>
                        )}
                    </View>
                )}
            </View>
        );

        return preview ? (
            messageContent
        ) : (

            <SwipeableRow
                onSwipeOpen={(dir) => {
                    if (dir === 'left') {
                        setReplyingTo(item);
                    }
                }}
                renderRightActions={() => (
                    <View>
                        <Ionicons name="arrow-undo" size={24} color="#2E7D32" />
                    </View>
                )}
                threshold={50}
            >
                {messageContent}
            </SwipeableRow>
        );
    }, [user, preview, isLargeScreen]);

    // Header component with improved design
    const renderHeader = useMemo(() => (
        <View style={[
            styles.header,
            isLargeScreen && styles.headerLarge
        ]}>
            <TouchableOpacity
                onPress={router.back}
                style={styles.backButton}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
            >
                <Ionicons name="arrow-back" size={24} color={COLORS.text} />
            </TouchableOpacity>

            {isLoading ? (
                <>
                    <ShimmerPlaceHolder
                        style={styles.headerImage}
                        shimmerStyle={{ borderRadius: 32 }}
                        LinearGradient={LinearGradient}
                    />
                    <View style={styles.headerTextContainer}>
                        <ShimmerPlaceHolder
                            style={styles.headerTitlePlaceholder}
                            LinearGradient={LinearGradient}
                        />
                        <ShimmerPlaceHolder
                            style={styles.headerDescriptionPlaceholder}
                            LinearGradient={LinearGradient}
                        />
                    </View>
                </>
            ) : (
                <>
                    {forumImage ? (
                        <Image
                            source={{ uri: forumImage }}
                            style={styles.headerImage}
                            accessibilityLabel="Forum image"
                        />
                    ) : (
                        <View style={styles.headerFallback}>
                            <MaterialCommunityIcons
                                name="forum"
                                size={24}
                                color="#FFF"
                            />
                        </View>
                    )}

                    <View style={styles.headerTextContainer}>
                        <AppText style={styles.headerTitle} numberOfLines={1}>
                            {forumName}
                        </AppText>
                        {forumDesc && (
                            <AppText style={styles.headerDescription} numberOfLines={1}>
                                {forumDesc}
                            </AppText>
                        )}
                    </View>
                </>
            )}

            <TouchableOpacity
                style={styles.infoButton}
                onPress={() => {/* Navigate to forum info */ }}
            >
                <Ionicons name="information-circle" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
        </View>
    ), [isLoading, forumImage, forumName, forumDesc, isLargeScreen]);

    // Typing indicator component
    const renderTypingIndicator = useMemo(() => {
        if (typingUsers.length === 0) return null;

        const names = typingUsers.map(u => u.username).join(', ');
        return (
            <View style={styles.typingIndicator}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <AppText style={styles.typingText}>
                    {typingUsers.length > 1 ? `${names} are typing...` : `${names} is typing...`}
                </AppText>
            </View>
        );
    }, [typingUsers]);

    // Reply preview component
    const renderReplyPreview = useMemo(() => {
        if (!replyingTo) return null;

        return (
            <View style={styles.replyPreviewContainer}>
                <View style={styles.replyPreviewContent}>
                    <AppText style={styles.replyPreviewText}>
                        Replying to {replyingTo.user?.username || 'user'}
                    </AppText>
                    <AppText
                        style={styles.replyPreviewContentText}
                        numberOfLines={1}
                    >
                        {replyingTo.content || (replyingTo.image ? 'Photo' : replyingTo.video ? 'Video' : '')}
                    </AppText>
                </View>
                <TouchableOpacity
                    onPress={cancelReply}
                    style={styles.cancelReplyButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Ionicons name="close" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
            </View>
        );
    }, [replyingTo, cancelReply]);

    // Input area component with improved design
    const renderInputArea = useMemo(() => (
        <View style={[
            styles.inputWrapper,
            { paddingBottom: insets.bottom }
        ]}>
            {renderReplyPreview}

            {selectedMedia && (
                <View style={styles.previewContainer}>
                    {selectedMedia.type === 'image' ? (
                        <Image
                            source={{ uri: selectedMedia.uri }}
                            style={styles.previewImage}
                            accessibilityLabel="Selected image"
                        />
                    ) : (
                        <Video
                            source={{ uri: selectedMedia.uri }}
                            style={styles.previewVideo}
                            useNativeControls
                            resizeMode={ResizeMode.COVER}
                        />
                    )}
                    <TouchableOpacity
                        onPress={() => setSelectedMedia(null)}
                        style={styles.removePreview}
                        accessibilityLabel="Remove media"
                    >
                        <Ionicons name="close" size={20} color="white" />
                    </TouchableOpacity>
                </View>
            )}

            <View style={styles.inputContainer}>
                <TouchableOpacity
                    onPress={() => setShowMediaMenu(true)}
                    style={styles.mediaButton}
                    accessibilityLabel="Media options"
                >
                    <Ionicons name="add" size={28} color={COLORS.primary} />
                </TouchableOpacity>

                <TextInput
                    ref={inputRef}
                    style={styles.input}
                    value={input}
                    onChangeText={handleInputChange}
                    placeholder="Type a message..."
                    placeholderTextColor={COLORS.textSecondary}
                    multiline
                    maxLength={500}
                    numberOfLines={3}
                    textAlignVertical="center"
                    editable={!isUploading}
                    accessibilityLabel="Message input"
                />

                <TouchableOpacity
                    style={[
                        styles.sendButton,
                        (isUploading || (!input.trim() && !selectedMedia)) && styles.sendButtonDisabled
                    ]}
                    onPress={sendMessage}
                    disabled={isUploading || (!input.trim() && !selectedMedia)}
                    accessibilityLabel="Send message"
                >
                    {isUploading ? (
                        <ActivityIndicator color="white" size="small" />
                    ) : (
                        <Ionicons
                            name="send"
                            size={20}
                            color="white"
                        />
                    )}
                </TouchableOpacity>
            </View>
        </View>
    ), [input, selectedMedia, isUploading, insets, sendMessage, handleInputChange, renderReplyPreview]);

    return (
        <SafeAreaView style={styles.safeArea} edges={['bottom']}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.select({
                    ios: 0,
                    android: 20 + (StatusBar.currentHeight || 0)
                })}
                style={styles.keyboardAvoidingView}
            >
                {renderHeader}

                {forumError && (
                    <View style={styles.errorBanner}>
                        <Ionicons name="warning" size={16} color={COLORS.error} />
                        <AppText style={styles.errorBannerText}>
                            Error loading forum data
                        </AppText>
                    </View>
                )}

                <FlatList
                    ref={flatListRef}
                    data={messages}
                    renderItem={renderMessage}
                    keyExtractor={(item) => item._id}
                    contentContainerStyle={[
                        styles.messageList,
                        { paddingBottom: insets.bottom + 80 }
                    ]}
                    keyboardDismissMode="interactive"
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyList}>
                            <MaterialCommunityIcons
                                name="message-text-outline"
                                size={48}
                                color={COLORS.textSecondary}
                            />
                            <AppText style={styles.emptyListTitle}>No messages yet</AppText>
                            <AppText style={styles.emptyListText}>
                                Start the conversation by sending the first message
                            </AppText>
                        </View>
                    }
                    ListHeaderComponent={renderTypingIndicator}
                    onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
                    onLayout={() => flatListRef.current?.scrollToEnd()}
                />

                {renderInputArea}

                {/* Media Preview Modal */}
                <Modal
                    visible={!!preview}
                    animationType="fade"
                    transparent={false}
                    onRequestClose={() => setPreview(null)}
                    statusBarTranslucent
                >
                    <View style={styles.fullScreenPreview}>
                        <TouchableOpacity
                            onPress={() => setPreview(null)}
                            style={styles.closeButton}
                            accessibilityLabel="Close preview"
                        >
                            <Ionicons name="close" size={32} color="white" />
                        </TouchableOpacity>

                        {preview?.type === 'image' ? (
                            <Image
                                source={{ uri: preview.uri }}
                                style={styles.fullScreenMedia}
                                resizeMode={ResizeMode.CONTAIN}
                            />
                        ) : (
                            <Video
                                source={{ uri: preview?.uri ?? '' }}
                                style={styles.fullScreenMedia}
                                useNativeControls
                                resizeMode={ResizeMode.CONTAIN}
                                shouldPlay
                            />
                        )}
                    </View>
                </Modal>

                {/* Media Options Modal */}
                <Modal
                    transparent
                    visible={showMediaMenu}
                    animationType="slide"
                    onRequestClose={() => setShowMediaMenu(false)}
                >
                    <TouchableOpacity
                        style={styles.modalOverlay}
                        activeOpacity={1}
                        onPress={() => setShowMediaMenu(false)}
                    >
                        <View style={[
                            styles.modalMenu,
                            isLargeScreen && styles.modalMenuLarge
                        ]}>
                            <TouchableOpacity
                                style={styles.menuItem}
                                onPress={handleTakePhoto}
                                accessibilityLabel="Take photo"
                            >
                                <Ionicons name="camera" size={24} color={COLORS.primary} />
                                <AppText style={styles.menuText}>Take Photo</AppText>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.menuItem}
                                onPress={handleChooseImage}
                                accessibilityLabel="Choose image"
                            >
                                <Ionicons name="image" size={24} color={COLORS.primary} />
                                <AppText style={styles.menuText}>Choose Image</AppText>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.menuItem}
                                onPress={handleChooseVideo}
                                accessibilityLabel="Choose video"
                            >
                                <Ionicons name="videocam" size={24} color={COLORS.primary} />
                                <AppText style={styles.menuText}>Choose Video</AppText>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </Modal>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

// Modern, responsive styles
const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    keyboardAvoidingView: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: COLORS.card,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 3,
    },
    headerLarge: {
        paddingHorizontal: 24,
    },
    backButton: {
        marginRight: 16,
    },
    headerImage: {
        width: 48,
        height: 48,
        borderRadius: 24,
        marginRight: 16,
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.text,
        marginBottom: 2,
    },
    headerTitlePlaceholder: {
        width: 140,
        height: 20,
        borderRadius: 4,
        marginBottom: 8,
    },
    headerDescriptionPlaceholder: {
        width: 180,
        height: 14,
        borderRadius: 4,
    },
    headerDescription: {
        fontSize: 14,
        color: COLORS.textSecondary,
    },
    headerFallback: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    infoButton: {
        marginLeft: 16,
    },
    messageList: {
        paddingHorizontal: 16,
        paddingTop: 8,
        flexGrow: 1,
    },
    emptyList: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
    },
    emptyListTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.text,
        marginTop: 16,
        marginBottom: 8,
    },
    emptyListText: {
        fontSize: 14,
        color: COLORS.textSecondary,
        textAlign: 'center',
    },
    messageRow: {
        flexDirection: 'row',
        marginVertical: 6,
        alignItems: 'flex-end',
    },
    messageRowLarge: {
        maxWidth: '80%',
        alignSelf: 'flex-start',
    },
    messageRowLeft: {
        justifyContent: 'flex-start',
    },
    messageRowRight: {
        justifyContent: 'flex-end',
    },
    messageContent: {
        flex: 1,
        marginHorizontal: 8,
    },
    usernameText: {
        fontSize: 12,
        color: COLORS.textSecondary,
        marginBottom: 2,
        marginLeft: 8,
    },
    messageBubble: {
        maxWidth: '100%',
        padding: 12,
        borderRadius: 18,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 1,
    },
    bubbleLeft: {
        backgroundColor: COLORS.incomingMessage,
        borderBottomLeftRadius: 4,
    },
    bubbleRight: {
        backgroundColor: COLORS.outgoingMessage,
        borderBottomRightRadius: 4,
    },
    pendingBubble: {
        opacity: 0.7,
    },
    errorBubble: {
        backgroundColor: '#FFEBEE',
    },
    messageText: {
        fontSize: 16,
        lineHeight: 22,
    },
    messageTextLeft: {
        color: COLORS.text,
    },
    messageTextRight: {
        color: COLORS.text,
    },
    timeText: {
        fontSize: 11,
        marginTop: 4,
        opacity: 0.6,
    },
    timeTextLeft: {
        textAlign: 'left',
        color: COLORS.textSecondary,
    },
    timeTextRight: {
        textAlign: 'right',
        color: COLORS.textSecondary,
    },
    messageMedia: {
        width: 250,
        height: 250,
        borderRadius: 12,
        marginTop: 8,
    },
    avatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        overflow: 'hidden',
    },
    avatarImage: {
        width: '100%',
        height: '100%',
    },
    avatarFallback: {
        width: '100%',
        height: '100%',
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarFallbackText: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 14,
    },
    swipeAction: {
        backgroundColor: COLORS.primaryLight,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 16,
        marginVertical: 6,
        borderRadius: 12,
    },
    swipeActionText: {
        color: '#fff',
        fontSize: 12,
        marginTop: 4,
    },
    inputWrapper: {
        backgroundColor: COLORS.card,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingTop: 8,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    mediaButton: {
        padding: 8,
        marginRight: 8,
    },
    input: {
        flex: 1,
        fontSize: 16,
        backgroundColor: COLORS.background,
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: Platform.OS === 'ios' ? 12 : 8,
        marginHorizontal: 8,
        maxHeight: 120,
        color: COLORS.text,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: COLORS.primary,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 8,
    },
    sendButtonDisabled: {
        opacity: 0.5,
    },
    previewContainer: {
        position: 'relative',
        backgroundColor: '#000',
        marginHorizontal: 16,
        marginBottom: 8,
        borderRadius: 12,
        overflow: 'hidden',
    },
    previewImage: {
        width: 120,
        height: 120,
    },
    previewVideo: {
        width: 120,
        height: 120,
    },
    removePreview: {
        position: 'absolute',
        top: 8,
        right: 8,
        backgroundColor: 'rgba(0,0,0,0.5)',
        borderRadius: 16,
        width: 32,
        height: 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalMenu: {
        backgroundColor: COLORS.card,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 40,
    },
    modalMenuLarge: {
        maxWidth: 400,
        alignSelf: 'center',
        borderRadius: 20,
        marginBottom: 20,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    menuText: {
        fontSize: 16,
        color: COLORS.text,
        marginLeft: 16,
    },
    fullScreenPreview: {
        flex: 1,
        backgroundColor: 'black',
        justifyContent: 'center',
    },
    fullScreenMedia: {
        width: '100%',
        height: '100%',
    },
    closeButton: {
        position: 'absolute',
        top: Platform.OS === 'ios' ? 60 : 40,
        right: 20,
        zIndex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        borderRadius: 20,
        padding: 8,
    },
    playIconOverlay: {
        position: 'absolute',
        top: '40%',
        left: '40%',
    },
    errorText: {
        color: COLORS.error,
        fontSize: 12,
        marginTop: 4,
    },
    errorBanner: {
        backgroundColor: '#FFEBEE',
        padding: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorBannerText: {
        color: COLORS.error,
        marginLeft: 8,
    },
    replyContainer: {
        padding: 8,
        borderLeftWidth: 3,
        marginBottom: 8,
        backgroundColor: 'rgba(0,0,0,0.05)',
        borderRadius: 8,
    },
    replyContainerLeft: {
        borderLeftColor: COLORS.primary,
    },
    replyContainerRight: {
        borderLeftColor: COLORS.accent,
    },
    replyToText: {
        fontSize: 12,
        color: COLORS.textSecondary,
        fontWeight: '600',
        marginBottom: 2,
    },
    replyContent: {
        fontSize: 12,
        color: COLORS.textSecondary,
    },
    replyPreviewContainer: {
        flexDirection: 'row',
        backgroundColor: COLORS.background,
        padding: 12,
        marginHorizontal: 16,
        marginBottom: 8,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    replyPreviewContent: {
        flex: 1,
    },
    replyPreviewContentText: {
        fontSize: 12,
        color: COLORS.textSecondary,
    },
    replyPreviewText: {
        fontSize: 12,
        color: COLORS.primary,
        fontWeight: '600',
        marginBottom: 2,
    },
    cancelReplyButton: {
        marginLeft: 12,
    },
    typingIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        backgroundColor: COLORS.typingIndicator,
        borderRadius: 18,
        alignSelf: 'flex-start',
        marginBottom: 8,
        marginLeft: 8,
    },
    typingText: {
        fontSize: 12,
        color: COLORS.textSecondary,
        fontStyle: 'italic',
        marginLeft: 8,
    },
});

export default ChatScreen;