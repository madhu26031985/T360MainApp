import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Pressable,
  Linking,
  Alert,
  ScrollView,
} from 'react-native';
import {
  BookOpen,
  GraduationCap,
  Languages,
  MessageSquareQuote,
  Mic,
  Palette,
} from 'lucide-react-native';
import type { MeetingContentSlide, PreparedSpeechDetails } from '@/lib/meetingContentSpotlightData';
import { resolveEvaluationFormUrl } from '@/lib/meetingContentSpotlightData';

const CONTENT_CAROUSEL_MS = 6500;
const CARD_HEIGHT = 236;

const NOTION = {
  bg: '#FFFFFF',
  bgLightBlue: '#EBF4FC',
  bgFooter: '#F7F6F3',
  border: 'rgba(55, 53, 47, 0.09)',
  text: '#37352F',
  textMuted: '#787774',
  textLight: '#9B9A97',
  link: '#2383E2',
  radius: 6,
};

type Props = {
  slides: MeetingContentSlide[];
};

function isHeroContentSlide(slide: MeetingContentSlide): boolean {
  return slide.id === 'theme' || slide.id.startsWith('educational-');
}

function slideIcon(slide: MeetingContentSlide) {
  const size = 14;
  const color = NOTION.textMuted;
  const stroke = 2;
  if (slide.id === 'theme') return <Palette size={size} color={color} strokeWidth={stroke} />;
  if (slide.id === 'word') return <BookOpen size={size} color={color} strokeWidth={stroke} />;
  if (slide.id === 'quote') return <MessageSquareQuote size={size} color={color} strokeWidth={stroke} />;
  if (slide.id === 'idiom') return <Languages size={size} color={color} strokeWidth={stroke} />;
  if (slide.id.startsWith('prepared-')) return <Mic size={size} color={color} strokeWidth={stroke} />;
  if (slide.id.startsWith('educational-')) return <GraduationCap size={size} color={color} strokeWidth={stroke} />;
  return <BookOpen size={size} color={color} strokeWidth={stroke} />;
}

async function openEvaluationForm(rawUrl: string) {
  const url = resolveEvaluationFormUrl(rawUrl);
  if (!url) {
    Alert.alert('Error', 'Invalid evaluation form link.');
    return;
  }
  try {
    const supported = await Linking.canOpenURL(url);
    if (supported) await Linking.openURL(url);
    else Alert.alert('Error', 'Unable to open evaluation form.');
  } catch {
    Alert.alert('Error', 'Failed to open evaluation form.');
  }
}

function PropertyRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.propertyRow}>
      <Text style={styles.propertyLabel} maxFontSizeMultiplier={1.15} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.propertyValue, strong && styles.propertyValueStrong]}
        maxFontSizeMultiplier={1.2}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

