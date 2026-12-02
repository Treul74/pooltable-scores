import { useThemeColor } from '@/hooks/useThemeColor';
import { useAuth } from '@/contexts/AuthContext';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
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

type StrengthLevel = 'Weak' | 'Fair' | 'Good' | 'Strong';

export default function SignUpScreen() {
  const insets = useSafeAreaInsets();
  const { createAccount } = useAuth();

  const bg = useThemeColor({}, 'background');
  const cardBg = useThemeColor({}, 'cardBackground');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const successColor = '#10B981'; // Green

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Password strength calculation
  const strengthInfo = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    let level: StrengthLevel = 'Weak';
    let color = danger;
    let progress = 0.25;

    if (score >= 4) {
      level = 'Strong';
      color = successColor;
      progress = 1;
    } else if (score === 3) {
      level = 'Good';
      color = '#3B82F6'; // Blue
      progress = 0.75;
    } else if (score === 2) {
      level = 'Fair';
      color = '#F59E0B'; // Orange
      progress = 0.5;
    }

    return { level, color, progress, score };
  }, [password, danger]);

  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const showMatchError = confirmPassword.length > 0 && !passwordsMatch;

  const isFormValid =
    displayName.trim().length > 0 &&
    email.trim().length > 0 &&
    password.length >= 8 &&
    strengthInfo.level !== 'Weak' &&
    passwordsMatch;

  const handleSignUp = async () => {
    setError(null);

    if (!isFormValid) {
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
      } else if (strengthInfo.level === 'Weak') {
        setError('Please enter a stronger password.');
      } else if (!passwordsMatch) {
        setError('Passwords do not match.');
      } else {
        setError('Please fill in all fields correctly.');
      }
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    setLoading(true);
    const result = await createAccount({
      email: normalizedEmail,
      password,
      displayName: displayName.trim(),
    });
    setLoading(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    // Never signed in here. Email confirmation on: enter the 6-digit code first.
    // Otherwise go straight to the login screen with the email filled in.
    if (result.needsEmailConfirmation) {
      router.replace({ pathname: '/(auth)/verify-email', params: { email: normalizedEmail } });
    } else {
      router.replace({ pathname: '/(auth)/sign-in', params: { email: normalizedEmail, notice: 'account-created' } });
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
          <Text style={[st.title, { color: text }]}>
Sign Up
          </Text>
          <Text style={[st.subtitle, { color: muted }]}>
Join Pool Tablescore today
          </Text>
        </View>

        <>
            <View style={[st.card, { backgroundColor: cardBg, borderColor: border }]}>
              {/* Display Name */}
              <View style={st.fieldGroup}>
                <Text style={[st.label, { color: muted }]}>DISPLAY NAME</Text>
                <TextInput
                  style={[st.input, { color: text, borderColor: border, backgroundColor: bg }]}
                  placeholder="Your name"
                  placeholderTextColor={muted}
                  autoCapitalize="words"
                  autoCorrect={false}
                  value={displayName}
                  onChangeText={setDisplayName}
                />
              </View>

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
                <View style={st.inputWrapper}>
                  <TextInput
                    style={[st.input, st.inputWithIcon, { color: text, borderColor: border, backgroundColor: bg }]}
                    placeholder="••••••••"
                    placeholderTextColor={muted}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <Pressable
                    onPress={() => setShowPassword(!showPassword)}
                    style={st.inputIcon}
                    hitSlop={12}
                  >
                    <MaterialIcons
                      name={showPassword ? "visibility" : "visibility-off"}
                      size={20}
                      color={muted}
                    />
                  </Pressable>
                </View>

                {password.length > 0 && (
                  <View style={st.strengthContainer}>
                    <View style={st.strengthBarBg}>
                      <View
                        style={[
                          st.strengthBar,
                          {
                            backgroundColor: strengthInfo.color,
                            width: `${strengthInfo.progress * 100}%`
                          }
                        ]}
                      />
                    </View>
                    <Text style={[st.strengthLabel, { color: strengthInfo.color }]}>
                      Strength: {strengthInfo.level}
                    </Text>
                  </View>
                )}
              </View>

              {/* Confirm Password */}
              <View style={st.fieldGroup}>
                <Text style={[st.label, { color: muted }]}>CONFIRM PASSWORD</Text>
                <View style={st.inputWrapper}>
                  <TextInput
                    style={[
                      st.input,
                      st.inputWithIcon,
                      {
                        color: text,
                        borderColor: showMatchError ? danger : (passwordsMatch ? successColor : border),
                        backgroundColor: bg
                      }
                    ]}
                    placeholder="••••••••"
                    placeholderTextColor={muted}
                    secureTextEntry={!showPassword}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                  {passwordsMatch && (
                    <View style={st.inputIcon}>
                      <MaterialIcons name="check-circle" size={20} color={successColor} />
                    </View>
                  )}
                </View>
                {showMatchError && (
                  <Text style={[st.inlineError, { color: danger }]}>Passwords do not match</Text>
                )}
              </View>

              {/* Inline error for submission */}
              {error && (
                <View style={[st.errorBox, { backgroundColor: danger + '12', borderColor: danger + '33' }]}>
                  <MaterialIcons name="error-outline" size={14} color={danger} />
                  <Text style={[st.errorText, { color: danger }]}>{error}</Text>
                </View>
              )}

              {/* Legal consent (Google Play: link Terms & Privacy Policy at sign-up) */}
              <Text style={[st.legalText, { color: muted }]}>
                By creating an account you agree to our{' '}
                <Text style={[st.legalLink, { color: primary }]} onPress={() => router.push('/terms')}>
                  Terms & Conditions
                </Text>{' '}
                and{' '}
                <Text style={[st.legalLink, { color: primary }]} onPress={() => router.push('/privacy')}>
                  Privacy Policy
                </Text>
                .
              </Text>

              {/* Submit */}
              <Pressable
                style={[
                  st.btn,
                  { backgroundColor: primary },
                  (!isFormValid || loading) && st.btnDisabled
                ]}
                onPress={handleSignUp}
                disabled={!isFormValid || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={st.btnText}>Create Account</Text>
                )}
              </Pressable>
            </View>

            {/* Footer link */}
            <View style={st.footerLinks}>
              <Pressable onPress={() => router.push('/(auth)/sign-in')}>
                <Text style={[st.link, { color: muted }]}>
                  Already have an account?{' '}
                  <Text style={[st.linkBold, { color: primary }]}>Sign In</Text>
                </Text>
              </Pressable>
            </View>
        </>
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
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    minHeight: 52, // Better touch target
  },
  inputWithIcon: {
    paddingRight: 48,
  },
  inputIcon: {
    position: 'absolute',
    right: 14,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  strengthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  strengthBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    overflow: 'hidden',
  },
  strengthBar: {
    height: '100%',
    borderRadius: 2,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '700',
    minWidth: 80,
    textAlign: 'right',
  },
  inlineError: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
    marginTop: -2,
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
    minHeight: 56,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  legalText: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginBottom: 10 },
  legalLink: { fontWeight: '700', textDecorationLine: 'underline' },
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
