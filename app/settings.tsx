import { useAppData } from '@/contexts/AppDataContext';
import { useGame } from '@/contexts/GameContext';
import { useGameSettings } from '@/contexts/GameSettingsContext';
import { useThemeColor } from '@/hooks/useThemeColor';
import { requestTour } from '@/lib/appTour';
import { confirmAction, showMessage } from '@/lib/dialogs';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, ToastAndroid, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── SettingRow ───────────────────────────────────────────────────────────────

interface SettingRowProps {
  label: string;
  description: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  iconName: React.ComponentProps<typeof MaterialIcons>['name'];
  iconColor: string;
  tintColor: string;
  textColor: string;
  mutedColor: string;
  borderColor: string;
  cardBg: string;
  isLast?: boolean;
}

function SettingRow({
  label,
  description,
  value,
  onValueChange,
  iconName,
  iconColor,
  tintColor,
  textColor,
  mutedColor,
  borderColor,
  cardBg,
  isLast,
}: SettingRowProps) {
  return (
    <View
      style={[
        st.row,
        { backgroundColor: cardBg, borderBottomColor: borderColor },
        isLast && st.rowLast,
      ]}
    >
      <View style={[st.iconWrap, { backgroundColor: iconColor + '18' }]}>
        <MaterialIcons name={iconName} size={18} color={iconColor} />
      </View>
      <View style={st.rowBody}>
        <Text style={[st.rowLabel, { color: textColor }]}>{label}</Text>
        <Text style={[st.rowDesc, { color: mutedColor }]}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: borderColor, true: tintColor + 'aa' }}
        thumbColor={value ? tintColor : mutedColor}
        ios_backgroundColor={borderColor}
      />
    </View>
  );
}

