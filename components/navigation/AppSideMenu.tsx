import { useAppData } from '@/contexts/AppDataContext';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { useMenu } from '@/contexts/MenuContext';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useThemeColor } from '@/hooks/useThemeColor';
import { DEFAULT_APP_META } from '@/storage/defaults';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect } from 'react';
import {
  Alert,
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useAnimatedValue } from '@/hooks/useAnimatedValue';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MENU_RATIO = 0.72;
const ANIM_DURATION = 250;

// ─── HamburgerButton ──────────────────────────────────────────────────────────

interface HamburgerButtonProps {
  style?: StyleProp<ViewStyle>;
}

export function HamburgerButton({ style }: HamburgerButtonProps) {
  const { openMenu } = useMenu();
  const text = useThemeColor({}, 'text');
  const scaleAnim = useAnimatedValue(1);

  const onPressIn = () =>
    Animated.spring(scaleAnim, { toValue: 0.92, useNativeDriver: true, speed: 30, bounciness: 0 }).start();

  const onPressOut = () =>
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 4 }).start();

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        onPress={openMenu}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.hamburgerBtn}
        accessibilityLabel="Open menu"
        accessibilityRole="button"
      >
        <MaterialIcons name="menu" size={24} color={text} />
      </Pressable>
    </Animated.View>
  );
}

// ─── AppSideMenu ──────────────────────────────────────────────────────────────

