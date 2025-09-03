import { AppText } from '@/components/AppText';
import SwipeableRow from '@/components/SwipeableRow';
import { useAuth } from '@/contexts/AuthContext';
import useForumSocket from '@/hooks/useForumSocket';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { ResizeMode, Video } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import * as MediaLibrary from 'expo-media-library';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StatusBar,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Pressable } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ShimmerPlaceHolder from 'react-native-shimmer-placeholder';

const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';
const STATUS_TOP = Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) + 8 : 16;

// Type definitions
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


    // State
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



    // Forum data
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



            //  setMessages(prev => [...prev, optimisticMessage ]);  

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

    // Message component
    const renderMessage = useCallback(({ item }: { item: Message }) => {
        const isMe = item.user?._id === user?.id;
        const isPending = (item as any).pending;
        const hasError = (item as any).error;

        const messageContent = (
            <View style={[styles.messageRow, isMe ? styles.messageRowRight : styles.messageRowLeft]}>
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
                            onPress={() => {
                                
                                setPreview({ uri: item.image!, type: 'image' });
                            }}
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
                            onPress={() => {
                               
                                setPreview({ uri: item.video!, type: 'video' });
                            }}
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

                    {hasError && (
                        <AppText style={styles.errorText}>Failed to send</AppText>
                    )}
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
            // When preview is open, render without swipeable functionality
            messageContent
        ) : (
            // When no preview is open, render with swipeable functionality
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
    }, [user, preview]);

    // Header component
    const renderHeader = useMemo(() => (
        isLoading ? (
            <View style={styles.header}>
                <TouchableOpacity onPress={router.back} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#000" />
                </TouchableOpacity>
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
            </View>
        ) : (
            <View style={styles.header}>
                <TouchableOpacity onPress={router.back} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#000" />
                </TouchableOpacity>
                {forumImage ? (
                    <Image
                        source={{ uri: forumImage }}
                        style={styles.headerImage}
                        accessibilityLabel="Forum image"
                    />
                ) : (
                    <View style={styles.headerFallback}>
                        <AppText style={styles.headerFallbackText}>
                            {forumName.charAt(0).toUpperCase()}
                        </AppText>
                    </View>
                )}

                <View style={styles.headerTextContainer}>
                    <AppText style={styles.headerTitle} numberOfLines={1}>{forumName}</AppText>
                    {forumDesc && (
                        <AppText style={styles.headerDescription} numberOfLines={1}>
                            {forumDesc}
                        </AppText>
                    )}
                </View>
            </View>
        )
    ), [isLoading, forumImage, forumName, forumDesc]);

    // Typing indicator component
    const renderTypingIndicator = useMemo(() => {
        if (typingUsers.length === 0) return null;

        const names = typingUsers.map(u => u.username).join(', ');
        return (
            <View style={styles.typingIndicator}>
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
                <TouchableOpacity onPress={cancelReply} style={styles.cancelReplyButton}>
                    <Ionicons name="close" size={20} color="#666" />
                </TouchableOpacity>
            </View>
        );
    }, [replyingTo, cancelReply]);

    // Input area component
    const renderInputArea = useMemo(() => (
       <>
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
                            accessibilityLabel="Selected video"
                        />
                    )}
                    <TouchableOpacity
                        onPress={() => setSelectedMedia(null)}
                        style={styles.removePreview}
                        accessibilityLabel="Remove media"
                    >
                        <Ionicons name="close" size={24} color="white" />
                    </TouchableOpacity>
                </View>
            )}

            <View style={[styles.inputContainer, { marginBottom: insets.bottom + 8 }]}>
                <TouchableOpacity
                    onPress={() => setShowMediaMenu(true)}
                    style={styles.mediaButton}
                    accessibilityLabel="Media options"
                >
                    <Ionicons name="add" size={28} color="#0b93f6" />
                </TouchableOpacity>

                <TextInput
                    style={styles.input}
                    value={input}
                    onChangeText={handleInputChange}
                    placeholder="Type a message..."
                    placeholderTextColor="#999"
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    editable={!isUploading}
                    accessibilityLabel="Message input"
                />

                <TouchableOpacity
                    style={[
                        styles.sendButton,
                        (isUploading || (!input.trim() && !selectedMedia)) && styles.disabledButton
                    ]}
                    onPress={sendMessage}
                    disabled={isUploading || (!input.trim() && !selectedMedia)}
                    accessibilityLabel="Send message"
                >
                    {isUploading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Ionicons name="send" size={20} color="white" />
                    )}
                </TouchableOpacity>
            </View>
      </>
    ), [input, selectedMedia, isUploading, insets, sendMessage, handleInputChange, renderReplyPreview]);

    return (
        <SafeAreaView style={styles.safeArea} edges={['bottom']}>
             <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.select({
                ios: 0,
                android: 20 + (StatusBar.currentHeight || 0) + insets.bottom
            })}
            style={{ flex: 1 }}
        >
 
            {renderHeader}

            {forumError && (
                <View style={styles.errorBanner}>
                    <AppText style={styles.errorBannerText}>
                        Error loading forum data
                    </AppText>
                </View>
            )}

            <FlatList
                data={[...messages]} // Newest messages at the bottom
                renderItem={renderMessage}
                keyExtractor={(item) => item._id}
                contentContainerStyle={[styles.messageList, { paddingBottom: insets.bottom + 60 }]}
                keyboardDismissMode="interactive"
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                    <View style={styles.emptyList}>
                        <AppText style={styles.emptyListText}>No messages yet</AppText>
                    </View>
                }
                ListHeaderComponent={renderTypingIndicator}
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
                <AppText style={{ color: 'white' }}>Modal is visible</AppText>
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
                            accessibilityLabel="Full screen image"
                            onError={(e) => console.log('Image loading error:', e.nativeEvent.error)}
                        />

                    ) : (
                        <Video
                            source={{ uri: preview?.uri ?? '' }}
                            style={styles.fullScreenMedia}
                            useNativeControls
                            resizeMode={ResizeMode.CONTAIN}
                            shouldPlay
                            accessibilityLabel="Full screen video"
                            onError={(e) => console.log('Video loading error:', e)}
                        />
                    )}
                </View>
            </Modal>

            {/* Media Options Modal */}
            <Modal
                transparent
                visible={showMediaMenu}
                animationType="fade"
                onRequestClose={() => setShowMediaMenu(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowMediaMenu(false)}
                >
                    <View style={styles.modalMenu}>
                        <TouchableOpacity
                            style={styles.menuItem}
                            onPress={handleTakePhoto}
                            accessibilityLabel="Take photo"
                        >
                            <Ionicons name="camera" size={24} style={styles.menuIcon} />
                            <AppText style={styles.menuText}>Take Photo</AppText>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.menuItem}
                            onPress={handleChooseImage}
                            accessibilityLabel="Choose image"
                        >
                            <Ionicons name="image" size={24} style={styles.menuIcon} />
                            <AppText style={styles.menuText}>Choose Image</AppText>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.menuItem}
                            onPress={handleChooseVideo}
                            accessibilityLabel="Choose video"
                        >
                            <Ionicons name="videocam" size={24} style={styles.menuIcon} />
                            <AppText style={styles.menuText}>Choose Video</AppText>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>
             </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

