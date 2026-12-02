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

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { email: emailParam, notice } = useLocalSearchParams<{
    email?: string;
    /** Set by sign-up / verify-email: 'account-created' or 'email-verified'. */
    notice?: string;
  }>();

  const bg = useThemeColor({}, 'background');
  const cardBg = useThemeColor({}, 'cardBackground');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const success = useThemeColor({}, 'success');

  const [email, setEmail] = useState(emailParam ?? '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAccountMissing, setIsAccountMissing] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  const noticeText =
    notice === 'account-created'
      ? 'Account created. Sign in with your new password.'
      : notice === 'email-verified'
        ? 'Email verified. Sign in with your new password.'
        : null;

  const handleSignIn = async () => {
    setError(null);
    setIsAccountMissing(false);
    setNeedsVerification(false);
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);

    try {
      // No pre-check against user_profiles: signed-out clients can't read it (RLS),
      // and Supabase deliberately doesn't reveal whether an email is registered.
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (authError) {
        setLoading(false);
        if (authError.code === 'email_not_confirmed') {
          setError('Please verify your email before signing in.');
          setNeedsVerification(true); // offer "Enter verification code"
        } else if (authError.message.includes('Invalid login credentials') || authError.message.includes('invalid_confirm_password')) {
          setError('Email or password incorrect.');
          setIsAccountMissing(true); // offer "Create Account" as a next step
        } else {
          setError(authError.message);
        }
        return;
      }

      if (data.session) {
        router.replace('/');
      } else {
        setLoading(false);
        setError('Sign-in successful but no session created. Please try again.');
      }
    } catch (err: any) {
      setLoading(false);
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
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
          <Text style={[st.title, { color: text }]}>Sign In</Text>
          <Text style={[st.subtitle, { color: muted }]}>
            Welcome back to Pool Tablescore
          </Text>
        </View>

        {/* Form card */}
        <View style={[st.card, { backgroundColor: cardBg, borderColor: border }]}>
          {noticeText && !error && (
            <View
              style={[st.errorBox, { backgroundColor: success + '14', borderColor: success + '40' }]}
              accessibilityLiveRegion="polite"
            >
              <MaterialIcons name="check-circle" size={16} color={success} />
              <Text style={[st.errorText, { color: success }]}>{noticeText}</Text>
            </View>
          )}

          {/* Email */}
          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: muted }]}>EMAIL</Text>
            <TextInput
              style={[st.input, { color: text, borderColor: border, backgroundColor: bg }]}
              placeholder="you@example.com"
              placeholderTextColor={muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {/* Password */}
          <View style={st.fieldGroup}>
            <Text style={[st.label, { color: muted }]}>PASSWORD</Text>
            <TextInput
              style={[st.input, { color: text, borderColor: border, backgroundColor: bg }]}
              placeholder="••••••••"
              placeholderTextColor={muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {/* Inline error */}
          {error && (
            <View style={st.errorContainer}>
              <View style={[st.errorBox, { backgroundColor: danger + '12', borderColor: danger + '33' }]}>
                <MaterialIcons name="error-outline" size={14} color={danger} />
                <Text style={[st.errorText, { color: danger }]}>{error}</Text>
              </View>
              {needsVerification && (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/(auth)/verify-email',
                      params: { email: email.trim().toLowerCase(), resend: '1' },
                    })
                  }
                  style={[st.errorActionBtn, { backgroundColor: primary }]}
                >
                  <Text style={st.errorActionText}>Enter verification code</Text>
                </Pressable>
              )}
              {isAccountMissing && (
                <Pressable
                  onPress={() => router.push({ pathname: '/(auth)/sign-up', params: { email } })}
                  style={[st.errorActionBtn, { backgroundColor: primary }]}
                >
                  <Text style={st.errorActionText}>Create Account</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Submit */}
          <Pressable
            style={[st.btn, { backgroundColor: primary }, loading && st.btnDisabled]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={st.btnText}>Sign In</Text>
            )}
          </Pressable>
        </View>

        {/* Footer links */}
        <View style={st.footerLinks}>
          <Pressable onPress={() => router.push('/(auth)/forgot-password')}>
            <Text style={[st.link, { color: primary }]}>Forgot password?</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/(auth)/sign-up')}>
            <Text style={[st.link, { color: muted }]}>
              Don{"'"}t have an account?{' '}
              <Text style={[st.linkBold, { color: primary }]}>Sign Up</Text>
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
  errorContainer: {
    gap: 12,
  },
  errorActionBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: -4,
  },
  errorActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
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
