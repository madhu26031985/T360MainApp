import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Star } from 'lucide-react-native';
import type { PreMeetingSpotlightSlide } from '@/lib/preMeetingSpotlightData';
import { avatarUrlForDisplay } from '@/lib/avatarDisplayUrl';
import { initialsFromName } from '@/lib/networkAvatarPolicy';

const SPOTLIGHT_CAROUSEL_MS = 5500;

const SPOTLIGHT = {
  bg: '#FFF9EB',
  bgGlow: '#FFF3D4',
  border: '#E8C96A',
  gold: '#C9A227',
  goldLight: '#F5D565',
  navy: '#1D3557',
  maroon: '#7A1D2D',
  orange: '#E8923A',
  coral: '#E85D75',
  teal: '#2A9D8F',
  violet: '#7C3AED',
};

type Props = {
  slides: PreMeetingSpotlightSlide[];
};

function ConfettiDot({ color, style }: { color: string; style: object }) {
  return <View style={[styles.confettiDot, { backgroundColor: color }, style]} />;
}

function SpotlightAvatar({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const displayUrl = avatarUrlForDisplay(avatarUrl, 96);
  return (
    <View style={styles.avatarWrap}>
      {displayUrl ? (
        <View style={styles.avatarRing}>
          <Image source={{ uri: displayUrl }} style={styles.avatarImage} resizeMode="cover" />
        </View>
      ) : (
        <View style={styles.avatarRing}>
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitials} maxFontSizeMultiplier={1.2}>
              {initialsFromName(name)}
            </Text>
          </View>
        </View>
      )}
      <View style={styles.avatarStarBadge}>
        <Star size={11} color="#fff" fill="#fff" />
      </View>
    </View>
  );
}

export default function PreMeetingSpotlightBanner({ slides }: Props) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const id = setInterval(() => {
      setActiveIndex((i) => (i + 1) % slides.length);
    }, SPOTLIGHT_CAROUSEL_MS);
    return () => clearInterval(id);
  }, [slides.length]);

  const slide = slides[activeIndex];
  if (!slide) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.banner}>
        <View style={styles.accentBar} />

        <ConfettiDot color={SPOTLIGHT.coral} style={styles.confettiTopLeft} />
        <ConfettiDot color={SPOTLIGHT.teal} style={styles.confettiTopRight} />
        <ConfettiDot color={SPOTLIGHT.violet} style={styles.confettiMidRight} />
        <ConfettiDot color={SPOTLIGHT.goldLight} style={styles.confettiBottomLeft} />
        <ConfettiDot color={SPOTLIGHT.orange} style={styles.confettiBottomRight} />

        <View style={styles.bannerInner}>
          <SpotlightAvatar name={slide.memberName} avatarUrl={slide.avatarUrl} />

          <View style={styles.textCol}>
            <Text style={styles.memberName} maxFontSizeMultiplier={1.25} numberOfLines={2}>
              {slide.memberName}
            </Text>

            <View style={styles.rolePill}>
              <Star size={10} color="#fff" fill="#fff" strokeWidth={2} />
              <Text style={styles.rolePillText} maxFontSizeMultiplier={1.2} numberOfLines={2}>
                {slide.roleName}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {slides.length > 1 ? (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View
              key={`role-${s.roleName}-${s.memberName}-${i}`}
              style={[styles.dot, i === activeIndex ? styles.dotActive : styles.dotInactive]}
            />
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
  banner: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: SPOTLIGHT.bg,
    borderWidth: 1.5,
    borderColor: SPOTLIGHT.border,
    borderRadius: 14,
    minHeight: 108,
    shadowColor: SPOTLIGHT.gold,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: SPOTLIGHT.gold,
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
  },
  confettiDot: {
    position: 'absolute',
    borderRadius: 999,
  },
  confettiTopLeft: { width: 7, height: 7, top: 10, left: 14, opacity: 0.85 },
  confettiTopRight: { width: 6, height: 6, top: 12, right: 16, opacity: 0.9 },
  confettiMidRight: { width: 5, height: 5, top: 42, right: 22, opacity: 0.75 },
  confettiBottomLeft: { width: 5, height: 5, bottom: 14, left: 28, opacity: 0.8 },
  confettiBottomRight: { width: 7, height: 7, bottom: 10, right: 14, opacity: 0.85 },
  bannerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    paddingLeft: 16,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2.5,
    borderColor: SPOTLIGHT.gold,
    padding: 2,
    backgroundColor: '#fff',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
  },
  avatarFallback: {
    flex: 1,
    borderRadius: 34,
    backgroundColor: SPOTLIGHT.bgGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 22,
    fontWeight: '800',
    color: SPOTLIGHT.maroon,
  },
  avatarStarBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: SPOTLIGHT.orange,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  memberName: {
    fontSize: 18,
    fontWeight: '800',
    color: SPOTLIGHT.navy,
    lineHeight: 22,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: SPOTLIGHT.orange,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  rolePillText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  dot: {
    borderRadius: 3,
  },
  dotActive: {
    width: 6,
    height: 6,
    backgroundColor: SPOTLIGHT.orange,
  },
  dotInactive: {
    width: 5,
    height: 5,
    backgroundColor: '#D8CFC0',
  },
});
