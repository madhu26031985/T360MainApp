import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Pressable,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Medal, Trophy } from 'lucide-react-native';
import { formatHallOfFameMeetingMeta, type HallOfFameEntry } from '@/lib/clubHallOfFameData';
import { avatarUrlForDisplay } from '@/lib/avatarDisplayUrl';
import { initialsFromName } from '@/lib/networkAvatarPolicy';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const CAROUSEL_MS = 6500;
const MOBILE_BREAKPOINT = 520;

/** Toastmasters-inspired maroon + gold palette (no indigo/purple). */
export const HOF_PALETTE = {
  maroon: '#8B1E2D',
  maroonDeep: '#641525',
  gold: '#D4A72C',
  goldLight: '#F4D77A',
  cream: '#FFF8E8',
  white: '#FFFFFF',
};

type Props = {
  entries: HallOfFameEntry[];
};

/** Gold line broken by a centered trophy emblem. */
function GoldOrnamentDivider() {
  return (
    <View style={styles.ornamentDivider}>
      <View style={styles.ornamentLine} />
      <View style={styles.ornamentEmblem}>
        <View style={styles.ornamentMedallion}>
          <Trophy size={10} color={HOF_PALETTE.goldLight} strokeWidth={2} />
        </View>
      </View>
      <View style={styles.ornamentLine} />
    </View>
  );
}

function PanelDecorations() {
  return (
    <View style={styles.panelDecor} pointerEvents="none">
      <View style={styles.decoIconA}>
        <Trophy size={16} color={HOF_PALETTE.goldLight} strokeWidth={2} />
      </View>
    </View>
  );
}

function WinnerAvatar({
  name,
  photoUrl,
  reducedMotion,
  pulseKey,
}: {
  name: string;
  photoUrl: string | null;
  reducedMotion: boolean;
  pulseKey: string;
}) {
  const displayUrl = avatarUrlForDisplay(photoUrl, 120);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    pulse.value = 1;
    pulse.value = withSequence(
      withTiming(1.06, { duration: 320, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 320, easing: Easing.inOut(Easing.cubic) })
    );
  }, [pulseKey, pulse, reducedMotion]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <Animated.View style={[styles.avatarWrap, pulseStyle]}>
      <View style={styles.avatarRing}>
        {displayUrl ? (
          <Image source={{ uri: displayUrl }} style={styles.avatarImage} resizeMode="cover" />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitials} maxFontSizeMultiplier={1.2}>
              {initialsFromName(name)}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.avatarBadge}>
        <Medal size={11} color={HOF_PALETTE.maroonDeep} strokeWidth={2} />
      </View>
    </Animated.View>
  );
}

