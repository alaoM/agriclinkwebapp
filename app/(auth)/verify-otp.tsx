import { AppText } from '@/components/AppText';
import toastConfig from '@/components/toast/toastConfig';
import { Feather } from '@expo/vector-icons';
import axios from 'axios';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions
} from 'react-native';
import Toast from 'react-native-toast-message';
import bgimg from '../../assets/images/new-bg.jpg';

/* ─────────────────── UI Tokens ─────────────────── */
const COLORS = {
  primary: '#00A000',
  inputBg: '#E6F3E6',
  inputFilled: '#D1E9D1',
  backdrop: '#EAF8E5',
};
const CARD_RADIUS = 16;
const OTP_LENGTH = 6;

const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

/* ─────────────────── Decorative Side View ─────────────────── */
const DecorativeSideView = () => (
  <View style={styles.decorativeView}>
    <Image source={bgimg} style={styles.backgroundImage} resizeMode="cover" />
    <View style={styles.overlay} />
    <View style={styles.textContainer}>
      <AppText style={styles.decorativeTitle}>Verify Your Account</AppText>
      <AppText style={styles.decorativeText}>Secure your account with OTP verification</AppText>
    </View>
  </View>
);

/* ─────────────────── Screen ─────────────────── */
export default function VerifyOtpModal() {
  const params = useLocalSearchParams<Record<string, string>>();
  const { purpose = 'account', api: apiUrlParam, next: nextUriParam, email } = params;
  const { width } = useWindowDimensions();
  const isWebTwoView = Platform.OS === 'web' && width > 768;

  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [submitting, setSubmitting] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);

  const isOtpComplete = digits.every((d) => d.length === 1);
  const endpoint = apiUrlParam ?? '';
  const nextUri = (nextUriParam ?? '/(main)') as string;

  useEffect(() => {
    if (!apiUrlParam) {
      Toast.show({
        type: 'error',
        text1: 'Missing API endpoint',
        text2: 'No API endpoint was provided for OTP verification.',
      });
      const t = setTimeout(() => router.back(), 500);
      return () => clearTimeout(t);
    }
  }, [apiUrlParam]);

  const handleChange = (index: number, value: string) => {
    if (!/^[0-9]?$/.test(value)) return;
    
    const newDigits = [...digits];
    if (value.length === OTP_LENGTH && /^[0-9]+$/.test(value)) {
      const pastedDigits = value.split('').slice(0, OTP_LENGTH);
      setDigits(pastedDigits);
      inputs.current[OTP_LENGTH - 1]?.focus();
      return;
    }
    
    newDigits[index] = value;
    setDigits(newDigits);

    if (value && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    } else if (!value && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const resetOtp = () => setDigits(Array(OTP_LENGTH).fill(''));

  const submitOtp = async () => {
    if (!isOtpComplete || !endpoint) return;
    setSubmitting(true);
    const code = digits.join('').trim();

    try {
      await axios.post(endpoint, { email, otp: code });
      Toast.show({ type: 'success', text1: 'OTP verified!' });
      resetOtp();
      router.replace(nextUri);
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Verification failed',
        text2: error?.response?.data?.message || error.message || 'Unknown error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email || cooldown > 0) return;
    setResending(true);
    try {
      await axios.post(`${API_BASE}/api/auth/resend-otp`, { email });
      Toast.show({
        type: 'success',
        text1: 'OTP resent!',
        text2: `A new code has been sent to ${email}`,
      });
      resetOtp();
      inputs.current[0]?.focus();
      setCooldown(60);
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Resend failed',
        text2: error?.response?.data?.message || 'Could not resend OTP',
      });
    } finally {
      setResending(false);
    }
  };

  useEffect(() => {
    if (cooldown === 0) return;
    const timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const VerifyOtpForm = (
    <View style={styles.card}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <Feather name="arrow-left" size={24} color="#000" />
      </TouchableOpacity>

      <AppText style={styles.title}>Verify OTP</AppText>
      <AppText style={styles.subtitle}>
        Enter the 6-digit code sent to {email}
      </AppText>

      <View style={styles.otpRow}>
        {Array.from({ length: OTP_LENGTH }, (_, i) => (
          <TextInput
            key={i}
            ref={(ref) => (inputs.current[i] = ref)}
            value={digits[i]}
            onChangeText={(v) => handleChange(i, v)}
            onKeyPress={({ nativeEvent: { key } }) => handleKeyPress(i, key)}
            style={[styles.otpBox, digits[i] && styles.otpFilled]}
            keyboardType="number-pad"
            maxLength={1}
            autoFocus={i === 0}
            autoCapitalize="none"
            importantForAutofill="no"
            accessibilityLabel={`Digit ${i + 1}`}
          />
        ))}
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, (!isOtpComplete || submitting) && styles.btnDisabled]}
        disabled={!isOtpComplete || submitting}
        onPress={submitOtp}
      >
        <AppText style={styles.btnText}>{submitting ? 'Verifying...' : 'Verify'}</AppText>
      </TouchableOpacity>

      <View style={styles.footer}>
        <AppText style={styles.footerText}>Didn't receive a code?</AppText>
        <TouchableOpacity
          disabled={resending || cooldown > 0}
          onPress={handleResendOtp}
        >
          <AppText style={styles.footerLink}>
            {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Resending...' : 'Resend OTP'}
          </AppText>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={isWebTwoView ? styles.webContainer : styles.mobileContainer}>
        {isWebTwoView && <DecorativeSideView />}

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.formContainer}
        >
          <View style={styles.centeredForm}>
            {VerifyOtpForm}
          </View>
        </KeyboardAvoidingView>
      </View>
      <Toast config={toastConfig} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.backdrop },
  
  // Layout containers
  webContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  mobileContainer: {
    flex: 1,
  },
  formContainer: {
    flex: 1,
  },
  centeredForm: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },

  // Decorative side view
  decorativeView: {
    flex: 1,
    backgroundColor: '#000',
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  decorativeTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 10,
  },
  decorativeText: {
    fontSize: 18,
    color: '#FFF',
    textAlign: 'center',
  },

  // Form elements
  card: {
    backgroundColor: '#FFF',
    borderRadius: CARD_RADIUS,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  backBtn: { marginBottom: 12, alignSelf: 'flex-start' },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#555',
    marginBottom: 24,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  otpBox: {
    width: 48,
    height: 60,
    borderRadius: 8,
    backgroundColor: COLORS.inputBg,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '600',
    color: '#000',
  },
  otpFilled: { 
    backgroundColor: COLORS.inputFilled 
  },
  primaryBtn: {
    height: 50,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  btnDisabled: { 
    opacity: 0.6 
  },
  btnText: { 
    color: '#FFF', 
    fontSize: 16, 
    fontWeight: '600' 
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  footerText: {
    fontSize: 14,
    color: '#555',
    marginRight: 4,
  },
  footerLink: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});