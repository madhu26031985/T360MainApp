import { supabase } from '@/lib/supabase';

export const CLUB_WALL_BUCKET = 'club-wall';
export const CLUB_WALL_MAX_CAPTION = 500;
export const CLUB_WALL_MAX_LOCATION = 120;
export const CLUB_WALL_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const CLUB_WALL_MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const CLUB_WALL_MAX_MEDIA = 10;

export type ClubWallMediaKind = 'image' | 'video';

export type ClubWallMedia = {
  id?: string;
  kind: ClubWallMediaKind;
  url: string;
  path: string;
  mimeType: string;
};

export type ClubWallPickedMedia = {
  uri: string;
  kind: ClubWallMediaKind;
  mimeType: string | null;
  fileName?: string | null;
  fileSize?: number | null;
};

export type ClubWallMember = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
};

export type ClubWallComment = {
  id: string;
  postId: string;
  userId: string;
  authorName: string;
  authorAvatar: string | null;
  body: string;
  createdAt: string;
};

export type ClubWallTagged = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
};

export type ClubWallPost = {
  id: string;
  clubId: string;
  authorId: string | null;
  authorName: string;
  authorAvatar: string | null;
  imageUrl: string;
  imagePath: string;
  media: ClubWallMedia[];
  youtubeUrl: string;
  youtubeId: string | null;
  externalUrl: string;
  tagged: ClubWallTagged[];
  caption: string;
  location: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  savedByMe: boolean;
  comments: ClubWallComment[];
};

type PostRow = {
  id: string;
  club_id: string;
  author_id: string | null;
  image_path: string | null;
  image_url: string | null;
  caption: string;
  location: string | null;
  youtube_url: string | null;
  external_url: string | null;
  created_at: string;
};

type MediaRow = {
  id: string;
  post_id: string;
  kind: ClubWallMediaKind;
  storage_path: string;
  public_url: string;
  mime_type: string;
  sort_order: number;
};

type LikeRow = { post_id: string; user_id: string };
type SaveRow = { post_id: string; user_id: string };
type CommentRow = { id: string; post_id: string; user_id: string; body: string; created_at: string };
type TagRow = { post_id: string; user_id: string };
type AuthorRow = { id: string; full_name: string; avatar_url: string | null; location: string | null };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const wall = supabase as any;

async function uriToArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  return await response.arrayBuffer();
}

export function parseYoutubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1] && /^[\w-]{11}$/.test(parts[1])) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