function PreparedSpeechBody({ details }: { details: PreparedSpeechDetails }) {
  const formUrl = resolveEvaluationFormUrl(details.evaluationForm);

  return (
    <View style={styles.preparedBody}>
      {details.speechTitle ? <PropertyRow label="Title" value={details.speechTitle} strong /> : null}
      {details.pathwayName ? <PropertyRow label="Pathway" value={details.pathwayName} /> : null}
      {details.projectName ? <PropertyRow label="Project" value={details.projectName} /> : null}
      {details.level != null || details.projectNumber ? (
        <View style={styles.propertyRow}>
          <Text style={styles.propertyLabel} maxFontSizeMultiplier={1.15}>
            Level
          </Text>
          <View style={styles.tagRow}>
            {details.level != null ? (
              <View style={styles.notionTag}>
                <Text style={styles.notionTagText} maxFontSizeMultiplier={1.1}>
                  L{details.level}
                </Text>
              </View>
            ) : null}
            {details.projectNumber ? (
              <View style={styles.notionTag}>
                <Text style={styles.notionTagText} maxFontSizeMultiplier={1.1}>
                  P{details.projectNumber}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
      {formUrl ? (
        <View style={styles.propertyRow}>
          <Text style={styles.propertyLabel} maxFontSizeMultiplier={1.15}>
            Eval Form
          </Text>
          <Pressable
            onPress={() => openEvaluationForm(details.evaluationForm!)}
            style={({ pressed }) => [styles.linkBtn, { opacity: pressed ? 0.7 : 1 }]}
            accessibilityRole="link"
            accessibilityLabel="Open evaluation form"
          >
            <Text style={styles.linkBtnText} maxFontSizeMultiplier={1.15}>
              Open
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function HeroSlideBody({ slide, bodyLines }: { slide: MeetingContentSlide; bodyLines: string[] }) {
  return (
    <View style={styles.heroBody}>
      <Text
        style={styles.heroHeadline}
        maxFontSizeMultiplier={1.2}
        numberOfLines={4}
        adjustsFontSizeToFit
        minimumFontScale={0.65}
      >
        {slide.headline}
      </Text>
      {bodyLines.map((line) => (
        <Text
          key={`${slide.id}-hero-${line}`}
          style={styles.heroSubtext}
          maxFontSizeMultiplier={1.15}
          numberOfLines={3}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {line}
        </Text>
      ))}
      {slide.footnote ? (
        <Text style={styles.heroFootnote} maxFontSizeMultiplier={1.1} numberOfLines={2}>
          {slide.footnote}
        </Text>
      ) : null}
    </View>
  );
}

function LexiconSlideBody({ slide, bodyLines }: { slide: MeetingContentSlide; bodyLines: string[] }) {
  return (
    <View style={styles.lexiconBody}>
      <Text style={styles.lexiconHeadline} maxFontSizeMultiplier={1.25} numberOfLines={3}>
        {slide.headline}
      </Text>
      {bodyLines.map((line) => (
        <Text key={`${slide.id}-${line}`} style={styles.lexiconBodyText} maxFontSizeMultiplier={1.2} numberOfLines={3}>
          {line}
        </Text>
      ))}
      {slide.footnote ? (
        <Text style={styles.lexiconFootnote} maxFontSizeMultiplier={1.15} numberOfLines={2}>
          {slide.footnote}
        </Text>
      ) : null}
    </View>
  );
}

function SlideFooter({
  slide,
  prepared,
}: {
  slide: MeetingContentSlide;
  prepared: PreparedSpeechDetails | null | undefined;
}) {
  if (prepared) {
    return (
      <View style={styles.footer}>
        <FooterLine role={prepared.speakerRoleName} name={prepared.speakerName} />
        {prepared.evaluatorName && prepared.evaluatorRoleName ? (
          <>
            <View style={styles.footerHairline} />
            <FooterLine role={prepared.evaluatorRoleName} name={prepared.evaluatorName} />
          </>
        ) : null}
      </View>
    );
  }

  if (!slide.memberName) {
    return <View style={styles.footerPlaceholder} />;
  }

  return (
    <View style={styles.footer}>
      <FooterLine role={slide.memberRole || slide.label} name={slide.memberName} />
    </View>
  );
}

function FooterLine({ role, name }: { role: string; name: string }) {
  return (
    <View style={styles.footerLine}>
      <Text style={styles.footerRole} maxFontSizeMultiplier={1.1} numberOfLines={1}>
        {role}
      </Text>
      <Text style={styles.footerDot} maxFontSizeMultiplier={1.1}>
        ·
      </Text>
      <Text style={styles.footerName} maxFontSizeMultiplier={1.15} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );
}

export default function MeetingContentSpotlightBanner({ slides }: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideXAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setActiveIndex(0);
  }, [slides]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const id = setInterval(() => {
      setActiveIndex((i) => (i + 1) % slides.length);
    }, CONTENT_CAROUSEL_MS);
    return () => clearInterval(id);
  }, [slides.length]);

  useEffect(() => {
    fadeAnim.setValue(0);
    slideXAnim.setValue(28);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideXAnim, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeIndex, fadeAnim, slideXAnim]);

  const slide = slides[activeIndex];
  const isHeroSlide = slide ? isHeroContentSlide(slide) : false;
  const isLexiconSlide = slide ? slide.id === 'word' || slide.id === 'quote' || slide.id === 'idiom' : false;
  const bodyLines = useMemo(() => {
    if (!slide?.body) return [];
    return slide.body.split('\n').filter((line) => line.trim().length > 0);
  }, [slide?.body]);

  if (!slide) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {slideIcon(slide)}
            <Text style={styles.headerLabel} maxFontSizeMultiplier={1.15} numberOfLines={1}>
              {slide.label}
            </Text>
          </View>
          {slides.length > 1 ? (
            <Text style={styles.slideCounter} maxFontSizeMultiplier={1.1}>
              {activeIndex + 1}/{slides.length}
            </Text>
          ) : null}
        </View>

        <Animated.View
          style={[
            styles.bodyWrap,
            {
              opacity: fadeAnim,
              transform: [{ translateX: slideXAnim }],
            },
          ]}
        >
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={[styles.bodyScrollContent, isHeroSlide && styles.bodyScrollContentHero]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {slide.preparedSpeech ? (
              <PreparedSpeechBody details={slide.preparedSpeech} />
            ) : isHeroSlide ? (
              <HeroSlideBody slide={slide} bodyLines={bodyLines} />
            ) : isLexiconSlide ? (
              <LexiconSlideBody slide={slide} bodyLines={bodyLines} />
            ) : (
              <>
                <Text style={styles.headline} maxFontSizeMultiplier={1.25} numberOfLines={3}>
                  {slide.headline}
                </Text>
                {bodyLines.map((line) => (
                  <Text key={`${slide.id}-${line}`} style={styles.bodyText} maxFontSizeMultiplier={1.2} numberOfLines={2}>
                    {line}
                  </Text>
                ))}
              </>
            )}
          </ScrollView>
        </Animated.View>

        <SlideFooter slide={slide} prepared={slide.preparedSpeech} />
      </View>

      {slides.length > 1 ? (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View key={s.id} style={[styles.dot, i === activeIndex ? styles.dotActive : styles.dotInactive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    marginBottom: 4,
    width: '100%',
  },
  card: {
    height: CARD_HEIGHT,
    backgroundColor: NOTION.bg,
    borderWidth: 1,
    borderColor: NOTION.border,
    borderRadius: NOTION.radius,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 14,
    backgroundColor: NOTION.bgLightBlue,
    borderBottomWidth: 1,
    borderBottomColor: NOTION.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  headerLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: NOTION.textMuted,
  },
  slideCounter: {
    fontSize: 11,
    fontWeight: '500',
    color: NOTION.textLight,
    marginLeft: 8,
  },
  bodyWrap: {
    flex: 1,
    minHeight: 120,
    backgroundColor: NOTION.bg,
  },
  bodyScroll: {
    flex: 1,
    backgroundColor: NOTION.bg,
  },
  bodyScrollContent: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexGrow: 1,
  },
  bodyScrollContentHero: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroBody: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  heroHeadline: {
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 36,
    textAlign: 'center',
    color: NOTION.text,
    width: '100%',
  },
  heroSubtext: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    textAlign: 'center',
    color: NOTION.textMuted,
    marginTop: 8,
    width: '100%',
  },
  heroFootnote: {
    fontSize: 12,
    lineHeight: 16,
    fontStyle: 'italic',
    textAlign: 'center',
    color: NOTION.textLight,
    marginTop: 6,
    width: '100%',
  },
  lexiconBody: {
    gap: 6,
  },
  lexiconHeadline: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    color: NOTION.text,
  },
  lexiconBodyText: {
    fontSize: 14,
    lineHeight: 20,
    color: NOTION.textMuted,
    fontWeight: '400',
  },
  lexiconFootnote: {
    fontSize: 12,
    lineHeight: 16,
    color: NOTION.textLight,
    fontStyle: 'italic',
    marginTop: 2,
  },
  headline: {
    fontSize: 17,
    fontWeight: '700',
    color: NOTION.text,
    lineHeight: 22,
    marginBottom: 6,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 18,
    color: NOTION.textMuted,
    marginBottom: 4,
  },
  preparedBody: {
    gap: 7,
  },
  propertyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  propertyLabel: {
    width: 72,
    fontSize: 11,
    fontWeight: '500',
    color: NOTION.textLight,
    paddingTop: 1,
  },
  propertyValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '400',
    color: NOTION.text,
    lineHeight: 18,
  },
  propertyValueStrong: {
    fontSize: 14,
    fontWeight: '600',
  },
  tagRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  notionTag: {
    backgroundColor: NOTION.bgFooter,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: NOTION.border,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  notionTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: NOTION.textMuted,
  },
  linkBtn: {
    flex: 1,
    alignSelf: 'flex-start',
  },
  linkBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: NOTION.link,
    textDecorationLine: 'underline',
  },
  footer: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: NOTION.bgLightBlue,
    borderTopWidth: 1,
    borderTopColor: NOTION.border,
    gap: 4,
    justifyContent: 'center',
  },
  footerPlaceholder: {
    height: 38,
    backgroundColor: NOTION.bgLightBlue,
    borderTopWidth: 1,
    borderTopColor: NOTION.border,
  },
  footerLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minWidth: 0,
  },
  footerRole: {
    fontSize: 11,
    fontWeight: '500',
    color: NOTION.textLight,
    flexShrink: 0,
  },
  footerDot: {
    fontSize: 11,
    color: NOTION.textLight,
  },
  footerName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: NOTION.text,
  },
  footerHairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: NOTION.border,
    marginVertical: 2,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  dot: {
    borderRadius: 999,
  },
  dotActive: {
    width: 6,
    height: 6,
    backgroundColor: NOTION.textMuted,
  },
  dotInactive: {
    width: 5,
    height: 5,
    backgroundColor: NOTION.border,
  },
});