export function AppSideMenu() {
  const { isOpen, closeMenu } = useMenu();
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const menuWidth = screenWidth * MENU_RATIO;

  const { clearActiveMatch, setMatchArchive, setPlayerProfiles, setAppMeta } = useAppData();
  const { resetMatch } = useGame();
  // `user` stays available offline; `session` would be null without internet.
  const { user: authUser, signOut } = useAuth();
  const { profile, avatarDisplayUri, clearProfile } = useUserProfile();

  const bg = useThemeColor({}, 'cardBackground');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const neutral100 = useThemeColor({}, 'neutral100');
  const neutral200 = useThemeColor({}, 'neutral200');
  const darkBorder = useThemeColor({ light: '#ffffff', dark: '#09090b' }, 'background');

  const translateX = useAnimatedValue(menuWidth);
  const backdropOpacity = useAnimatedValue(0);

  // Keep translateX in sync when screen width changes (orientation / web resize)
  useEffect(() => {
    if (!isOpen) translateX.setValue(menuWidth);
  }, [menuWidth]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isOpen) {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: ANIM_DURATION,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: ANIM_DURATION,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: menuWidth,
          duration: ANIM_DURATION,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: ANIM_DURATION,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isOpen, menuWidth]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSettings = useCallback(() => {
    closeMenu();
    // Small delay so the modal starts dismissing before the push animation
    setTimeout(() => router.push('/settings'), 150);
  }, [closeMenu]);

  const handleHistory = useCallback(() => {
    closeMenu();
    setTimeout(() => router.push('/history'), 150);
  }, [closeMenu]);

  const handlePlayers = useCallback(() => {
    closeMenu();
    setTimeout(() => router.push('/players'), 150);
  }, [closeMenu]);

  const handleAbout = useCallback(() => {
    closeMenu();
    setTimeout(() => router.push('/about'), 150);
  }, [closeMenu]);

  const handleProfile = useCallback(() => {
    closeMenu();
    setTimeout(() => router.push('/profile'), 150);
  }, [closeMenu]);

  const performLogout = useCallback(
    async (opts: { keepHistory: boolean }) => {
      closeMenu();

      try {
        // Sensitive state cleanup
        await clearActiveMatch().catch(() => { });
        await setAppMeta({ ...DEFAULT_APP_META }).catch(() => { });
        resetMatch({ keepSetup: false });

        if (!opts.keepHistory) {
          await setMatchArchive([]).catch(() => { });
          await setPlayerProfiles([]).catch(() => { });
        }

        // Clear local profile (incl. avatar URI)
        await clearProfile().catch(() => { });

        // Remove cached local user marker
        AsyncStorage.removeItem('AUTH_USER_ID').catch(() => { });

        // Revokes the session when online and always wipes stored credentials.
        await signOut();
      } finally {
        // Always redirect, even if part of the cleanup failed
        router.replace('/(auth)/sign-in');
      }
    },
    [
      closeMenu,
      clearActiveMatch,
      setAppMeta,
      resetMatch,
      setMatchArchive,
      setPlayerProfiles,
      clearProfile,
      signOut,
    ],
  );

  const handleLogout = useCallback(() => {
    // Alert buttons don't work on react-native-web, so use the browser's dialogs.
    if (Platform.OS === 'web') {
      if (!globalThis.confirm?.('Log out?')) return;
      const keepHistory = !!globalThis.confirm?.(
        'Keep your local match history on this device?\n\nOK = keep it, Cancel = remove it.',
      );
      void performLogout({ keepHistory });
      return;
    }
    Alert.alert(
      'Log out?',
      'Are you sure you want to log out?\n\nDo you want to keep local match history on this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out (Keep history)',
          style: 'destructive',
          onPress: () => void performLogout({ keepHistory: true }),
        },
        {
          text: 'Log out (Remove history)',
          style: 'destructive',
          onPress: () => void performLogout({ keepHistory: false }),
        },
      ],
    );
  }, [performLogout]);

  const handleGuestSignIn = useCallback(() => {
    closeMenu();
    setTimeout(() => router.push('/(auth)/sign-in'), 150);
  }, [closeMenu]);

  const handleGuestSignUp = useCallback(() => {
    closeMenu();
    setTimeout(() => router.push('/(auth)/sign-up'), 150);
  }, [closeMenu]);

  const displayName = profile?.name?.trim() || authUser?.email?.split('@')[0] || 'User';
  const email = profile?.email || authUser?.email || '';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'U';

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="none"
      onRequestClose={closeMenu}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* Dim backdrop */}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: backdropOpacity }]}
        pointerEvents={isOpen ? 'auto' : 'none'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} />
      </Animated.View>

      {/* Slide-in panel */}
      <Animated.View
        style={[
          styles.panel,
          {
            width: menuWidth,
            backgroundColor: bg,
            paddingTop: insets.top + 4,
            paddingBottom: Math.max(insets.bottom, 20),
            transform: [{ translateX }],
            shadowColor: '#000',
          },
        ]}
      >
        {/* Close button */}
        <TouchableOpacity
          onPress={closeMenu}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          // In normal layout flow, so the panel padding keeps it below the status bar.
          style={styles.closeFab}
          accessibilityLabel="Close menu"
        >
          <MaterialIcons name="close" size={20} color={muted} />
        </TouchableOpacity>

        {/* Profile header card / Guest mode */}
        <View style={styles.topBlock}>
          {authUser ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleProfile}
              style={[styles.profileCardWrap, { borderColor: border }]}
            >
              <LinearGradient
                colors={[primary + '26', primary + '0D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.profileCard}
              >
                <View style={[styles.avatar72, { borderColor: darkBorder }]}>
                  {avatarDisplayUri ? (
                    <Image source={{ uri: avatarDisplayUri }} style={styles.avatarImg} contentFit="cover" />
                  ) : (
                    <Text style={[styles.avatarInitials, { color: text }]}>{initials}</Text>
                  )}
                </View>

                <View style={styles.profileText}>
                  <Text numberOfLines={1} style={[styles.profileName, { color: text }]}>
                    {displayName}
                  </Text>
                  <Text numberOfLines={1} style={[styles.profileEmail, { color: muted }]}>
                    {email}
                  </Text>
                  {profile?.role ? (
                    <View style={[styles.rolePill, { backgroundColor: primary + '1A', borderColor: primary + '33' }]}>
                      <Text style={[styles.roleText, { color: primary }]}>{profile.role}</Text>
                    </View>
                  ) : null}
                </View>

                <MaterialIcons name="chevron-right" size={22} color={muted} />
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={[styles.guestCard, { backgroundColor: neutral100, borderColor: border }]}>
              <Text style={[styles.guestTitle, { color: text }]}>Sign in</Text>
              <Text style={[styles.guestSub, { color: muted }]}>
                Sign in to sync your matches across devices.
              </Text>
              <View style={styles.guestBtns}>
                <TouchableOpacity
                  onPress={handleGuestSignIn}
                  activeOpacity={0.8}
                  style={[styles.guestBtnPrimary, { backgroundColor: primary }]}
                >
                  <Text style={styles.guestBtnPrimaryText}>Sign In</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleGuestSignUp}
                  activeOpacity={0.8}
                  style={[styles.guestBtnSecondary, { borderColor: border }]}
                >
                  <Text style={[styles.guestBtnSecondaryText, { color: text }]}>Create account</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Menu items */}
        <View style={styles.menuItems}>
          {/* Game Settings */}
          <TouchableOpacity
            style={[styles.menuItem, { borderBottomColor: border }]}
            onPress={handleSettings}
            activeOpacity={0.7}
          >
            <View style={[styles.menuItemIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="settings" size={20} color={primary} />
            </View>
            <Text style={[styles.menuItemLabel, { color: text }]}>Game Settings</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>

          {/* History */}
          <TouchableOpacity
            style={[styles.menuItem, { borderBottomColor: border }]}
            onPress={handleHistory}
            activeOpacity={0.7}
          >
            <View style={[styles.menuItemIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="history" size={20} color={primary} />
            </View>
            <Text style={[styles.menuItemLabel, { color: text }]}>History</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>

          {/* Players */}
          <TouchableOpacity
            style={[styles.menuItem, { borderBottomColor: border }]}
            onPress={handlePlayers}
            activeOpacity={0.7}
          >
            <View style={[styles.menuItemIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="people" size={20} color={primary} />
            </View>
            <Text style={[styles.menuItemLabel, { color: text }]}>Players</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>

          {/* About */}
          <TouchableOpacity
            style={[styles.menuItem, { borderBottomColor: border }]}
            onPress={handleAbout}
            activeOpacity={0.7}
          >
            <View style={[styles.menuItemIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="info-outline" size={20} color={primary} />
            </View>
            <Text style={[styles.menuItemLabel, { color: text }]}>About</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>

          {/* Logout */}
          <TouchableOpacity
            style={[styles.menuItem, { borderBottomWidth: 0 }]}
            onPress={handleLogout}
            activeOpacity={0.7}
            disabled={!authUser}
          >
            <View style={[styles.menuItemIcon, { backgroundColor: danger + '18' }]}>
              <MaterialIcons name="logout" size={20} color={danger} />
            </View>
            <Text style={[styles.menuItemLabel, { color: authUser ? danger : muted }]}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Bottom spacer fill */}
        <View style={{ flex: 1 }} />
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: neutral200 }]}>v1.0</Text>
          <Text style={[styles.copyrightText, { color: '#FFFFFF' }]}> (C) Stephen Saviye 2026 </Text>
        </View>
      </Animated.View>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  hamburgerBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },

  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },

  panel: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    shadowOffset: { width: -3, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 24,
  },

  closeFab: {
    alignSelf: 'flex-end',
    marginRight: 10,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },

  topBlock: {
    paddingHorizontal: 12,
    marginTop: 6,
  },

  profileCardWrap: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },

  profileCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  avatar72: {
    width: 72,
    height: 72,
    borderRadius: 999,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },

  avatarImg: {
    width: '100%',
    height: '100%',
  },

  avatarInitials: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.4,
  },

  profileText: {
    flex: 1,
    gap: 3,
  },

  profileName: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },

  profileEmail: {
    fontSize: 12,
    fontWeight: '500',
  },

  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },

  roleText: {
    fontSize: 11,
    fontWeight: '700',
  },

  menuItems: {
    marginTop: 14,
    marginHorizontal: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },

  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  menuItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  menuItemLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },

  guestCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },

  guestTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.2,
  },

  guestSub: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },

  guestBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },

  guestBtnPrimary: {
    flex: 1,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },

  guestBtnPrimaryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },

  guestBtnSecondary: {
    flex: 1,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },

  guestBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '800',
  },

  footerText: {
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '500',
    opacity: 0.8,
  },
  footer: {
    paddingBottom: 12,
    alignItems: 'center',
    gap: 2,
  },
  copyrightText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
});
