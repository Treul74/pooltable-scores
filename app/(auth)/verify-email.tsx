import { useAuth } from '@/contexts/AuthContext';
import { useThemeColor } from '@/hooks/useThemeColor';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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

/** Must match "Email OTP Length" in Supabase (Authentication → Sign In / Providers → Email). */
const CODE_LENGTH = 6;
/** Supabase allows one confirmation email every 60 seconds. */
const RESEND_COOLDOWN_S = 60;

export default function VerifyEmailScreen() {
  const insets = useSafeAreaInsets();
  const { verifySignUpCode, resendSignUpCode } = useAuth();
  const { email: emailParam, resend } = useLocalSearchParams<{
    email?: string;
    /** '1' when coming from sign-in with an unconfirmed email: send a fresh code first. */
    resend?: string;
  }>();
  const email = (emailParam ?? '').trim().toLowerCase();

  const bg = useThemeColor({}, 'background');
  const cardBg = useThemeColor({}, 'cardBackground');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const success = useThemeColor({}, 'success');

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(resend === '1' ? 0 : RESEND_COOLDOWN_S);
  const [sending, setSending] = useState(false);

  // Count down until "Resend code" is allowed again.
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = useCallback(async () => {
    if (!email || sending) return;
    setSending(true);
    setError(null);
    const result = await resendSignUpCode(email);
    setSending(false);
    if (result.ok) {
      setInfo('A new code is on its way. Check your inbox and spam folder.');
      setCode('');
      setCooldown(RESEND_COOLDOWN_S);
      inputRef.current?.focus();
    } else {
      setInfo(null);
      setError(result.error);
    }
  }, [email, sending, resendSignUpCode]);

  // Arriving from sign-in: the first code may be old or lost, so send a new one.
  const sentOnOpen = useRef(false);
  useEffect(() => {
    if (resend === '1' && !sentOnOpen.current) {
      sentOnOpen.current = true;
      void sendCode();
    }
  }, [resend, sendCode]);

  const verify = useCallback(
    async (value: string) => {
      if (value.length !== CODE_LENGTH || verifying || !email) return;
      setVerifying(true);
      setError(null);
      const result = await verifySignUpCode(email, value);
      setVerifying(false);
      if (result.ok) {
        router.replace({ pathname: '/(auth)/sign-in', params: { email, notice: 'email-verified' } });
      } else {
        setInfo(null);
        setError(result.error);
        setCode('');
        inputRef.current?.focus();
      }
    },
    [email, verifying, verifySignUpCode],
  );

  const onChangeCode = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (error) setError(null);
    // Submit automatically once the last digit is typed or pasted.
    if (digits.length === CODE_LENGTH) void verify(digits);
  };

  if (!email) {
    // Opened without an email (e.g. a stale link): nothing to verify.
    return (
      <View style={[st.flex, st.center, { backgroundColor: bg }]}>
        <Pressable style={[st.btn, { backgroundColor: primary, paddingHorizontal: 24 }]} onPress={() => router.replace('/(auth)/sign-in')}>
          <Text style={st.btnText}>Go to Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[st.flex, { backgroundColor: bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[st.scroll, { paddingTop: Math.max(insets.top, 60), paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={st.centered}>
          <Image source={require('../../assets/images/icon.png')} style={st.logo} contentFit="contain" />
        </View>

        <View style={st.titleBlock}>
          <Text style={[st.title, { color: text }]}>Verify your email</Text>
          <Text style={[st.subtitle, { color: muted }]}>
            Enter the {CODE_LENGTH}-digit code we sent to
          </Text>
          <Text style={[st.email, { color: text }]} numberOfLines={1}>{email}</Text>
        </View>

        <View style={[st.card, { backgroundColor: cardBg, borderColor: border }]}>
          {/* One hidden input drives the digit boxes, so typing, deleting and pasting all just work. */}
          <Pressable onPress={() => inputRef.current?.focus()} accessible={false}>
            <View style={st.boxes}>
              {Array.from({ length: CODE_LENGTH }, (_, i) => {
                const filled = i < code.length;
                const active = i === code.length && !verifying;
                return (
                  <View
                    key={i}
                    style={[
                      st.box,
                      {
                        backgroundColor: bg,
                        borderColor: error ? danger : active ? primary : filled ? text + '55' : border,
                      },
                    ]}
                  >
                    <Text style={[st.boxText, { color: text }]}>{code[i] ?? ''}</Text>
                  </View>
                );
              })}
            </View>
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={onChangeCode}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
              maxLength={CODE_LENGTH}
              autoFocus
              editable={!verifying}
              caretHidden
              style={st.hiddenInput}
              accessibilityLabel={`${CODE_LENGTH}-digit verification code`}
            />
          </Pressable>

          {error && (
            <View style={[st.msgBox, { backgroundColor: danger + '12', borderColor: danger + '33' }]}>
              <MaterialIcons name="error-outline" size={16} color={danger} />
              <Text style={[st.msgText, { color: danger }]}>{error}</Text>
            </View>
          )}
          {info && !error && (
            <View style={[st.msgBox, { backgroundColor: success + '14', borderColor: success + '40' }]}>
              <MaterialIcons name="mark-email-read" size={16} color={success} />
              <Text style={[st.msgText, { color: success }]}>{info}</Text>
            </View>
          )}

          <Pressable
            style={[st.btn, { backgroundColor: primary }, (code.length !== CODE_LENGTH || verifying) && st.btnDisabled]}
            onPress={() => verify(code)}
            disabled={code.length !== CODE_LENGTH || verifying}
          >
            {verifying ? <ActivityIndicator color="#fff" size="small" /> : <Text style={st.btnText}>Verify</Text>}
          </Pressable>

          <Pressable onPress={sendCode} disabled={cooldown > 0 || sending} style={st.resend} hitSlop={8}>
            <Text style={[st.resendText, { color: cooldown > 0 || sending ? muted : primary }]}>
              {sending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Text>
          </Pressable>
        </View>

        <View style={st.footerLinks}>
          <Text style={[st.hint, { color: muted }]}>
            Can{"'"}t find it? Check your spam folder. The code expires after 1 hour.
          </Text>
          <Pressable onPress={() => router.replace('/(auth)/sign-up')}>
            <Text style={[st.link, { color: muted }]}>
              Wrong email? <Text style={{ color: primary, fontWeight: '800' }}>Sign up again</Text>
            </Text>
          </Pressable>
          <Pressable onPress={() => router.replace({ pathname: '/(auth)/sign-in', params: { email } })}>
            <Text style={[st.link, { color: primary }]}>Back to Sign In</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  center: { justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingHorizontal: 28, flexGrow: 1, justifyContent: 'center' },
  centered: { alignItems: 'center', marginBottom: 20 },
  logo: { width: 96, height: 96 },
  titleBlock: { alignItems: 'center', marginBottom: 28, gap: 4 },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -0.8 },
  subtitle: { fontSize: 15, fontWeight: '500', opacity: 0.85, textAlign: 'center' },
  email: { fontSize: 15, fontWeight: '800', maxWidth: '100%' },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    gap: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: {
    flex: 1,
    maxWidth: 52,
    aspectRatio: 0.82,
    borderWidth: 1.5,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boxText: { fontSize: 24, fontWeight: '800' },
  // Covers the boxes so a tap focuses it, but stays invisible.
  hiddenInput: { ...StyleSheet.absoluteFill, opacity: 0.011, color: 'transparent' },
  msgBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  msgText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  btn: { borderRadius: 14, paddingVertical: 16, alignItems: 'center', minHeight: 56, justifyContent: 'center' },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: 0.5 },
  resend: { alignItems: 'center', paddingVertical: 4 },
  resendText: { fontSize: 15, fontWeight: '700' },
  footerLinks: { marginTop: 28, alignItems: 'center', gap: 16 },
  hint: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  link: { fontSize: 15, fontWeight: '600' },
});
