import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, type Href } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SafeModal, useSafeOverlayPadding } from '@/components/SafeModal';
import { useThemeColor } from '@/hooks/useThemeColor';
import { hasSeenTour, markTourSeen, onTourRequested } from '@/lib/appTour';

/**
 * Short first-time tour. Kept to four steps on purpose: one per thing a new
 * user must know, then let them explore. Each step switches to the tab it
 * talks about, so the real screen shows behind the card.
 */
type TourStep = {
  tab: string;
  route: Href;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  body: string;
};

const STEPS: TourStep[] = [
  {
    tab: 'Live',
    route: '/(tabs)',
    icon: 'group-add',
    title: 'Set up a match',
    body: 'Tap "Configure Rules & Players", add your players and choose the ball range, then tap START GAME.',
  },
  {
    tab: 'Live',
    route: '/(tabs)',
    icon: 'sports-baseball',
    title: 'Score each shot',
    body: 'Tap Point when the target ball is potted, No Point for a miss, or Race. Made a mistake? Tap Undo. When the last ball goes down, confirm the winner.',
  },
  {
    tab: 'Logs',
    route: '/(tabs)/logs',
    icon: 'list-alt',
    title: 'Fix mistakes in Logs',
    body: 'Every shot is saved here. Long-press or swipe an entry to delete it, or reopen a finished game to correct it.',
  },
  {
    tab: 'Ranking & History',
    route: '/(tabs)/ranking',
    icon: 'emoji-events',
    title: 'See who’s winning',
    body: 'Ranking shows the standings and History keeps every finished match, even offline. You can replay this tour from Settings.',
  },
];

/** Delay before the first launch tour appears, so the screen renders first. */
const FIRST_SHOW_DELAY_MS = 700;

export function AppTour() {
  const [step, setStep] = useState<number | null>(null);
  const overlayPad = useSafeOverlayPadding(16);

  const cardBg = useThemeColor({}, 'cardBackground');
  const border = useThemeColor({}, 'cardBorder');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const primary = useThemeColor({}, 'primary');
  const dotIdle = useThemeColor({}, 'neutral300');

  const goTo = useCallback((index: number) => {
    setStep(index);
    router.navigate(STEPS[index].route);
  }, []);

  // First launch on this device.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    hasSeenTour().then((seen) => {
      if (seen || cancelled) return;
      timer = setTimeout(() => goTo(0), FIRST_SHOW_DELAY_MS);
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [goTo]);

  // Replay from Settings.
  useEffect(() => onTourRequested(() => goTo(0)), [goTo]);

  const finish = useCallback(() => {
    setStep(null);
    markTourSeen();
    router.navigate('/(tabs)');
  }, []);

  if (step === null) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <SafeModal visible transparent animationType="fade" onRequestClose={finish}>
      <View style={[styles.backdrop, overlayPad]}>
        <View
          style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}
          accessibilityViewIsModal
        >
          <View style={styles.topRow}>
            <Text style={[styles.counter, { color: muted }]}>
              {step + 1} of {STEPS.length}
            </Text>
            {!isLast && (
              <Pressable
                onPress={finish}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Skip tour"
              >
                <Text style={[styles.skip, { color: muted }]}>Skip</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.headRow}>
            <View style={[styles.iconWrap, { backgroundColor: primary + '1f' }]}>
              <MaterialIcons name={current.icon} size={24} color={primary} />
            </View>
            <View style={styles.headText}>
              <Text style={[styles.tabChip, { color: primary }]}>{current.tab.toUpperCase()} TAB</Text>
              <Text style={[styles.title, { color: text }]} accessibilityRole="header">
                {current.title}
              </Text>
            </View>
          </View>

          <Text style={[styles.body, { color: text }]}>{current.body}</Text>

          <View style={styles.bottomRow}>
            <View style={styles.dots}>
              {STEPS.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    { backgroundColor: i === step ? primary : dotIdle },
                    i === step && styles.dotActive,
                  ]}
                />
              ))}
            </View>
            <Pressable
              onPress={() => (isLast ? finish() : goTo(step + 1))}
              style={({ pressed }) => [styles.nextBtn, { backgroundColor: primary, opacity: pressed ? 0.85 : 1 }]}
              accessibilityRole="button"
            >
              <Text style={styles.nextText}>{isLast ? 'Get started' : 'Next'}</Text>
              {!isLast && <MaterialIcons name="arrow-forward" size={18} color="#fff" />}
            </Pressable>
          </View>
        </View>
      </View>
    </SafeModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 14,
    // Sits above where the tab bar is, so the tabs stay visible behind the dim.
    marginBottom: 56,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  counter: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  skip: {
    fontSize: 14,
    fontWeight: '700',
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headText: {
    flex: 1,
    gap: 2,
  },
  tabChip: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 20,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  nextText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
});
