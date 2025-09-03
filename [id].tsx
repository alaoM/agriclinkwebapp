//  things to fix
// 1. input field is covered by the android default navigation menu. I did nt verify on ios, 
//  2. [Resolved] Option to remove/change selected image for sending is now available in the UI.

// 2. Reply to message only works on local, when i send close the forum and come back, i cannot find the reply aspect
//  3. Grouping of messaging according to yesterday, today, 2 days ago etc not working
//  4. on Click of image, it should display the image bigger
//  5. there is a socket to check for typing state. I havent added it too socket.emit('typing', true);   true when typing
//  socket.emit('typing', false);  //false when stopped
//  socket.emit('forum_typing', {
//    forumId: forumId,
//    isTyping: true  // or false
//  });
//  6. instead of using useEffect to fetch which reloads every time i mount the compoen, i have been using react query for other fetching like i used it to fetch weather conditions Here. Please translate the useEffect to react query if possible 



import { AppText } from '@/components/AppText';
import SwipeableRow from '@/components/SwipeableRow';
import { useAuth } from '@/contexts/AuthContext';
import useForumSocket from '@/hooks/useForumSocket';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SectionList,
  StatusBar,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import Reanimated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

/* -------------------------------------------------- */
/* Constants                                          */
/* -------------------------------------------------- */
const STATUS_TOP = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 16;
const GREEN = '#2E7D32', GRAY = '#F1F1F1', BG = '#FFF';
const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';

/* -------------------------------------------------- */
/* Types                                              */
/* -------------------------------------------------- */
interface Msg {
  id: string;
  senderId: string;
  senderName: string;
  avatar?: string | null;
  ts: number;
  text?: string;
  image?: string | null;
  replyTo?: Msg | null;
  pending?: boolean;
}

/* -------------------------------------------------- */
/* Helpers                                            */
/* -------------------------------------------------- */
const makeMsg = (raw: any): Msg => ({
  id: raw._id,
  senderId: raw.user?._id ?? 'anon',
  senderName: raw.user?.username ?? raw.user?.email ?? 'Anon',
  avatar: raw.user?.profilePhoto ?? null,
  ts: new Date(raw.createdAt).getTime(),
  text: raw.content,
  image: raw.image,
  replyTo: null,
});



const groupMessagesByDate = (messages: Msg[]) => {
  const groups: { [date: string]: Msg[] } = {};
  for (const msg of messages) {
    const date = format(new Date(msg.ts), 'yyyy-MM-dd');
    if (!groups[date]) groups[date] = [];
    groups[date].push(msg);
  }
  // Sort by date ascending
  return Object.entries(groups)
    .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
    .map(([date, data]) => ({ title: date, data }));
};




/* -------------------------------------------------- */
/* Component                                          */
/* -------------------------------------------------- */

// let typingTimeout: any;

// Helper to label days as "Today", "Yesterday", etc.
function dayLabel(ts: number) {
  const now = new Date();
  const date = new Date(ts);
  const diff = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return format(date, 'MMM d, yyyy');
}

type ForumResponse = {
  forum: {
    topic: string;
    description?: string;
    image?: string | null;
  };
  messages: any[]; // ideally you’d type this as `ForumMessage[]`
};

interface FetchForumDataParams {
  forumId: string;
  token: string;
}

interface Forum {
  topic: string;
  description?: string;
  image?: string | null;
}

interface ForumMessageRaw {
  _id: string;
  user?: {
    _id?: string;
    username?: string;
    email?: string;
    profilePhoto?: string | null;
  };
  createdAt: string;
  content?: string;
  image?: string | null;
  replyTo?: string;
}

// interface ForumResponse {
//   forum: Forum;
//   messages: ForumMessageRaw[];
// }

