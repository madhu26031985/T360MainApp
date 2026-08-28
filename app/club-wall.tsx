import { createElement, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { WebView } from 'react-native-webview';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Film,
  Heart,
  Home,
  Image as ImageIcon,
  Images,
  Link as LinkIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Settings,
  Type,
  UserPlus,
  Users,
  Youtube,
} from 'lucide-react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { isUserExComm } from '@/lib/excommAccess';
import { avatarUrlForDisplay } from '@/lib/avatarDisplayUrl';
import { initialsFromName } from '@/lib/networkAvatarPolicy';
import {
  CLUB_WALL_MAX_CAPTION,
  CLUB_WALL_MAX_LOCATION,
  CLUB_WALL_MAX_MEDIA,
  addClubWallComment,
  createClubWallPost,
  deleteClubWallPost,
  fetchClubWallMembers,
  fetchClubWallPosts,
  formatClubWallRelativeTime,
  normalizeExternalUrl,
  parseYoutubeId,
  toggleClubWallLike,
  toggleClubWallSave,
  youtubeEmbedUrl,
  type ClubWallMedia,
  type ClubWallMember,
  type ClubWallPickedMedia,
  type ClubWallPost,
} from '@/lib/clubWallData';

const DOCK_ICON = 16;
const HEART = '#E11D48';
const MUTED = '#6B7280';
const LINE = '#E5E7EB';
const FEED_BG = '#F4F2EE';

