import { useThemeColor } from '@/hooks/useThemeColor';
import { supabase } from '@/lib/supabaseClient';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();

  const bg = useThemeColor({}, 'background');
  const cardBg = useThemeColor({}, 'cardBackground');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const accent = useThemeColor({}, 'accent');

  const [email, setEmail] = useState(emailParam ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
    );
    setLoading(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    setSent(true);
  };

  return (
    <KeyboardAvoidingView
      style={[st.flex, { backgroundColor: bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          st.scroll,
          {
            paddingTop: Math.max(insets.top, 60),
            paddingBottom: insets.bottom + 24
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={st.centered}>
          <Image
            source={require('../../assets/images/icon.png')}
            style={st.logo}
            contentFit="contain"
          />
        </View>

        <View style={st.titleBlock}>
          <Text style={[st.title, { color: text }]}>Reset Password</Text>
          <Text style={[st.subtitle, { color: muted }]}>
            Enter your email and we{"'"}ll send a reset link
          </Text>
        </View>

        {/* Form card */}
        <View style={[st.card, { backgroundColor: cardBg, borderColor: border }]}>
          {/* Email */}
          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: muted }]}>EMAIL</Text>
            <TextInput
              style={[
                st.input,
                { color: text, borderColor: border, backgroundColor: bg },
                sent && st.inputDisabled,
              ]}
              placeholder="you@example.com"
              placeholderTextColor={muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              editable={!sent}
            />
          </View>

          {/* Inline error */}
          {error && (
            <View style={[st.errorBox, { backgroundColor: danger + '12', borderColor: danger + '33' }]}>
              <MaterialIcons name="error-outline" size={14} color={danger} />
              <Text style={[st.errorText, { color: danger }]}>{error}</Text>
            </View>
          )}

          {/* Success message */}
          {sent && (
            <View style={[st.successBox, { backgroundColor: accent + '12', borderColor: accent + '33' }]}>
              <MaterialIcons name="mark-email-read" size={20} color={accent} />
              <Text style={[st.successText, { color: accent }]}>
                Check your inbox — a password reset link is on its way.
              </Text>
            </View>
          )}

          {/* Submit */}
          {!sent && (
            <Pressable
              style={[st.btn, { backgroundColor: primary }, loading && st.btnDisabled]}
              onPress={handleReset}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={st.btnText}>Send Reset Link</Text>
              )}
            </Pressable>
          )}

          {sent && (
            <Pressable
              style={[st.btn, { backgroundColor: primary }]}
              onPress={() => router.push('/(auth)/sign-in')}
            >
              <Text style={st.btnText}>Return to Sign In</Text>
            </Pressable>
          )}
        </View>

        {/* Footer link */}
        <View style={st.footerLinks}>
          <Pressable onPress={() => router.push('/(auth)/sign-in')}>
            <Text style={[st.link, { color: muted }]}>
              Remembered it?{' '}
              <Text style={[st.linkBold, { color: primary }]}>Sign In</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: 28,
    flexGrow: 1,
    justifyContent: 'center',
  },
  centered: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: 120,
    height: 120,
  },
  attribution: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: -15,
    letterSpacing: 0.5,
  },
  titleBlock: {
    alignItems: 'center',
    marginBottom: 32,
    gap: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    opacity: 0.8,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    gap: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginLeft: 4,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  successText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  btn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  footerLinks: {
    marginTop: 32,
    alignItems: 'center',
    gap: 16,
  },
  link: {
    fontSize: 15,
    fontWeight: '600',
  },
  linkBold: {
    fontWeight: '800',
  },
});