const fetchForumData = async (
  forumId: string,
  token: string
): Promise<ForumResponse> => {
  const res = await fetch(`${API_BASE}/api/forum/get/messages/${forumId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const json = await res.json();
  if (!json.success) throw new Error('Fetch error');
  return json as ForumResponse;
};


 
export default function TopicChat() {
  const { id: forumId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token, user } = useAuth();
  const { socket, isConnected } = useForumSocket();

  const listRef = useRef<SectionList<Msg, { title: string; data: Msg[] }>>(null);
  const typingTimeout = useRef<NodeJS.Timeout | number | null>(null);

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [forumName, setForumName] = useState('');
  const [forumDesc, setForumDesc] = useState('');
  const [forumImage, setForumImage] = useState<string | null>(null);
const { data, isLoading } = useQuery<ForumResponse>({
  queryKey: ['forum', forumId, token],
  queryFn: ({ queryKey }) => {
    const [_key, forumId, token] = queryKey as [string, string, string];
    return fetchForumData(forumId, token);
  },
  enabled: !!forumId && !!token,
});

useEffect(() => {
  if (data) {
    const f = data.forum;
    setForumName(f.topic);
    setForumDesc(f.description ?? '');
    setForumImage(f.image ?? null);
    setMsgs(data.messages.map(makeMsg)); // make sure `makeMsg` accepts each item in `messages`
  }
}, [data]);



  // useEffect(() => {
  //   if (!forumId || !token) return;
  //   (async () => {
  //     try {
  //       const res = await fetch(`${API_BASE}/api/forum/get/messages/${forumId}`, {
  //         headers: { Authorization: `Bearer ${token}` },
  //       });
  //       const json = await res.json();
  //       if (json?.success) {
  //         const f = json.forum;
  //         setForumName(f.topic ?? 'Untitled Forum');
  //         setForumDesc(f.description ?? '');
  //         setForumImage(f.image ?? null);
  //         const formatted: Msg[] = json.messages.map(makeMsg);
  //         setMsgs(formatted);
  //       }
  //     } catch (err) {
  //       console.warn('[forum-meta]', err);
  //     } finally {
  //       setLoading(false);
  //     }
  //   })();
  // }, [forumId, token]);

  useEffect(() => {
    if (!socket || !forumId) return;
    socket.emit('join_forum', forumId);
    socket.emit('get_forum_history', forumId);

    const historyHandler = (history: any[]) => setMsgs(history.map(makeMsg));

    const msgHandler = (raw: any) => {
      setMsgs((prev) => [...prev, { ...makeMsg(raw), replyTo: prev.find((m) => m.id === raw.replyTo) ?? null }]);
    };

    socket.on('forum_history', historyHandler);
    socket.on('forum_message', msgHandler);

    return () => {
      socket.emit('leave_forum', forumId);
      socket.off('forum_history', historyHandler);
      socket.off('forum_message', msgHandler);
    };
  }, [socket, forumId]);


  const sections = groupMessagesByDate(msgs);

  const sendMessage = React.useCallback(
    async () => {
      if (!socket || (!text.trim() && !imageUri)) return;

      let imageUrl: string | null = null;
      if (imageUri) {
        const formData = new FormData();
        formData.append('image', { uri: imageUri, type: 'image/jpeg', name: 'chat.jpg' } as any);
        const res = await fetch(`${API_BASE}/api/forum/upload/chat-image`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const j = await res.json();
        imageUrl = j?.url ?? null;
      }

      const optimistic: Msg = {
        id: `temp-${Date.now()}`,
        senderId: user?.id ?? 'me',
        senderName: user?.username ?? user?.email ?? 'Me',
        // avatar: user?.profilePhoto ?? null,
        ts: Date.now(),
        text: text.trim() || undefined,
        image: imageUrl,
        replyTo,
        pending: true,
      };

      setMsgs((prev) => [...prev, optimistic]);

      if (sections.length > 0) {
        const lastSectionIndex = sections.length - 1;
        const lastItemIndex = sections[lastSectionIndex].data.length - 1;
        listRef.current?.scrollToLocation({
          sectionIndex: lastSectionIndex,
          itemIndex: lastItemIndex,
          animated: true,
          viewPosition: 1,
        });
      }

      socket.emit('forum_message', {
        forumId,
        content: text.trim(),
        image: imageUrl,
        replyTo: replyTo?.id,
      });

      setText('');
      setReplyTo(null);
      setImageUri(null);
    },
    [socket, forumId, text, imageUri, token, user, replyTo, msgs, sections]
  );

  /* const sendMessage = () => {
    if (input.trim() === '' && !selectedImage && !selectedVideo) return;
    const newMessage = {
      id: Date.now().toString(),
      senderId: user?.id ?? 'me',
      senderName: user?.username ?? user?.email ?? 'Me',
      avatar: user?.profilePhoto ?? null,
      ts: Date.now(),
      text: input.trim() || undefined,
      image: selectedImage || undefined,
      video: selectedVideo || undefined,
      replyTo: null,
    };
    setMessages((prev) => [newMessage, ...prev]);
    socket.emit('forum_message', newMessage);
    setInput('');
    setSelectedImage(null);
    setSelectedVideo(null);
    setShowMediaMenu(false);
  }; */


  // Render a single message row
  const renderRow = ({ item }: { item: Msg }) => {
    const isMine = item.senderId === user?.id;
    return (
      <SwipeableRow
        onSwipeOpen={(dir) => dir === 'right' && setReplyTo(item)}
        threshold={50}
      >
        <View style={[styles.row, isMine && styles.rowRev]}>
          {/* Avatar */}
          {item.avatar ? (
            <Image source={{ uri: item.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <AppText style={{ color: '#fff', fontWeight: '700' }}>
                {item.senderName[0]?.toUpperCase() ?? 'A'}
              </AppText>
            </View>
          )}
          {/* Message bubble */}
          <Pressable
            style={[
              styles.bubble,
              isMine ? styles.bOut : styles.bIn,
            ]}
            onLongPress={() => setReplyTo(item)}
          >
            {item.replyTo && (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <AppText style={styles.replyText} numberOfLines={1}>
                  ↪ {item.replyTo.senderName}:
                </AppText>
                {item.replyTo.image ? (
                  <Pressable onPress={() => setViewerUri(item.replyTo!.image!)}>
                    <Image source={{ uri: item.replyTo!.image! }} style={[styles.img, { width: 40, height: 28, marginLeft: 4 }]} />
                  </Pressable>
                ) : (
                  <AppText style={styles.replyText} numberOfLines={1}> {item.replyTo.text ?? 'image'}</AppText>
                )}
              </View>
            )}
            {item.image ? (
              <Pressable onPress={() => setViewerUri(item.image!)}>
                <Image source={{ uri: item.image }} style={styles.img} />
              </Pressable>
            ) : (
              <AppText>{item.text}</AppText>
            )}
            {item.pending && <AppText style={styles.pending}>…</AppText>}
          </Pressable>
        </View>
      </SwipeableRow>
    );
  };

  /* ---------- swipe left‑action (slide in) ---------- */
  const ReplySlide = (_p: SharedValue<number>, dragX: SharedValue<number>) => {
    const rStyle = useAnimatedStyle(() => ({ transform: [{ translateX: dragX.value + 60 }] }));
    return (
      <Reanimated.View style={[styles.replySlide, rStyle]}>
        <Feather name="corner-up-left" size={22} color="#FFF" />
      </Reanimated.View>
    );
  };
  // Removed AsyncStorage.getItem('replyTo') effect as replyTo is not persisted

 

  // Scroll to bottom when msgs change
  useEffect(() => {
    if (sections.length > 0) {
      const lastSectionIndex = sections.length - 1;
      const lastItemIndex = sections[lastSectionIndex].data.length - 1;
      listRef.current?.scrollToLocation({
        sectionIndex: lastSectionIndex,
        itemIndex: lastItemIndex,
        animated: true,
        viewPosition: 1,
      });
    }
  }, [sections, msgs.length]);





  async function pickImage() {
    // Ask for permission if not already granted
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Permission to access media library is required!');
      return;
    }
    // Launch image picker
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setImageUri(result.assets[0].uri);
    }
  }
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: BG }}>
      <View style={[styles.inRow, { paddingBottom: Platform.OS === 'android' ? 8 : 0 }]}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* header */}
          <View style={styles.headerWrap}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
              <Ionicons name="chevron-back" size={28} color={GREEN} />
            </TouchableOpacity>
            {forumImage && typeof forumImage === 'string' && forumImage.length > 0 ? (
              <Image source={{ uri: forumImage }} style={styles.headerImg} />
            ) : (
              <View style={[styles.headerImg, styles.headerImgFallback]}>
                <AppText style={{ color: '#fff', fontWeight: '700' }}>{forumName[0]?.toUpperCase()}</AppText>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <AppText style={styles.headerTitle}>{forumName}</AppText>
              <AppText style={styles.headerDesc} numberOfLines={1}>{forumDesc}</AppText>
            </View>
            <View style={[styles.dot, isConnected ? styles.dotOn : styles.dotOff]} />
          </View>

          {isLoading && <AppText style={{ marginTop: 20, color: GREEN }}>Loading...</AppText>}


          <SectionList
            ref={listRef}
            sections={sections}
            renderSectionHeader={({ section }) => (
              <View style={styles.dateBar}>
                <AppText style={styles.dateTxt}>
                  {dayLabel(new Date(section.title).getTime())}
                </AppText>
              </View>
            )}
            renderItem={({ item }) => renderRow({ item })}
            keyExtractor={(m) => m.id}
            onEndReachedThreshold={0.02}
            onEndReached={() => { }}
            contentContainerStyle={{
              padding: 10,
              paddingBottom: Platform.OS === 'android' ? 220 : 150, // extra space for Android nav bar
            }}
            getItemLayout={(_data, index) => ({
              length: 80, // approximate row height (adjust as needed)
              offset: 80 * index,
              index,
            })}
            onScrollToIndexFailed={({ index, highestMeasuredFrameIndex, averageItemLength }) => {
              // Scroll to the last measured index if failed
              if (listRef.current && highestMeasuredFrameIndex >= 0) {
                listRef.current.scrollToLocation({
                  sectionIndex: sections.length - 1,
                  itemIndex: highestMeasuredFrameIndex,
                  animated: true,
                });
              }
            }}
          />

          {replyTo && (
            <View style={styles.replyBar}>
              <AppText numberOfLines={1} style={{ flex: 1 }}>
                Replying to <AppText style={{ fontWeight: '700' }}>{replyTo.senderName}</AppText>: {replyTo.text ?? 'image'}
              </AppText>
              <TouchableOpacity onPress={() => setReplyTo(null)}>
                <Ionicons name="close" size={18} color="#444" />
              </TouchableOpacity>
            </View>
          )}

          {imageUri && (
            <View style={styles.imagePreview}>
              <Image source={{ uri: imageUri }} style={styles.img} />
              <TouchableOpacity
                style={styles.removeImageBtn}
                onPress={() => setImageUri(null)}>
                <Ionicons name="close-circle" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
          )}


            <View
            style={[
              styles.inRow,
              {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: Platform.OS === 'android' ? 24 : 0, // 24 for Android nav bar height, adjust as needed
              backgroundColor: BG,
              zIndex: 10,
              marginHorizontal: 0,
              borderRadius: 0,
              paddingBottom: Platform.OS === 'android' ? 16 : 8,
              paddingTop: 8,
              },
            ]}
            >
            <TouchableOpacity onPress={pickImage} style={{ padding: 4 }}>
              <Ionicons name="image" size={22} color={GREEN} />
            </TouchableOpacity>
            <TextInput
              style={styles.input}
              placeholder="Write a message…"
              value={text}
              onChangeText={t => {
              setText(t);
              if (socket && forumId) {
                socket.emit('forum_typing', { forumId, isTyping: true });
                if (typingTimeout.current) clearTimeout(typingTimeout.current);
                typingTimeout.current = setTimeout(() => socket.emit('forum_typing', { forumId, isTyping: false }), 2000);
              }
              }}
              onBlur={() => socket?.emit('forum_typing', { forumId, isTyping: false })}
              onFocus={() => socket?.emit('forum_typing', { forumId, isTyping: true })}
              onSubmitEditing={sendMessage}
              returnKeyType="send"
            />
            <TouchableOpacity
              style={[styles.sendBtn, !(text.trim() || imageUri) && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!(text.trim() || imageUri)}
            >
              <Ionicons name="send" size={16} color="#FFF" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG, paddingTop: STATUS_TOP },
  headerWrap: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12,
    paddingVertical: 10, gap: 10, borderBottomColor: '#E0E0E0',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { paddingRight: 4 },
  headerImg: { width: 40, height: 40, borderRadius: 20, backgroundColor: GREEN },
  headerImgFallback: { justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '600', color: '#222' },
  headerDesc: { fontSize: 12, color: '#666' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotOn: { backgroundColor: '#4CAF50' },
  dotOff: { backgroundColor: '#F44336' },
  row: { flexDirection: 'row', paddingHorizontal: 12, marginVertical: 4 },
  rowRev: { flexDirection: 'row-reverse' },
  avatar: { width: 28, height: 28, borderRadius: 14, marginHorizontal: 6 },
  avatarFallback: { backgroundColor: GREEN, justifyContent: 'center', alignItems: 'center' },
  bubble: { maxWidth: '78%', padding: 10, borderRadius: 14, position: 'relative' },
  bIn: { backgroundColor: GRAY, borderTopLeftRadius: 0 },
  bOut: { backgroundColor: '#C8E6C9', borderTopRightRadius: 0 },
  img: { width: 180, height: 120, borderRadius: 8 },
  pending: { position: 'absolute', bottom: 4, right: 8, fontSize: 10, color: '#555' },
  replyText: { fontSize: 12, color: '#555', marginBottom: 4, fontStyle: 'italic' },
  inRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: GRAY, borderRadius: 24,
    marginHorizontal: 8, marginBottom: 6, paddingHorizontal: 14, paddingVertical: 6,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 6, marginHorizontal: 8, color: '#000' },
  sendBtn: { backgroundColor: GREEN, borderRadius: 20, padding: 10 },
  sendBtnDisabled: { opacity: 0.4 },
  replyBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#EBEBEB', paddingHorizontal: 14, paddingVertical: 6,
    marginHorizontal: 8, borderRadius: 10,
  },
  replySlide: {
    width: 60, height: '100%',
    justifyContent: 'center', alignItems: 'center'

  },

  dateBar: { alignItems: 'center', marginVertical: 8 },
  dateTxt: {
    fontSize: 12, color: '#666', backgroundColor: '#E0E0E0', paddingHorizontal: 12,
    paddingVertical: 2, borderRadius: 10
  },
  imagePreview: { position: 'relative', alignItems: 'center', margin: 8 },
  removeImageBtn: { position: 'absolute', top: 4, right: 4 },
});