export default function ClubWallScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isExComm = isUserExComm(user);
  const clubId = user?.currentClubId ?? null;
  const userId = user?.id ?? null;
  const captionRef = useRef<TextInput>(null);
  const locationRef = useRef<TextInput>(null);

  const [posts, setPosts] = useState<ClubWallPost[]>([]);
  const [members, setMembers] = useState<ClubWallMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pickedMedia, setPickedMedia] = useState<ClubWallPickedMedia[]>([]);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [taggedIds, setTaggedIds] = useState<string[]>([]);
  const [tagQuery, setTagQuery] = useState('');
  const [showLocation, setShowLocation] = useState(false);
  const [showYoutube, setShowYoutube] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [posting, setPosting] = useState(false);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentSending, setCommentSending] = useState<string | null>(null);
  const [menuPostId, setMenuPostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    if (!clubId) {
      setPosts([]);
      setLoading(false);
      return;
    }
    try {
      const rows = await fetchClubWallPosts(clubId, userId);
      setPosts(rows);
      if (isExComm) {
        try {
          setMembers(await fetchClubWallMembers(clubId));
        } catch (e) {
          console.warn('Club Wall members load failed:', e);
        }
      }
    } catch (e) {
      console.warn('Club Wall load failed:', e);
      Alert.alert('Couldn’t load Club Wall', 'Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId, userId, isExComm]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  useFocusEffect(
    useCallback(() => {
      void loadPosts();
    }, [loadPosts])
  );

  const resetCompose = () => {
    setPickedMedia([]);
    setCaption('');
    setLocation('');
    setYoutubeUrl('');
    setExternalUrl('');
    setTaggedIds([]);
    setTagQuery('');
    setShowLocation(false);
    setShowYoutube(false);
    setShowLink(false);
    setShowTags(false);
    setPosting(false);
  };

  const pickMedia = async (kind: 'image' | 'video') => {
    if (!isExComm) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Allow library access to post on Club Wall.');
      return;
    }
    const remaining = CLUB_WALL_MAX_MEDIA - pickedMedia.length;
    if (remaining <= 0) {
      Alert.alert('Limit reached', `You can add up to ${CLUB_WALL_MAX_MEDIA} photos or videos.`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes:
        kind === 'video' ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
      videoMaxDuration: 90,
    });
    if (result.canceled || !result.assets?.length) return;
    const next: ClubWallPickedMedia[] = result.assets.map((asset) => {
      const isVideo = asset.type === 'video' || (asset.mimeType ?? '').startsWith('video/');
      return {
        uri: asset.uri,
        kind: isVideo ? 'video' : 'image',
        mimeType: asset.mimeType ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
        fileName: asset.fileName ?? asset.uri,
        fileSize: asset.fileSize ?? null,
      };
    });
    setPickedMedia((prev) => [...prev, ...next].slice(0, CLUB_WALL_MAX_MEDIA));
  };

  const youtubeOk = Boolean(parseYoutubeId(youtubeUrl));
  const linkOk = Boolean(normalizeExternalUrl(externalUrl));
  const canPost = Boolean(
    isExComm && !posting && (pickedMedia.length > 0 || youtubeOk || linkOk || caption.trim())
  );

  const submitPost = async () => {
    if (!clubId || !userId || posting || !canPost) return;
    setPosting(true);
    try {
      await createClubWallPost({
        clubId,
        userId,
        media: pickedMedia,
        caption,
        location,
        youtubeUrl,
        externalUrl,
        taggedUserIds: taggedIds,
      });
      resetCompose();
      await loadPosts();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Upload failed. Please try again.';
      Alert.alert('Couldn’t post', message);
      setPosting(false);
    }
  };

  const onToggleLike = async (post: ClubWallPost) => {
    if (!userId) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likedByMe: !p.likedByMe, likeCount: Math.max(0, p.likeCount + (p.likedByMe ? -1 : 1)) }
          : p
      )
    );
    try {
      await toggleClubWallLike(post.id, userId, post.likedByMe);
    } catch {
      setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
      Alert.alert('Couldn’t update heart', 'Please try again.');
    }
  };

  const onToggleSave = async (post: ClubWallPost) => {
    if (!userId) return;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, savedByMe: !p.savedByMe } : p)));
    try {
      await toggleClubWallSave(post.id, userId, post.savedByMe);
    } catch {
      setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
      Alert.alert('Couldn’t update save', 'Please try again.');
    }
  };

  const performDelete = async (post: ClubWallPost) => {
    setDeletingPostId(post.id);
    try {
      await deleteClubWallPost(post);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (e) {
      console.warn('Club Wall delete failed:', e);
      Alert.alert('Couldn’t delete', 'Please try again.');
    } finally {
      setDeletingPostId(null);
    }
  };

  const onDelete = (post: ClubWallPost) => {
    setMenuPostId(null);
    if (!isExComm) return;
    if (Platform.OS === 'web') {
      const ok =
        typeof window !== 'undefined' &&
        window.confirm('Delete this post? This cannot be undone.');
      if (ok) void performDelete(post);
      return;
    }
    Alert.alert('Delete post?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void performDelete(post);
        },
      },
    ]);
  };

  const sendComment = async (post: ClubWallPost) => {
    if (!userId) return;
    const draft = (commentDrafts[post.id] ?? '').trim();
    if (!draft) return;
    setCommentSending(post.id);
    try {
      await addClubWallComment(post.id, userId, draft);
      setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
      await loadPosts();
    } catch {
      Alert.alert('Couldn’t comment', 'Please try again.');
    } finally {
      setCommentSending(null);
    }
  };

  const taggedMembers = members.filter((m) => taggedIds.includes(m.id));
  const tagMatches = members
    .filter((m) => m.fullName.toLowerCase().includes(tagQuery.trim().toLowerCase()))
    .slice(0, 8);

  const emptyHint = useMemo(() => {
    if (isExComm) return 'Share a photo, video, YouTube clip, or link from the box above.';
    return 'Posts from ExComm will appear here.';
  }, [isExComm]);

  if (!clubId) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: FEED_BG }]} edges={['top']}>
        <Header />
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Join a club to see Club Wall.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: FEED_BG }]} edges={['top']}>
      <Header />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color="#111827" />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadPosts();
              }}
            />
          }
        >
          {isExComm ? (
            <View style={styles.card}>
              <View style={styles.composerTop}>
                <Avatar url={user?.avatarUrl} name={user?.fullName ?? ''} size={40} />
                <TextInput
                  ref={captionRef}
                  style={styles.mindInput}
                  placeholder="What's on your mind?"
                  placeholderTextColor="#9CA3AF"
                  value={caption}
                  onChangeText={(t) => setCaption(t.slice(0, CLUB_WALL_MAX_CAPTION))}
                  multiline
                  maxLength={CLUB_WALL_MAX_CAPTION}
                />
              </View>

              {pickedMedia.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.previewRow}>
                  {pickedMedia.map((item, index) => (
                    <View key={`${item.uri}-${index}`} style={styles.previewTile}>
                      {item.kind === 'image' ? (
                        <Image source={{ uri: item.uri }} style={styles.previewThumb} />
                      ) : (
                        <View style={[styles.previewThumb, styles.videoThumb]}>
                          <Film size={22} color="#fff" />
                          <Text style={styles.videoThumbLabel}>Video</Text>
                        </View>
                      )}
                      <TouchableOpacity
                        style={styles.previewRemove}
                        onPress={() => setPickedMedia((prev) => prev.filter((_, i) => i !== index))}
                      >
                        <Text style={styles.previewRemoveText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              ) : null}

              {showYoutube ? (
                <View style={styles.locationRow}>
                  <Youtube size={16} color={MUTED} />
                  <TextInput
                    style={styles.locationInput}
                    placeholder="Paste a YouTube link"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={youtubeUrl}
                    onChangeText={setYoutubeUrl}
                  />
                </View>
              ) : null}
              {showLink ? (
                <View style={styles.locationRow}>
                  <LinkIcon size={16} color={MUTED} />
                  <TextInput
                    style={styles.locationInput}
                    placeholder="Paste a website link"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={externalUrl}
                    onChangeText={setExternalUrl}
                  />
                </View>
              ) : null}
              {showLocation ? (
                <View style={styles.locationRow}>
                  <MapPin size={16} color={MUTED} />
                  <TextInput
                    ref={locationRef}
                    style={styles.locationInput}
                    placeholder="Add location"
                    placeholderTextColor="#9CA3AF"
                    value={location}
                    onChangeText={(t) => setLocation(t.slice(0, CLUB_WALL_MAX_LOCATION))}
                    maxLength={CLUB_WALL_MAX_LOCATION}
                  />
                </View>
              ) : null}
              {showTags ? (
                <View style={styles.tagBox}>
                  {taggedMembers.length ? (
                    <View style={styles.chipWrap}>
                      {taggedMembers.map((m) => (
                        <TouchableOpacity
                          key={m.id}
                          style={styles.chip}
                          onPress={() => setTaggedIds((ids) => ids.filter((id) => id !== m.id))}
                        >
                          <Text style={styles.chipText}>{m.fullName} ×</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}
                  <TextInput
                    style={styles.tagSearch}
                    placeholder="Search members to tag"
                    placeholderTextColor="#9CA3AF"
                    value={tagQuery}
                    onChangeText={setTagQuery}
                  />
                  {tagMatches.map((m) => {
                    const on = taggedIds.includes(m.id);
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={styles.tagRow}
                        onPress={() =>
                          setTaggedIds((ids) => (on ? ids.filter((id) => id !== m.id) : [...ids, m.id]))
                        }
                      >
                        <Avatar url={m.avatarUrl} name={m.fullName} size={28} />
                        <Text style={styles.tagName}>{m.fullName}</Text>
                        <Text style={styles.tagToggle}>{on ? 'Tagged' : 'Tag'}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}

              <View style={styles.composerDivider} />
              <View style={styles.composerActions}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => void pickMedia('image')}>
                  <ImageIcon size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>Add Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => void pickMedia('video')}>
                  <Film size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>Add Video</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => setShowYoutube(true)}>
                  <Youtube size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>YouTube</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => setShowLink(true)}>
                  <LinkIcon size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>Link</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => setShowTags(true)}>
                  <UserPlus size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>Tag people</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => captionRef.current?.focus()}>
                  <Type size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>Caption</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => {
                    setShowLocation(true);
                    setTimeout(() => locationRef.current?.focus(), 50);
                  }}
                >
                  <MapPin size={16} color="#374151" strokeWidth={1.8} />
                  <Text style={styles.actionLabel}>Location</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.postBtn, canPost ? styles.postBtnOn : styles.postBtnOff]}
                  onPress={() => void submitPost()}
                  disabled={!canPost}
                >
                  {posting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={[styles.postBtnText, !canPost && { color: '#9CA3AF' }]}>Post</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {posts.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Images size={40} color={MUTED} />
              <Text style={styles.emptyTitle}>No posts yet</Text>
              <Text style={styles.emptySub}>{emptyHint}</Text>
            </View>
          ) : (
            posts.map((post) => {
              const meta = [formatClubWallRelativeTime(post.createdAt), post.location || null]
                .filter(Boolean)
                .join(' • ');
              const commentsOpen = openCommentsId === post.id;
              return (
                <View key={post.id} style={[styles.card, menuPostId === post.id && styles.cardMenuOpen]}>
                  <View style={styles.postHeader}>
                    <Avatar url={post.authorAvatar} name={post.authorName} size={44} />
                    <View style={styles.authorMeta}>
                      <Text style={styles.authorName} numberOfLines={1}>
                        {post.authorName}
                      </Text>
                      <Text style={styles.postMeta} numberOfLines={1}>
                        {meta}
                      </Text>
                    </View>
                    {isExComm ? (
                      <View style={styles.menuAnchor}>
                        <TouchableOpacity
                          onPress={() => setMenuPostId((id) => (id === post.id ? null : post.id))}
                          hitSlop={8}
                          accessibilityLabel="More options"
                        >
                          <MoreHorizontal size={22} color="#6B7280" />
                        </TouchableOpacity>
                        {menuPostId === post.id ? (
                          <View style={styles.menu}>
                            <TouchableOpacity
                              style={styles.menuItem}
                              disabled={deletingPostId === post.id}
                              onPress={() => onDelete(post)}
                            >
                              <Text style={styles.menuDanger}>
                                {deletingPostId === post.id ? 'Deleting…' : 'Delete'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </View>

                  {post.media.length > 0 ? <MediaCarousel items={post.media} /> : null}
                  {post.youtubeId ? <YoutubeEmbed videoId={post.youtubeId} /> : null}
                  {post.externalUrl ? <LinkCard url={post.externalUrl} /> : null}

                  {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}
                  {post.tagged.length > 0 ? (
                    <Text style={styles.taggedLine}>
                      with {post.tagged.map((t) => t.fullName).join(', ')}
                    </Text>
                  ) : null}

                  <View style={styles.footer}>
                    <View style={styles.footerLeft}>
                      <TouchableOpacity
                        style={styles.statBtn}
                        onPress={() => void onToggleLike(post)}
                        accessibilityLabel={post.likedByMe ? 'Remove heart' : 'Add heart'}
                      >
                        <Heart
                          size={20}
                          color={HEART}
                          fill={post.likedByMe ? HEART : 'transparent'}
                          strokeWidth={2}
                        />
                        <Text style={styles.statCount}>{post.likeCount}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.statBtn}
                        onPress={() => setOpenCommentsId((id) => (id === post.id ? null : post.id))}
                        accessibilityLabel="Comments"
                      >
                        <MessageCircle size={20} color="#374151" strokeWidth={1.8} />
                        <Text style={styles.statCount}>{post.commentCount}</Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.saveBtn} onPress={() => void onToggleSave(post)}>
                      <Bookmark
                        size={18}
                        color="#374151"
                        fill={post.savedByMe ? '#111827' : 'transparent'}
                        strokeWidth={1.8}
                      />
                      <Text style={styles.saveLabel}>{post.savedByMe ? 'Saved' : 'Save'}</Text>
                    </TouchableOpacity>
                  </View>

                  {commentsOpen ? (
                    <View style={styles.comments}>
                      {post.comments.map((c) => (
                        <View key={c.id} style={styles.commentRow}>
                          <Avatar url={c.authorAvatar} name={c.authorName} size={28} />
                          <View style={styles.commentBubble}>
                            <Text style={styles.commentName}>{c.authorName}</Text>
                            <Text style={styles.commentBody}>{c.body}</Text>
                          </View>
                        </View>
                      ))}
                      <View style={styles.commentComposer}>
                        <TextInput
                          style={styles.commentInput}
                          placeholder="Write a comment…"
                          placeholderTextColor="#9CA3AF"
                          value={commentDrafts[post.id] ?? ''}
                          onChangeText={(t) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: t.slice(0, CLUB_WALL_MAX_CAPTION) }))
                          }
                        />
                        <TouchableOpacity
                          style={styles.commentSend}
                          onPress={() => void sendComment(post)}
                          disabled={commentSending === post.id}
                        >
                          {commentSending === post.id ? (
                            <ActivityIndicator size="small" color="#fff" />
                          ) : (
                            <Text style={styles.commentSendText}>Post</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <View
        style={[
          styles.bottomDock,
          {
            backgroundColor: theme.colors.surface,
            width: windowWidth,
            paddingBottom:
              Platform.OS === 'web'
                ? Math.min(Math.max(insets.bottom, 8), 14)
                : Math.max(insets.bottom, 10),
          },
        ]}
      >
        <View style={styles.tabBarRow}>
          <DockItem
            label="Journey"
            onPress={() => router.push('/(tabs)')}
            bg="#E8F4FD"
            icon={<Home size={DOCK_ICON} color="#3b82f6" />}
            color={theme.colors.text}
          />
          <DockItem
            label="Club"
            onPress={() => router.push('/(tabs)/club')}
            bg="#FEF3E7"
            icon={<Users size={DOCK_ICON} color="#f59e0b" />}
            color={theme.colors.text}
          />
          <DockItem
            label="Meetings"
            onPress={() => router.push('/(tabs)/meetings')}
            bg="#E0F2FE"
            icon={<Calendar size={DOCK_ICON} color="#0ea5e9" />}
            color={theme.colors.text}
          />
          <DockItem
            label="Settings"
            onPress={() => router.push('/(tabs)/settings')}
            bg="#F3E8FF"
            icon={<Settings size={DOCK_ICON} color="#8b5cf6" />}
            color={theme.colors.text}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

function Header() {
  return (
    <View style={styles.header}>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()} accessibilityRole="button">
        <ArrowLeft size={24} color="#111827" />
      </TouchableOpacity>
      <Text style={styles.headerTitle} maxFontSizeMultiplier={1.2}>
        Club Wall
      </Text>
      <View style={styles.headerSpacer} />
    </View>
  );
}

function Avatar({ url, name, size }: { url?: string | null; name: string; size: number }) {
  const src = avatarUrlForDisplay(url, size * 2);
  return src ? (
    <Image source={{ uri: src }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  ) : (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#E5E7EB',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: Math.max(10, size * 0.32), fontWeight: '700', color: '#111827' }}>
        {initialsFromName(name)}
      </Text>
    </View>
  );
}

function MediaCarousel({ items }: { items: ClubWallMedia[] }) {
  if (items.length === 1) {
    return <MediaItem item={items[0]} />;
  }
  return (
    <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={styles.carousel}>
      {items.map((item, i) => (
        <View key={`${item.path}-${i}`} style={styles.carouselPage}>
          <MediaItem item={item} />
          <View style={styles.carouselBadge}>
            <Text style={styles.carouselBadgeText}>
              {i + 1}/{items.length}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function MediaItem({ item }: { item: ClubWallMedia }) {
  if (item.kind === 'video') {
    return <VideoPlayer uri={item.url} />;
  }
  return <Image source={{ uri: item.url }} style={styles.postImage} resizeMode="cover" />;
}

function VideoPlayer({ uri }: { uri: string }) {
  if (Platform.OS === 'web') {
    return createElement('video', {
      src: uri,
      controls: true,
      playsInline: true,
      style: {
        width: 'calc(100% - 24px)',
        marginLeft: 12,
        marginRight: 12,
        borderRadius: 12,
        backgroundColor: '#111',
        maxHeight: 360,
      },
    });
  }
  const safe = uri.replace(/"/g, '&quot;');
  return (
    <WebView
      originWhitelist={['*']}
      style={styles.embed}
      source={{
        html: `<html><body style="margin:0;background:#000"><video src="${safe}" controls playsinline style="width:100%;height:100%;object-fit:contain"></video></body></html>`,
      }}
    />
  );
}

function YoutubeEmbed({ videoId }: { videoId: string }) {
  const src = youtubeEmbedUrl(videoId);
  if (Platform.OS === 'web') {
    return createElement('iframe', {
      src,
      width: '100%',
      height: 220,
      allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
      allowFullScreen: true,
      style: { border: 0, borderRadius: 12, marginLeft: 12, marginRight: 12, width: 'calc(100% - 24px)' },
    });
  }
  return <WebView source={{ uri: src }} style={styles.embed} />;
}

function LinkCard({ url }: { url: string }) {
  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    /* keep raw */
  }
  return (
    <TouchableOpacity style={styles.linkCard} onPress={() => void Linking.openURL(url)} activeOpacity={0.8}>
      <LinkIcon size={18} color="#111827" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.linkHost} numberOfLines={1}>
          {host}
        </Text>
        <Text style={styles.linkUrl} numberOfLines={1}>
          {url}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function DockItem({
  label,
  onPress,
  bg,
  icon,
  color,
}: {
  label: string;
  onPress: () => void;
  bg: string;
  icon: ReactNode;
  color: string;
}) {
  return (
    <TouchableOpacity style={styles.dockNavItem} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.dockNavIcon, { backgroundColor: bg }]}>{icon}</View>
      <Text style={[styles.dockNavLabel, { color }]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FEED_BG },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: LINE,
  },
  backButton: { padding: 8 },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: { width: 40 },
  scroll: { flex: 1 },
  scrollContent: { padding: 12, paddingBottom: 28, gap: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyWrap: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, textAlign: 'center', lineHeight: 18, color: MUTED },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 16,
    overflow: 'visible',
    paddingBottom: 4,
    zIndex: 0,
  },
  cardMenuOpen: {
    zIndex: 50,
    elevation: 50,
  },
  composerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 8,
  },
  mindInput: {
    flex: 1,
    minHeight: 40,
    fontSize: 15,
    color: '#111827',
    paddingTop: 10,
    paddingBottom: 8,
  },
  previewRow: { paddingHorizontal: 14, paddingBottom: 8, gap: 8 },
  previewTile: { width: 88, height: 88, borderRadius: 10, overflow: 'hidden' },
  previewThumb: { width: 88, height: 88, backgroundColor: '#F3F4F6' },
  videoThumb: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#111827' },
  videoThumbLabel: { color: '#fff', fontSize: 10, fontWeight: '700', marginTop: 4 },
  previewRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRemoveText: { color: '#fff', fontSize: 14, fontWeight: '700', lineHeight: 16 },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  locationInput: { flex: 1, fontSize: 14, color: '#111827' },
  tagBox: { marginHorizontal: 14, marginBottom: 8, borderWidth: 1, borderColor: LINE, borderRadius: 10, padding: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { backgroundColor: '#F3F4F6', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { fontSize: 12, fontWeight: '600', color: '#111827' },
  tagSearch: { fontSize: 14, color: '#111827', paddingVertical: 6 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  tagName: { flex: 1, fontSize: 14, color: '#111827' },
  tagToggle: { fontSize: 12, fontWeight: '700', color: MUTED },
  composerDivider: { height: StyleSheet.hairlineWidth, backgroundColor: LINE, marginTop: 4 },
  composerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
    flexWrap: 'wrap',
  },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 4 },
  actionLabel: { fontSize: 12, fontWeight: '600', color: '#374151' },
  postBtn: {
    marginLeft: 'auto',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 8,
    minWidth: 64,
    alignItems: 'center',
  },
  postBtnOff: { backgroundColor: '#E5E7EB' },
  postBtnOn: { backgroundColor: '#111827' },
  postBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
    zIndex: 20,
    elevation: 20,
    overflow: 'visible',
  },
  authorMeta: { flex: 1, minWidth: 0 },
  authorName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  postMeta: { fontSize: 12, color: MUTED, marginTop: 2 },
  menuAnchor: { position: 'relative', zIndex: 30 },
  menu: {
    position: 'absolute',
    top: 28,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 10,
    minWidth: 120,
    zIndex: 40,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : {}),
  },
  menuItem: { paddingHorizontal: 14, paddingVertical: 10 },
  menuDanger: { fontSize: 14, fontWeight: '600', color: '#DC2626' },
  carousel: { marginBottom: 4, zIndex: 0 },
  carouselPage: { width: 360, maxWidth: '100%' },
  carouselBadge: {
    position: 'absolute',
    right: 20,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  carouselBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  postImage: {
    alignSelf: 'stretch',
    marginHorizontal: 12,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    zIndex: 0,
  },
  embed: {
    height: 220,
    marginHorizontal: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  linkCard: {
    marginHorizontal: 12,
    marginTop: 4,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAFAFA',
  },
  linkHost: { fontSize: 13, fontWeight: '700', color: '#111827' },
  linkUrl: { fontSize: 12, color: MUTED, marginTop: 2 },
  caption: {
    fontSize: 14,
    lineHeight: 20,
    color: '#111827',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  taggedLine: {
    fontSize: 13,
    color: MUTED,
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  statBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statCount: { fontSize: 14, fontWeight: '600', color: '#111827' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  saveLabel: { fontSize: 13, fontWeight: '600', color: '#374151' },
  comments: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: LINE,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
  },
  commentRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  commentBubble: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  commentName: { fontSize: 12, fontWeight: '700', color: '#111827' },
  commentBody: { fontSize: 13, color: '#111827', marginTop: 2, lineHeight: 18 },
  commentComposer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#111827',
  },
  commentSend: {
    backgroundColor: '#111827',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  commentSendText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  bottomDock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: LINE,
    paddingTop: 12,
    paddingHorizontal: 4,
  },
  tabBarRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  dockNavItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  dockNavIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  dockNavLabel: { fontSize: 9, fontWeight: '500', textAlign: 'center' },
});
