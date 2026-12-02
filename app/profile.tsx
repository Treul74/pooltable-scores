import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAnimatedValue } from '@/hooks/useAnimatedValue';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppData } from '@/contexts/AppDataContext';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { useUserProfile } from '@/contexts/UserProfileContext';
import { useThemeColor } from '@/hooks/useThemeColor';
import { supabase } from '@/lib/supabaseClient';
import { deleteMyAccount } from '@/lib/supabaseRepo';
import { DEFAULT_APP_META } from '@/storage/defaults';
import { confirmAction, showMessage } from '@/lib/dialogs';

function initialsFrom(name: string, fallback: string): string {
  const base = name.trim() || fallback.trim();
  const parts = base.split(' ').filter(Boolean);
  const raw =
    parts.length >= 2
      ? `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`
      : `${parts[0]?.[0] ?? ''}`;
  return (raw || 'U').toUpperCase();
}

function AnimatedPressableButton({
  onPress,
  children,
  style,
  disabled,
}: {
  onPress: () => void;
  children: React.ReactNode;
  style?: any;
  disabled?: boolean;
}) {
  const scale = useAnimatedValue(1);
  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        onPressIn={() => Animated.spring(scale, { toValue: 0.96, useNativeDriver: true, speed: 30, bounciness: 0 }).start()}
        onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 4 }).start()}
        style={({ pressed }) => [st.btnBase, pressed && { opacity: 0.92 }]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  // `user` stays available offline; `session` would be null without internet.
  const { user: authUser, signOut } = useAuth();
  const { profile, isProfileReady, avatarDisplayUri, updateProfile, clearProfile } = useUserProfile();
  const { clearActiveMatch, setMatchArchive, setPlayerProfiles, setAppMeta } = useAppData();
  const { resetMatch } = useGame();

  const bg = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const cardBg = useThemeColor({}, 'cardBackground');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const neutral100 = useThemeColor({}, 'neutral100');
  const darkBorder = useThemeColor({ light: '#ffffff', dark: '#09090b' }, 'background');

  const email = profile?.email || authUser?.email || '';

  // Local editable state — seeded from persisted profile
  const [name, setName] = useState(profile?.name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Re-seed the inputs when a different profile loads (e.g. another account).
  // Done during render, React's recommended way to reset state from a prop.
  const [seededFor, setSeededFor] = useState(profile?.userId ?? null);
  if (profile && profile.userId !== seededFor) {
    setSeededFor(profile.userId);
    setName(profile.name ?? '');
    setPhone(profile.phone ?? '');
  }

  // Dirty check — show Save button only when values differ from what's persisted
  const savedName = profile?.name ?? '';
  const savedPhone = profile?.phone ?? '';
  const isDirty = name.trim() !== savedName || phone.trim() !== savedPhone;

  const handleSave = useCallback(async () => {
    const nextName = name.trim();
    const nextPhone = phone.trim() || undefined;

    if (!nextName) {
      showMessage('Name required', 'Please enter your full name before saving.');
      return;
    }

    setSaving(true);
    setSaveSuccess(false);

    try {
      // Save on the device first so it works offline.
      await updateProfile({ name: nextName, phone: nextPhone });

      // Then push to Supabase auth user_metadata (fails while offline).
      const { error } = await supabase.auth
        .updateUser({
          data: {
            display_name: nextName,
            phone: nextPhone ?? null,
          },
        })
        .catch((e: unknown) => ({ error: e instanceof Error ? e : new Error(String(e)) }));

      if (error) {
        showMessage(
          'Saved on this device',
          'Could not reach the server, so other devices won’t see this change yet. Save again when you are online to sync it.',
        );
        return;
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (e: unknown) {
      showMessage('Save failed', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  }, [name, phone, updateProfile]);

  const initials = useMemo(
    () => initialsFrom(profile?.name ?? '', (email.split('@')[0] ?? 'User') || 'User'),
    [profile?.name, email],
  );

  const requestAndPick = async (mode: 'library' | 'camera') => {
    if (Platform.OS === 'web' && mode === 'camera') {
      showMessage('Not available', 'Camera capture is not supported on web.');
      return;
    }

    if (mode === 'library') {
      // No permission request: the system photo picker (Android) / PHPicker (iOS) only shares
      // the photo the user picks. Google Play restricts broad READ_MEDIA_IMAGES access.
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        // allowsEditing on web opens a crop dialog that may be silently dismissed
        allowsEditing: Platform.OS !== 'web',
        aspect: [1, 1],
        // Always request base64 — avoids content:// fetch hangs on Android
        base64: true,
      });
      if (res.canceled) return;
      const asset = res.assets?.[0];
      if (!asset) return;

      // On Android, prefer the data: URI from base64 to avoid content:// fetch hangs.
      // On web, asset.uri is often empty so data: URI is the only option.
      // On iOS, asset.uri is reliable but we still use data: for consistency.
      let usableUri: string | null = null;
      if (asset.base64 && asset.mimeType) {
        usableUri = `data:${asset.mimeType};base64,${asset.base64}`;
      } else if (asset.uri) {
        usableUri = asset.uri;
      }
      if (!usableUri) {
        showMessage('Could not read photo', 'Please try a different image.');
        return;
      }

      setUploading(true);
      try {
        await updateProfile({ avatarUri: usableUri });
      } finally {
        setUploading(false);
      }
      return;
    }

    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (perm.status !== 'granted') {
      showMessage('Permission needed', 'Please allow camera access to take a profile photo.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
      // Always request base64 to avoid file:// fetch hangs on Android
      base64: true,
    });
    if (res.canceled) return;
    const asset = res.assets?.[0];
    if (asset) {
      let usableUri: string | null = null;
      if (asset.base64 && asset.mimeType) {
        usableUri = `data:${asset.mimeType};base64,${asset.base64}`;
      } else if (asset.uri) {
        usableUri = asset.uri;
      }
      if (usableUri) {
        setUploading(true);
        try {
          await updateProfile({ avatarUri: usableUri });
        } finally {
          setUploading(false);
        }
      }
    }
  };

  const handleChangePhoto = () => {
    // On web, Alert.alert doesn't render multi-button dialogs — open the picker directly.
    if (Platform.OS === 'web') {
      void requestAndPick('library');
      return;
    }

    Alert.alert(
      'Profile photo',
      'Choose an option',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Select from gallery', onPress: () => void requestAndPick('library') },
        { text: 'Take photo', onPress: () => void requestAndPick('camera') },
        ...(profile?.avatarUri
          ? [{ text: 'Remove photo', style: 'destructive' as const, onPress: () => void updateProfile({ avatarUri: undefined }) }]
          : []),
      ],
    );
  };

  const performLogout = async (opts: { keepHistory: boolean }) => {
    try {
      await clearActiveMatch().catch(() => { });
      await setAppMeta({ ...DEFAULT_APP_META }).catch(() => { });
      resetMatch({ keepSetup: false });

      if (!opts.keepHistory) {
        await setMatchArchive([]).catch(() => { });
        await setPlayerProfiles([]).catch(() => { });
      }

      await clearProfile().catch(() => { });
      AsyncStorage.removeItem('AUTH_USER_ID').catch(() => { });

      // Revokes the session when online and always wipes stored credentials.
      await signOut();
    } finally {
      router.replace('/(auth)/sign-in');
    }
  };

  const handleLogout = () => {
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
        { text: 'Log out (Keep history)', style: 'destructive', onPress: () => void performLogout({ keepHistory: true }) },
        { text: 'Log out (Remove history)', style: 'destructive', onPress: () => void performLogout({ keepHistory: false }) },
      ],
    );
  };

  const performDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteMyAccount();
    } catch (e: any) {
      setDeleting(false);
      showMessage('Could not delete account', e?.message ?? 'Please check your connection and try again.');
      return;
    }
    // Account is gone on the server; wipe everything on this device too.
    await performLogout({ keepHistory: false });
  };

  const handleDeleteAccount = async () => {
    const confirmed = await confirmAction({
      title: 'Delete account permanently?',
      message:
        'This deletes your account, profile, profile photo and all synced matches, history, rankings and settings. ' +
        'This cannot be undone.',
      confirmText: 'Delete account',
      destructive: true,
    });
    if (confirmed) void performDeleteAccount();
  };

  if (!isProfileReady) {
    return (
      <View style={[st.screen, { backgroundColor: bg, paddingTop: insets.top }]}>
        <View style={st.loading}>
          <ActivityIndicator />
        </View>
      </View>
    );
  }

  // Guest fallback (should be rare because AuthGuard redirects)
  if (!authUser) {
    return (
      <View style={[st.screen, { backgroundColor: bg }]}>
        <View style={[st.header, { borderBottomColor: border, paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={st.backBtn}>
            <MaterialIcons name="arrow-back" size={24} color={text} />
          </TouchableOpacity>
          <Text style={[st.title, { color: text }]}>Profile</Text>
          <View style={st.backBtn} />
        </View>
        <View style={st.guestWrap}>
          <Text style={[st.guestTitle, { color: text }]}>Sign in to view your profile</Text>
          <Text style={[st.guestSub, { color: muted }]}>Your profile is linked to your account.</Text>
          <AnimatedPressableButton onPress={() => router.replace('/(auth)/sign-in')} style={{ marginTop: 16 }}>
            <View style={[st.ctaBtn, { backgroundColor: primary }]}>
              <Text style={st.ctaBtnText}>Sign In</Text>
            </View>
          </AnimatedPressableButton>
        </View>
      </View>
    );
  }

  return (
    <View style={[st.screen, { backgroundColor: bg }]}>
      {/* Header */}
      <View style={[st.header, { borderBottomColor: border, paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={st.backBtn}>
          <MaterialIcons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text style={[st.title, { color: text }]}>Profile</Text>

        {/* Save button — visible only when something changed */}
        {isDirty || saving || saveSuccess ? (
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving || !isDirty}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[st.saveBtn, { backgroundColor: saveSuccess ? '#22c55e' : primary, opacity: saving ? 0.6 : 1 }]}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" style={{ width: 18, height: 18 }} />
            ) : saveSuccess ? (
              <MaterialIcons name="check" size={16} color="#fff" />
            ) : (
              <Text style={st.saveBtnText}>Save</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View style={st.backBtn} />
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar section */}
        <View style={st.avatarSection}>
          <View style={[st.avatar96, { borderColor: darkBorder }]}>
            {uploading ? (
              <ActivityIndicator color={primary} />
            ) : avatarDisplayUri ? (
              <Image source={{ uri: avatarDisplayUri }} style={st.avatarImg} contentFit="cover" />
            ) : (
              <Text style={[st.avatarInitials, { color: text }]}>{initials}</Text>
            )}
          </View>

          <AnimatedPressableButton onPress={handleChangePhoto} disabled={uploading} style={{ width: '100%' }}>
            <View style={[st.changePhotoBtn, { backgroundColor: primary }]}>
              <MaterialIcons name="photo-camera" size={18} color="#fff" />
              <Text style={st.changePhotoText}>Change Photo</Text>
            </View>
          </AnimatedPressableButton>

          {profile?.role ? (
            <View style={[st.rolePill, { backgroundColor: primary + '12', borderColor: primary + '33' }]}>
              <Text style={[st.roleText, { color: primary }]}>{profile.role}</Text>
            </View>
          ) : null}
        </View>

        {/* Personal info */}
        <Text style={[st.sectionHeader, { color: muted }]}>PERSONAL INFO</Text>
        <View style={[st.card, { borderColor: border, backgroundColor: cardBg }]}>
          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: muted }]}>FULL NAME</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={muted}
              style={[st.input, { color: text, borderColor: border, backgroundColor: bg }]}
              autoCapitalize="words"
            />
          </View>

          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: muted }]}>EMAIL (READ ONLY)</Text>
            <View style={[st.readonlyRow, { borderColor: border, backgroundColor: neutral100 }]}>
              <MaterialIcons name="mail-outline" size={16} color={muted} />
              <Text numberOfLines={1} style={[st.readonlyText, { color: text }]}>{email}</Text>
            </View>
          </View>

          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: muted }]}>PHONE</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Optional"
              placeholderTextColor={muted}
              style={[st.input, { color: text, borderColor: border, backgroundColor: bg }]}
              keyboardType="phone-pad"
            />
          </View>

          {profile?.username ? (
            <View style={st.fieldGroup}>
              <Text style={[st.label, { color: muted }]}>USERNAME</Text>
              <View style={[st.readonlyRow, { borderColor: border, backgroundColor: neutral100 }]}>
                <MaterialIcons name="alternate-email" size={16} color={muted} />
                <Text numberOfLines={1} style={[st.readonlyText, { color: text }]}>{profile.username}</Text>
              </View>
            </View>
          ) : null}

          {/* Inline save — visible when dirty or saving */}
          {(isDirty || saving || saveSuccess) && (
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving || !isDirty}
              activeOpacity={0.8}
              style={[st.inlineSaveBtn, {
                backgroundColor: saveSuccess ? '#22c55e' : primary,
                opacity: saving ? 0.7 : 1,
              }]}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : saveSuccess ? (
                <>
                  <MaterialIcons name="check-circle" size={18} color="#fff" />
                  <Text style={st.inlineSaveBtnText}>Saved!</Text>
                </>
              ) : (
                <>
                  <MaterialIcons name="save" size={18} color="#fff" />
                  <Text style={st.inlineSaveBtnText}>Save changes</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Account settings */}
        <Text style={[st.sectionHeader, { color: muted }]}>ACCOUNT</Text>
        <View style={[st.card, { borderColor: border, backgroundColor: cardBg }]}>
          <TouchableOpacity
            style={[st.row, { borderBottomColor: border }]}
            activeOpacity={0.7}
            onPress={() => router.push({ pathname: '/(auth)/forgot-password', params: { email } })}
          >
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="lock-reset" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Change password</Text>
              <Text style={[st.rowDesc, { color: muted }]}>Send a reset link to your email</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[st.row, st.rowLast]}
            activeOpacity={0.7}
            onPress={() => router.push('/about')}
          >
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="verified-user" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Privacy, terms & app info</Text>
              <Text style={[st.rowDesc, { color: muted }]}>Version, terms, and details</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <View style={st.logoutBlock}>
          <TouchableOpacity onPress={handleLogout} activeOpacity={0.7} style={st.logoutBtn}>
            <Text style={[st.logoutText, { color: danger }]}>Logout</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDeleteAccount}
            disabled={deleting}
            activeOpacity={0.7}
            style={[st.deleteAccountBtn, { borderColor: danger }]}
            accessibilityRole="button"
          >
            {deleting ? (
              <ActivityIndicator color={danger} />
            ) : (
              <Text style={[st.deleteAccountText, { color: danger }]}>Delete account</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/delete-account')} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
            <Text style={[st.deleteAccountHint, { color: muted }]}>What gets deleted?</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },

  avatarSection: {
    paddingTop: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 12,
  },

  avatar96: {
    width: 96,
    height: 96,
    borderRadius: 999,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: { fontSize: 26, fontWeight: '900', letterSpacing: 0.5 },

  btnBase: {
    minHeight: 44,
    borderRadius: 12,
  },
  changePhotoBtn: {
    width: '100%',
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  changePhotoText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  rolePill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 4,
  },
  roleText: { fontSize: 12, fontWeight: '800' },

  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginHorizontal: 16,
    marginTop: 22,
    marginBottom: 10,
  },

  card: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 14,
  },

  fieldGroup: { gap: 6 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  readonlyRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  readonlyText: { flex: 1, fontSize: 14, fontWeight: '600' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLast: { borderBottomWidth: 0, paddingBottom: 2 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowBody: { flex: 1, gap: 2 },
  rowLabel: { fontSize: 14, fontWeight: '700', letterSpacing: -0.1 },
  rowDesc: { fontSize: 12, fontWeight: '500', lineHeight: 16 },

  saveBtn: {
    minWidth: 64,
    minHeight: 36,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.1,
  },

  inlineSaveBtn: {
    minHeight: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  inlineSaveBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.1,
  },

  logoutBlock: {
    marginTop: 22,
    paddingTop: 12,
    marginHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  logoutBtn: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  logoutText: { fontSize: 15, fontWeight: '900', letterSpacing: 0.2 },
  deleteAccountBtn: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
  },
  deleteAccountText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.2 },
  deleteAccountHint: { fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 8, textDecorationLine: 'underline' },

  guestWrap: { flex: 1, paddingHorizontal: 20, paddingTop: 26 },
  guestTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.2 },
  guestSub: { marginTop: 6, fontSize: 13, fontWeight: '500', lineHeight: 18 },
  ctaBtn: { minHeight: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  ctaBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});