// Styles
const styles = StyleSheet.create({
    safeArea: {
        paddingTop: STATUS_TOP,
        flex: 1,
        backgroundColor: '#f4f4f4',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        backgroundColor: '#fff',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: '#eee',
    },
    backButton: {
        marginRight: 12,
    },
    headerImage: {
        width: 48,
        height: 48,
        borderRadius: 24,
        marginRight: 12,
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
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
        color: '#555',
        marginTop: 2,
    },
    headerFallback: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#0b93f6',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    headerFallbackText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#fff',
    },
    messageList: {
        paddingHorizontal: 12,
        paddingBottom: 8,
        flexGrow: 1,
    },
    emptyList: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyListText: {
        fontSize: 16,
        color: '#999',
    },
    messageRow: {
        flexDirection: 'row',
        marginVertical: 4,
        alignItems: 'flex-end',
    },
    messageRowLeft: {
        justifyContent: 'flex-start',
    },
    messageRowRight: {
        justifyContent: 'flex-end',
    },
    messageBubble: {
        maxWidth: '80%',
        padding: 10,
        borderRadius: 12,
        marginBottom: 6,
    },
    bubbleLeft: {
        backgroundColor: '#fff',
        borderBottomLeftRadius: 0,
    },
    bubbleRight: {
        backgroundColor: '#DCF8C5',
        borderBottomRightRadius: 0,
    },
    pendingBubble: {
        opacity: 0.7,
    },
    errorBubble: {
        backgroundColor: '#FFD1D1',
    },
    messageText: {
        fontSize: 16,
    },
    messageTextLeft: {
        color: '#000',
    },
    messageTextRight: {
        color: '#000',
    },
    messageMedia: {
        width: 200,
        height: 200,
        borderRadius: 8,
        marginTop: 6,
    },
    inputContainer: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        paddingHorizontal: 10,
        paddingVertical: 8,
        alignItems: 'center',
        borderTopWidth: StyleSheet.hairlineWidth,
        borderColor: '#ddd',
    },
    mediaButton: {
        padding: 8,
    },
    input: {
        flex: 1,
        fontSize: 16,
        backgroundColor: '#f1f1f1',
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 8,
        marginHorizontal: 8,
        maxHeight: 100,
         color: '#000',
    },
    sendButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#0b93f6',
        justifyContent: 'center',
        alignItems: 'center',
    },
    disabledButton: {
        opacity: 0.5,
    },
    previewContainer: {
        position: 'relative',
        backgroundColor: '#000',
        marginHorizontal: 10,
        marginBottom: 6,
        borderRadius: 8,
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
        borderRadius: 12,
        width: 24,
        height: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        overflow: 'hidden',
        marginHorizontal: 6,
    },
    avatarImage: {
        width: '100%',
        height: '100%',
    },
    avatarFallback: {
        width: '100%',
        height: '100%',
        backgroundColor: '#999',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarFallbackText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
        padding: 20,
    },
    modalMenu: {
        backgroundColor: '#fff',
        borderRadius: 12,
        paddingVertical: 8,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: '#eee',
    },
    menuIcon: {
        marginRight: 12,
        color: '#555',
    },
    menuText: {
        fontSize: 16,
        color: '#333',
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
        top: 50,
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
    pendingIndicator: {
        position: 'absolute',
        top: 5,
        right: 5,
    },
    errorText: {
        color: 'red',
        fontSize: 12,
        marginTop: 4,
    },
    errorBanner: {
        backgroundColor: '#FFD1D1',
        padding: 8,
        alignItems: 'center',
    },
    errorBannerText: {
        color: 'red',
    },
    replyContainer: {
        padding: 8,
        borderLeftWidth: 3,
        marginBottom: 4,
        backgroundColor: 'rgba(0,0,0,0.05)',
        borderRadius: 4,
    },
    replyContainerLeft: {
        borderLeftColor: '#0b93f6',
    },
    replyContainerRight: {
        borderLeftColor: '#34B7F1',
    },
    replyToText: {
        fontSize: 12,
        color: '#666',
        fontWeight: 'bold',
    },
    replyContent: {
        fontSize: 12,
        color: '#666',
    },
    replyPreviewContainer: {
        flexDirection: 'row',
        backgroundColor: '#f1f1f1',
        padding: 8,
        marginHorizontal: 10,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    replyPreviewContent: {
        flex: 1,
    },
    replyPreviewContentText: {
        fontSize: 12,
        color: '#666',
    },
    replyPreviewText: {
        fontSize: 12,
        color: '#0b93f6',
        fontWeight: 'bold',
    },
    cancelReplyButton: {
        marginLeft: 8,
    },
    typingIndicator: {
        padding: 8,
        backgroundColor: '#f1f1f1',
        borderRadius: 12,
        alignSelf: 'flex-start',
        marginBottom: 8,
    },
    typingText: {
        fontSize: 12,
        color: '#666',
        fontStyle: 'italic',
    },
});

export default ChatScreen;