// ─── SettingsScreen ───────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const { settings, setConfirmPenalties,setAutoResumeUnfinishedMatch, setEnableLongPressRace, setLastSetup } = useGameSettings();
  const { match, setup, resetMatch } = useGame();
  const { clearActiveMatch } = useAppData();
  const insets = useSafeAreaInsets();

  const bg = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const cardBg = useThemeColor({}, 'cardBackground');
  const border = useThemeColor({}, 'cardBorder');
  const muted = useThemeColor({}, 'neutral500');
  const primary = useThemeColor({}, 'primary');
  const warning = useThemeColor({}, 'warning');
  const accent = useThemeColor({}, 'accent');
  const danger = useThemeColor({}, 'danger');

  const handleResetMatch = async () => {
    const confirmed = await confirmAction({
      title: 'Reset Current Match?',
      message: 'This will end the current game and return to setup. Player names and ball range will be kept.',
      confirmText: 'Yes, Reset',
      destructive: true,
    });
    if (!confirmed) return;

    // Remember the lineup so setup opens pre-filled.
    if (setup) {
      setLastSetup({
        startBall: setup.startBall,
        endBall: setup.endBall,
        players: setup.players.map((p) => p.name),
        playerIds: setup.players.map((p) => p.id),
      });
    }
    resetMatch({ keepSetup: true });
    clearActiveMatch();
    router.replace('/(tabs)');

    const msg = 'Match reset. You can modify the lineup and start again.';
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      showMessage('Reset Successful', msg);
    }
  };

  return (
    <View style={[st.screen, { backgroundColor: bg }]}>
      {/* Header */}
      <View
        style={[
          st.header,
          {
            borderBottomColor: border,
            paddingTop: insets.top + 8,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={st.backBtn}
        >
          <MaterialIcons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text style={[st.title, { color: text }]}>Settings</Text>
        <View style={st.backBtn} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[st.scrollContent, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Game Settings ──────────────────────────────────────── */}
        <Text style={[st.sectionHeader, { color: muted }]}>GAME SETTINGS</Text>

        <View style={[st.card, { borderColor: border }]}>
          <SettingRow
            label="Confirm RACE / NO POINT"
            description="Require confirmation before recording penalties"
            value={settings.confirmPenalties}
            onValueChange={setConfirmPenalties}
            iconName="warning"
            iconColor={warning}
            tintColor={warning}
            textColor={text}
            mutedColor={muted}
            borderColor={border}
            cardBg={cardBg}
          />
          <SettingRow
            label="Auto Resume"
            description="Automatically resume your last unfinished match on startup"
            value={settings.autoResumeUnfinishedMatch}
            onValueChange={setAutoResumeUnfinishedMatch}
            iconName="restore"
            iconColor={primary}
            tintColor={primary}
            textColor={text}
            mutedColor={muted}
            borderColor={border}
            cardBg={cardBg}
            isLast
          />
          <SettingRow
            label="Enable Long Press Race"
            description="Press and hold a player card to manually record a race"
            value={settings.enableLongPressRace}
            onValueChange={setEnableLongPressRace}
            iconName="timer"
            iconColor={primary}
            tintColor={primary}
            textColor={text}
            mutedColor={muted}
            borderColor={border}
            cardBg={cardBg}
            isLast
          />
        </View>

        {/* ── Match Actions (Reset) ────────────────────────────── */}
        {match && !match.isGameOver && (
          <>
            <Text style={[st.sectionHeader, { color: muted, marginTop: 12 }]}>ACTIVE MATCH</Text>
            <View style={[st.card, { borderColor: danger + '44' }]}>
              <TouchableOpacity
                style={[st.row, { backgroundColor: cardBg, borderBottomWidth: 0 }]}
                onPress={handleResetMatch}
                activeOpacity={0.7}
              >
                <View style={[st.iconWrap, { backgroundColor: danger + '18' }]}>
                  <MaterialIcons name="refresh" size={18} color={danger} />
                </View>
                <View style={st.rowBody}>
                  <Text style={[st.rowLabel, { color: danger, fontWeight: '700' }]}>Reset Current Match</Text>
                  <Text style={[st.rowDesc, { color: muted }]}>End game and return to setup</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={muted} />
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* ── Info callouts ───────────────────────────────────────── */}
        {settings.confirmPenalties === false && (
          <View style={[st.callout, { backgroundColor: warning + '12', borderColor: warning + '33' }]}>
            <MaterialIcons name="info-outline" size={16} color={warning} style={st.calloutIcon} />
            <Text style={[st.calloutText, { color: warning }]}>
              RACE and NO POINT will be recorded immediately without a confirmation prompt.
            </Text>
          </View>
        )}

        {/* ── Help ──────────────────────────────────────────────── */}
        <Text style={[st.sectionHeader, { color: muted }]}>HELP</Text>
        <View style={[st.card, { borderColor: border }]}>
          <TouchableOpacity
            style={[st.row, { backgroundColor: cardBg, borderBottomWidth: 0 }]}
            onPress={() => {
              router.navigate('/(tabs)');
              requestTour();
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <View style={[st.iconWrap, { backgroundColor: accent + '18' }]}>
              <MaterialIcons name="tour" size={18} color={accent} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Show app tour</Text>
              <Text style={[st.rowDesc, { color: muted }]}>A quick 4-step guide to using the app</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>
        </View>

        {/* ── About ─────────────────────────────────────────────── */}
        <Text style={[st.sectionHeader, { color: muted }]}>ABOUT</Text>
        <View style={[st.card, { borderColor: border }]}>
          <View style={[st.row, { backgroundColor: cardBg, borderBottomColor: border }, st.rowLast]}>
            <View style={[st.iconWrap, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="sports" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Pool Tablescore</Text>
              <Text style={[st.rowDesc, { color: muted }]}>Numerical rotation scoring system</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  scrollContent: {
    paddingTop: 20,
  },
  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginHorizontal: 16,
    marginBottom: 8,
    marginTop: 4,
  },
  card: {
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  rowDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  callout: {
    marginHorizontal: 16,
    marginTop: -8,
    marginBottom: 20,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  calloutIcon: {
    marginTop: 1,
    flexShrink: 0,
  },
  calloutText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