export function youtubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube.com/embed/${id}`;
}

export function normalizeClubWallMime(
  mime: string | null | undefined,
  fileName: string | null | undefined,
  kind: ClubWallMediaKind
): string {
  const raw = (mime || '').split(';')[0].trim().toLowerCase();
  const name = (fileName || '').toLowerCase();
  if (kind === 'video') {
    if (raw === 'video/quicktime' || name.endsWith('.mov')) return 'video/quicktime';
    if (raw === 'video/webm' || name.endsWith('.webm')) return 'video/webm';
    if (raw === 'video/3gpp' || name.endsWith('.3gp')) return 'video/3gpp';
    return 'video/mp4';
  }
  if (raw === 'image/png' || name.endsWith('.png')) return 'image/png';
  if (raw === 'image/webp' || name.endsWith('.webp')) return 'image/webp';
  if (raw === 'image/gif' || name.endsWith('.gif')) return 'image/gif';
  if (raw === 'image/heic' || name.endsWith('.heic')) return 'image/heic';
  if (raw === 'image/heif' || name.endsWith('.heif')) return 'image/heif';
  return 'image/jpeg';
}

function extFromMime(mime: string, kind: ClubWallMediaKind): string {
  if (kind === 'video') {
    if (mime.includes('quicktime')) return 'mov';
    if (mime.includes('webm')) return 'webm';
    if (mime.includes('3gpp')) return '3gp';
    return 'mp4';
  }
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('heic')) return 'heic';
  if (mime.includes('heif')) return 'heif';
  return 'jpg';
}

export async function fetchClubWallMembers(clubId: string): Promise<ClubWallMember[]> {
  const { data, error } = await supabase
    .from('app_club_user_relationship')
    .select('user_id, app_user_profiles ( id, full_name, avatar_url )')
    .eq('club_id', clubId)
    .eq('is_authenticated', true);
  if (error) throw error;
  const members: ClubWallMember[] = [];
  for (const row of data ?? []) {
    const profile = (row as { app_user_profiles?: AuthorRow | AuthorRow[] | null }).app_user_profiles;
    const p = Array.isArray(profile) ? profile[0] : profile;
    if (!p?.id) continue;
    members.push({
      id: p.id,
      fullName: p.full_name?.trim() || 'Club member',
      avatarUrl: p.avatar_url ?? null,
    });
  }
  members.sort((a, b) => a.fullName.localeCompare(b.fullName));
  return members;
}

export async function fetchClubWallPosts(
  clubId: string,
  userId: string | null
): Promise<ClubWallPost[]> {
  const { data: postRows, error: postError } = await wall
    .from('club_wall_posts')
    .select('id, club_id, author_id, image_path, image_url, caption, location, youtube_url, external_url, created_at')
    .eq('club_id', clubId)
    .order('created_at', { ascending: false });

  if (postError) throw postError;

  const posts = (postRows ?? []) as PostRow[];
  if (posts.length === 0) return [];

  const postIds = posts.map((p) => p.id);
  const authorIds = [...new Set(posts.map((p) => p.author_id).filter((id): id is string => !!id))];

  const [{ data: likeData }, { data: authorData }, { data: commentData }, { data: saveData }, { data: mediaData }, { data: tagData }] =
    await Promise.all([
      wall.from('club_wall_likes').select('post_id, user_id').in('post_id', postIds),
      authorIds.length
        ? supabase.from('app_user_profiles').select('id, full_name, avatar_url, location').in('id', authorIds)
        : Promise.resolve({ data: [] as AuthorRow[] }),
      wall.from('club_wall_comments').select('id, post_id, user_id, body, created_at').in('post_id', postIds).order('created_at', { ascending: true }),
      userId
        ? wall.from('club_wall_saves').select('post_id, user_id').eq('user_id', userId).in('post_id', postIds)
        : Promise.resolve({ data: [] as SaveRow[] }),
      wall.from('club_wall_media').select('id, post_id, kind, storage_path, public_url, mime_type, sort_order').in('post_id', postIds).order('sort_order', { ascending: true }),
      wall.from('club_wall_tags').select('post_id, user_id').in('post_id', postIds),
    ]);

  const likeRows = (likeData ?? []) as LikeRow[];
  const authors = (authorData ?? []) as AuthorRow[];
  const commentRows = (commentData ?? []) as CommentRow[];
  const saveRows = (saveData ?? []) as SaveRow[];
  const mediaRows = (mediaData ?? []) as MediaRow[];
  const tagRows = (tagData ?? []) as TagRow[];

  const extraIds = [
    ...commentRows.map((c) => c.user_id),
    ...tagRows.map((t) => t.user_id),
  ].filter((id) => !authors.some((a) => a.id === id));
  let allAuthors = authors;
  if (extraIds.length) {
    const { data: extra } = await supabase
      .from('app_user_profiles')
      .select('id, full_name, avatar_url, location')
      .in('id', [...new Set(extraIds)]);
    allAuthors = [...authors, ...((extra ?? []) as AuthorRow[])];
  }

  const authorById = new Map(
    allAuthors.map((a) => [
      a.id,
      { name: a.full_name, avatar: a.avatar_url, location: a.location?.trim() || '' },
    ])
  );

  const likeCountByPost = new Map<string, number>();
  const likedByMe = new Set<string>();
  for (const like of likeRows) {
    likeCountByPost.set(like.post_id, (likeCountByPost.get(like.post_id) ?? 0) + 1);
    if (userId && like.user_id === userId) likedByMe.add(like.post_id);
  }

  const savedByMe = new Set(saveRows.map((s) => s.post_id));
  const commentsByPost = new Map<string, ClubWallComment[]>();
  for (const c of commentRows) {
    const author = authorById.get(c.user_id);
    const list = commentsByPost.get(c.post_id) ?? [];
    list.push({
      id: c.id,
      postId: c.post_id,
      userId: c.user_id,
      authorName: author?.name?.trim() || 'Club member',
      authorAvatar: author?.avatar ?? null,
      body: c.body,
      createdAt: c.created_at,
    });
    commentsByPost.set(c.post_id, list);
  }

  const mediaByPost = new Map<string, ClubWallMedia[]>();
  for (const m of mediaRows) {
    const list = mediaByPost.get(m.post_id) ?? [];
    list.push({
      id: m.id,
      kind: m.kind === 'video' ? 'video' : 'image',
      url: m.public_url,
      path: m.storage_path,
      mimeType: m.mime_type,
    });
    mediaByPost.set(m.post_id, list);
  }

  const tagsByPost = new Map<string, ClubWallTagged[]>();
  for (const t of tagRows) {
    const author = authorById.get(t.user_id);
    const list = tagsByPost.get(t.post_id) ?? [];
    list.push({
      id: t.user_id,
      fullName: author?.name?.trim() || 'Club member',
      avatarUrl: author?.avatar ?? null,
    });
    tagsByPost.set(t.post_id, list);
  }

  return posts.map((p) => {
    const author = p.author_id ? authorById.get(p.author_id) : undefined;
    const comments = commentsByPost.get(p.id) ?? [];
    const postLocation = (p.location ?? '').trim() || author?.location || '';
    let media = mediaByPost.get(p.id) ?? [];
    if (media.length === 0 && p.image_url) {
      media = [{ kind: 'image', url: p.image_url, path: p.image_path || '', mimeType: 'image/jpeg' }];
    }
    const youtubeUrl = (p.youtube_url ?? '').trim();
    const youtubeId = parseYoutubeId(youtubeUrl);
    return {
      id: p.id,
      clubId: p.club_id,
      authorId: p.author_id,
      authorName: author?.name?.trim() || 'Club member',
      authorAvatar: author?.avatar ?? null,
      imageUrl: media.find((m) => m.kind === 'image')?.url || p.image_url || '',
      imagePath: media[0]?.path || p.image_path || '',
      media,
      youtubeUrl,
      youtubeId,
      externalUrl: (p.external_url ?? '').trim(),
      tagged: tagsByPost.get(p.id) ?? [],
      caption: p.caption ?? '',
      location: postLocation,
      createdAt: p.created_at,
      likeCount: likeCountByPost.get(p.id) ?? 0,
      likedByMe: likedByMe.has(p.id),
      commentCount: comments.length,
      savedByMe: savedByMe.has(p.id),
      comments,
    };
  });
}

export async function createClubWallPost(params: {
  clubId: string;
  userId: string;
  media: ClubWallPickedMedia[];
  caption: string;
  location: string;
  youtubeUrl: string;
  externalUrl: string;
  taggedUserIds: string[];
}): Promise<void> {
  const caption = params.caption.trim().slice(0, CLUB_WALL_MAX_CAPTION);
  const location = params.location.trim().slice(0, CLUB_WALL_MAX_LOCATION);
  const youtubeId = parseYoutubeId(params.youtubeUrl);
  const youtubeUrl = youtubeId ? youtubeWatchUrl(youtubeId) : '';
  const externalUrl = normalizeExternalUrl(params.externalUrl);
  const media = params.media.slice(0, CLUB_WALL_MAX_MEDIA);

  if (media.length === 0 && !youtubeUrl && !externalUrl && !caption) {
    throw new Error('Add a photo, video, YouTube link, web link, or caption.');
  }

  for (const item of media) {
    const max = item.kind === 'video' ? CLUB_WALL_MAX_VIDEO_BYTES : CLUB_WALL_MAX_IMAGE_BYTES;
    if (item.fileSize && item.fileSize > max) {
      throw new Error(
        item.kind === 'video'
          ? 'Please choose a video smaller than 50MB.'
          : 'Please choose a JPG/PNG smaller than 8MB.'
      );
    }
  }

  const { data: inserted, error: insertError } = await wall
    .from('club_wall_posts')
    .insert({
      club_id: params.clubId,
      author_id: params.userId,
      image_path: null,
      image_url: null,
      caption,
      location,
      youtube_url: youtubeUrl,
      external_url: externalUrl,
    })
    .select('id')
    .single();

  if (insertError) throw insertError;
  const postId = inserted.id as string;
  const uploadedPaths: string[] = [];

  try {
    const mediaRows: Record<string, unknown>[] = [];
    for (let i = 0; i < media.length; i += 1) {
      const item = media[i];
      const mime = normalizeClubWallMime(item.mimeType, item.fileName, item.kind);
      const ext = extFromMime(mime, item.kind);
      const storagePath = `${params.clubId}/${params.userId}/${Date.now()}-${i}.${ext}`;
      const body = await uriToArrayBuffer(item.uri);
      const { error: uploadError } = await supabase.storage.from(CLUB_WALL_BUCKET).upload(storagePath, body, {
        contentType: mime,
        upsert: false,
      });
      if (uploadError) throw uploadError;
      uploadedPaths.push(storagePath);
      const { data: urlData } = supabase.storage.from(CLUB_WALL_BUCKET).getPublicUrl(storagePath);
      mediaRows.push({
        post_id: postId,
        kind: item.kind,
        storage_path: storagePath,
        public_url: urlData.publicUrl,
        mime_type: mime,
        sort_order: i,
      });
    }

    if (mediaRows.length) {
      const { error: mediaError } = await wall.from('club_wall_media').insert(mediaRows);
      if (mediaError) throw mediaError;
      const firstImage = mediaRows.find((m) => m.kind === 'image') ?? mediaRows[0];
      await wall
        .from('club_wall_posts')
        .update({
          image_path: firstImage.storage_path,
          image_url: firstImage.public_url,
        })
        .eq('id', postId);
    }

    const tagIds = [...new Set(params.taggedUserIds)].filter(Boolean);
    if (tagIds.length) {
      const { error: tagError } = await wall.from('club_wall_tags').insert(
        tagIds.map((user_id) => ({ post_id: postId, user_id }))
      );
      if (tagError) throw tagError;
    }
  } catch (e) {
    await wall.from('club_wall_posts').delete().eq('id', postId);
    if (uploadedPaths.length) {
      await supabase.storage.from(CLUB_WALL_BUCKET).remove(uploadedPaths);
    }
    throw e;
  }
}

export async function deleteClubWallPost(post: Pick<ClubWallPost, 'id' | 'media' | 'imagePath'>): Promise<void> {
  const paths = post.media.map((m) => m.path).filter(Boolean);
  if (post.imagePath && !paths.includes(post.imagePath)) paths.push(post.imagePath);
  const { error } = await wall.from('club_wall_posts').delete().eq('id', post.id);
  if (error) throw error;
  if (paths.length) {
    await supabase.storage.from(CLUB_WALL_BUCKET).remove(paths);
  }
}

export async function toggleClubWallLike(postId: string, userId: string, currentlyLiked: boolean): Promise<void> {
  if (currentlyLiked) {
    const { error } = await wall.from('club_wall_likes').delete().eq('post_id', postId).eq('user_id', userId);
    if (error) throw error;
    return;
  }
  const { error } = await wall.from('club_wall_likes').insert({ post_id: postId, user_id: userId });
  if (error) throw error;
}

export async function toggleClubWallSave(postId: string, userId: string, currentlySaved: boolean): Promise<void> {
  if (currentlySaved) {
    const { error } = await wall.from('club_wall_saves').delete().eq('post_id', postId).eq('user_id', userId);
    if (error) throw error;
    return;
  }
  const { error } = await wall.from('club_wall_saves').insert({ post_id: postId, user_id: userId });
  if (error) throw error;
}

export async function addClubWallComment(postId: string, userId: string, body: string): Promise<void> {
  const text = body.trim().slice(0, CLUB_WALL_MAX_CAPTION);
  if (!text) throw new Error('Write a comment first.');
  const { error } = await wall.from('club_wall_comments').insert({
    post_id: postId,
    user_id: userId,
    body: text,
  });
  if (error) throw error;
}

export function formatClubWallRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