function WinnerPanel({
  entry,
  reducedMotion,
  compact,
  pulseKey,
}: {
  entry: HallOfFameEntry;
  reducedMotion: boolean;
  compact: boolean;
  pulseKey: string;
}) {
  const meetingMeta = formatHallOfFameMeetingMeta(entry.meetingNumber, entry.meetingDate);

  return (
    <View style={styles.winnerCol}>
      <View style={[styles.winnerRow, compact && styles.winnerRowCompact]}>
        <WinnerAvatar
          name={entry.memberName}
          photoUrl={entry.memberPhoto}
          reducedMotion={reducedMotion}
          pulseKey={pulseKey}
        />

        <View style={styles.winnerTextCol}>
          <Text
            style={[styles.winnerName, compact && styles.winnerNameCompact]}
            maxFontSizeMultiplier={1.2}
            numberOfLines={2}
          >
            {entry.memberName}
          </Text>

          <Text style={styles.achievementTitle} maxFontSizeMultiplier={1.1} numberOfLines={2}>
            {entry.achievementTitle}
          </Text>

          {meetingMeta ? (
            <>
              <GoldOrnamentDivider />
              <Text style={styles.meetingMeta} maxFontSizeMultiplier={1.1} numberOfLines={1}>
                {meetingMeta}
              </Text>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export default function ClubHallOfFameBanner({ entries }: Props) {
  const { width } = useWindowDimensions();
  const reducedMotion = usePrefersReducedMotion();
  const compact = width < MOBILE_BREAKPOINT;

  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const fadeAnim = useSharedValue(1);
  const slideXAnim = useSharedValue(0);
  const elevationAnim = useSharedValue(0);
  const prevIndexRef = useRef(0);

  const activeEntries = useMemo(() => entries.filter((e) => e.isActive), [entries]);

  useEffect(() => {
    setActiveIndex(0);
    prevIndexRef.current = 0;
  }, [activeEntries]);

  useEffect(() => {
    if (activeEntries.length <= 1 || hovered) return undefined;
    const id = setInterval(() => {
      setActiveIndex((i) => (i + 1) % activeEntries.length);
    }, CAROUSEL_MS);
    return () => clearInterval(id);
  }, [activeEntries.length, hovered]);

  useEffect(() => {
    if (prevIndexRef.current === activeIndex) return;
    prevIndexRef.current = activeIndex;

    if (reducedMotion) {
      fadeAnim.value = 1;
      slideXAnim.value = 0;
      return;
    }

    fadeAnim.value = 0;
    slideXAnim.value = 24;
    fadeAnim.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    slideXAnim.value = withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [activeIndex, fadeAnim, slideXAnim, reducedMotion]);

  useEffect(() => {
    elevationAnim.value = withTiming(hovered ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [elevationAnim, hovered]);

  const entry = activeEntries[activeIndex];

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.value,
    transform: [{ translateX: slideXAnim.value }],
  }));

  const shellAnimatedStyle = useAnimatedStyle(() => ({
    shadowOpacity: 0.12 + elevationAnim.value * 0.12,
    shadowRadius: 8 + elevationAnim.value * 6,
    transform: [{ scale: 1 + elevationAnim.value * 0.008 }],
    borderColor: HOF_PALETTE.gold,
  }));

  if (!entry) return null;

  return (
    <View style={styles.wrap} accessibilityRole="summary" accessibilityLabel="Club Hall of Fame">
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionEmoji} maxFontSizeMultiplier={1.1}>
          🏆
        </Text>
        <Text style={styles.sectionTitle} maxFontSizeMultiplier={1.15}>
          Club Hall of Fame
        </Text>
      </View>

      <Pressable
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onPressIn={() => setHovered(true)}
        onPressOut={() => setHovered(false)}
        accessibilityRole="button"
        accessibilityHint="Hover or focus to pause carousel rotation"
      >
        <Animated.View style={[styles.bannerShell, shellAnimatedStyle]}>
          <LinearGradient
            colors={[HOF_PALETTE.maroon, HOF_PALETTE.maroonDeep, '#4E1018']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.maroonPanel}
          >
            <PanelDecorations />
            <Animated.View style={cardAnimatedStyle}>
              <WinnerPanel
                entry={entry}
                reducedMotion={reducedMotion}
                compact={compact}
                pulseKey={`${entry.id}-${activeIndex}`}
              />
            </Animated.View>
          </LinearGradient>
        </Animated.View>
      </Pressable>

      {activeEntries.length > 1 ? (
        <View style={styles.dots}>
          {activeEntries.map((item, i) => (
            <Pressable
              key={item.id}
              onPress={() => setActiveIndex(i)}
              accessibilityRole="button"
              accessibilityLabel={`Show Hall of Fame entry ${i + 1} of ${activeEntries.length}`}
              hitSlop={8}
            >
              <View style={[styles.dot, i === activeIndex ? styles.dotActive : styles.dotInactive]} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    marginBottom: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionEmoji: {
    fontSize: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: HOF_PALETTE.maroon,
    letterSpacing: 0.2,
  },
  bannerShell: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: HOF_PALETTE.gold,
    shadowColor: HOF_PALETTE.maroonDeep,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
    ...(Platform.OS === 'web' ? { cursor: 'default' as const } : {}),
  },
  maroonPanel: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 120,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  panelDecor: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  decoIconA: { position: 'absolute', top: 10, right: 12, opacity: 0.95 },
  ornamentDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 4,
    marginVertical: 2,
  },
  ornamentLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(212, 167, 44, 0.55)',
    minHeight: 1,
  },
  ornamentEmblem: {
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ornamentMedallion: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(244, 215, 122, 0.7)',
    backgroundColor: 'rgba(100, 21, 37, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  winnerCol: {
    justifyContent: 'center',
    zIndex: 1,
  },
  meetingMeta: {
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.62)',
    letterSpacing: 0.15,
    textAlign: 'center',
    width: '100%',
  },
  winnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  winnerRowCompact: {
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: HOF_PALETTE.goldLight,
    backgroundColor: HOF_PALETTE.cream,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: HOF_PALETTE.cream,
  },
  avatarInitials: {
    fontSize: 22,
    fontWeight: '800',
    color: HOF_PALETTE.maroon,
  },
  avatarBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: HOF_PALETTE.gold,
    borderWidth: 2,
    borderColor: HOF_PALETTE.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  winnerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  winnerName: {
    fontSize: 19,
    fontWeight: '800',
    color: HOF_PALETTE.white,
    lineHeight: 23,
    textAlign: 'center',
    width: '100%',
  },
  winnerNameCompact: {
    fontSize: 17,
  },
  achievementTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: HOF_PALETTE.goldLight,
    lineHeight: 15,
    textAlign: 'center',
    width: '100%',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
  },
  dot: {
    borderRadius: 999,
  },
  dotActive: {
    width: 8,
    height: 8,
    backgroundColor: HOF_PALETTE.gold,
  },
  dotInactive: {
    width: 6,
    height: 6,
    backgroundColor: '#E8D9B8',
  },
});
