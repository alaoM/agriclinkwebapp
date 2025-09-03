// app/(auth)/forgot-password.tsx
import { AppText } from '@/components/AppText';
import { Feather } from '@expo/vector-icons';
import { yupResolver } from '@hookform/resolvers/yup';
import axios from 'axios';
import { router } from 'expo-router';
import React from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Toast from 'react-native-toast-message';
import * as yup from 'yup';
import bgimg from '../../assets/images/new-bg.jpg';

/* ─────────────────── Validation ─────────────────── */
const schema = yup.object({
  email: yup
    .string()
    .required('Email is required')
    .email('Enter a valid e‑mail'),
});

type FormData = yup.InferType<typeof schema>;

/* ─────────────────── API ─────────────────── */
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;
const ENDPOINT = `${API_BASE}/api/auth/forgot-password`;

async function requestReset(email: string) {
  return axios.post(ENDPOINT, { email });
}

/* ─────────────────── Decorative Side View ─────────────────── */
const DecorativeSideView = () => (
  <View style={styles.decorativeView}>
    <Image source={bgimg} style={styles.backgroundImage} resizeMode="cover" />
    <View style={styles.overlay} />
    <View style={styles.textContainer}>
      <AppText style={styles.decorativeTitle}>Reset Your Password</AppText>
      <AppText style={styles.decorativeText}>We'll help you get back into your account.</AppText>
    </View>
  </View>
);

/* ─────────────────── Screen ─────────────────── */
export default function ForgotPasswordScreen() {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: yupResolver(schema) });

  const { width } = useWindowDimensions();
  const isWebTwoView = Platform.OS === 'web' && width > 768;

  const onSubmit = async ({ email }: FormData) => {
    try {
      await requestReset(email.toLowerCase());
      Toast.show({
        type: 'success',
        text1: 'Reset link sent',
        text2: 'Check your inbox for instructions.',
      });
      router.replace(`/(auth)/reset-password?email=${encodeURIComponent(email)}`);
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Request failed',
        text2: e?.response?.data?.message || e.message || 'Unknown error',
      });
    }
  };

  const ForgotPasswordForm = (
    <View style={styles.card}>
      <TouchableOpacity
        accessibilityLabel="Back"
        onPress={() => router.back()}
        style={styles.backBtn}
      >
        <Feather name="arrow-left" size={24} color="#000" />
      </TouchableOpacity>

      <AppText style={styles.title}>Forgot Password?</AppText>
      <AppText style={styles.subtitle}>
        Enter your registered email address and we'll send you a link to reset your password.
      </AppText>

      <Controller
        control={control}
        name="email"
        defaultValue=""
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            placeholder="Email"
            placeholderTextColor="#6B8E6B"
            autoCapitalize="none"
            keyboardType="email-address"
            style={[styles.input, errors.email && styles.inputError]}
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
          />
        )}
      />
      {errors.email && (
        <AppText style={styles.error}>{errors.email.message}</AppText>
      )}

      <TouchableOpacity
        style={[styles.primaryBtn, isSubmitting && styles.btnDisabled]}
        disabled={isSubmitting}
        onPress={handleSubmit(onSubmit)}
      >
        <AppText style={styles.btnText}>
          {isSubmitting ? 'Sending...' : 'Send Reset Link'}
        </AppText>
      </TouchableOpacity>

      <View style={styles.footer}>
        <AppText style={styles.footerText}>Remember your password?</AppText>
        <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
          <AppText style={styles.footerLink}>Sign in</AppText>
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
            {ForgotPasswordForm}
          </View>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

/* ─────────────────── Styles ─────────────────── */
const PRIMARY = '#00A000';
const INPUT_BG = '#E6F3E6';
const BACKDROP = '#EAF8E5';
const CARD_RAD = 16;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BACKDROP },
  flex1: { flex: 1 },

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
    borderRadius: CARD_RAD,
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
  input: {
    height: 48,
    color: '#000',
    backgroundColor: INPUT_BG,
    borderRadius: 6,
    paddingHorizontal: 14,
    fontSize: 16,
    marginBottom: 8,
  },
  inputError: { borderWidth: 1, borderColor: 'red' },
  error: { color: 'red', marginTop: -4, marginBottom: 8 },
  primaryBtn: {
    height: 48,
    backgroundColor: PRIMARY,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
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
    color: PRIMARY,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});