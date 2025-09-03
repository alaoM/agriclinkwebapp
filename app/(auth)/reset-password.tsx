// app/(auth)/reset-password.tsx
import { AppText } from '@/components/AppText';
import { Feather } from '@expo/vector-icons';
import { yupResolver } from '@hookform/resolvers/yup';
import axios from 'axios';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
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
  otp: yup
    .string()
    .required('OTP is required')
    .matches(/^[0-9]{6}$/, 'OTP must be 6 digits'),
  newPassword: yup
    .string()
    .required('New password is required')
    .min(8, 'Min 8 characters')
    .matches(/[a-z]/, 'Need a lowercase letter')
    .matches(/[A-Z]/, 'Need an uppercase letter')
    .matches(/\d/, 'Need a number')
    .matches(/[^a-zA-Z0-9]/, 'Include a special character'),
  confirmPassword: yup
    .string()
    .required('Confirm your new password')
    .oneOf([yup.ref('newPassword')], 'Passwords do not match'),
});

type FormData = yup.InferType<typeof schema>;

/* ─────────────────── API ─────────────────── */
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;
const ENDPOINT = `${API_BASE}/api/auth/reset-password`;

async function resetPassword(identifier: string, otp: string, newPassword: string) {
  const payload = {
    email: identifier,
    otp,
    newPassword,
  } as const;

  return axios.post(ENDPOINT, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
}

/* ─────────────────── Decorative Side View ─────────────────── */
const DecorativeSideView = () => (
  <View style={styles.decorativeView}>
    <Image source={bgimg} style={styles.backgroundImage} resizeMode="cover" />
    <View style={styles.overlay} />
    <View style={styles.textContainer}>
      <AppText style={styles.decorativeTitle}>Set New Password</AppText>
      <AppText style={styles.decorativeText}>Secure your account with a new password</AppText>
    </View>
  </View>
);

/* ─────────────────── Screen ─────────────────── */
export default function ResetPasswordScreen() {
  const { email, username } = useLocalSearchParams<{ email?: string; username?: string }>();
  const identifier = email ?? username;
  const { width } = useWindowDimensions();
  const isWebTwoView = Platform.OS === 'web' && width > 768;

  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: yupResolver(schema) });

  const onSubmit = async ({ otp, newPassword }: FormData) => {
    if (!identifier) {
      Toast.show({ type: 'error', text1: 'Missing account identifier' });
      return;
    }
    try {
      await resetPassword(identifier, otp, newPassword);
      Toast.show({ type: 'success', text1: 'Password reset!' });
      router.replace('/(auth)/login');
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Reset failed',
        text2: e?.response?.data?.message || e.message || 'Unknown error',
      });
    }
  };

  const ResetPasswordForm = (
    <View style={styles.card}>
      <TouchableOpacity 
        accessibilityLabel="Back" 
        onPress={() => router.back()} 
        style={styles.backBtn}
      >
        <Feather name="arrow-left" size={24} color="#000" />
      </TouchableOpacity>

      <AppText style={styles.title}>Reset Password</AppText>
      <AppText style={styles.subtitle}>
        Enter the 6-digit OTP sent to your email and your new password
      </AppText>

      {/* OTP Input */}
      <Controller
        control={control}
        name="otp"
        defaultValue=""
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            placeholder="OTP (6 digits)"
            placeholderTextColor="#6B8E6B"
            keyboardType="number-pad"
            maxLength={6}
            style={[styles.input, errors.otp && styles.inputError]}
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
          />
        )}
      />
      {errors.otp && <AppText style={styles.error}>{errors.otp.message}</AppText>}

      {/* New Password Input */}
      <View style={styles.passwordContainer}>
        <Controller
          control={control}
          name="newPassword"
          defaultValue=""
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              placeholder="New Password"
              placeholderTextColor="#6B8E6B"
              secureTextEntry={!showNew}
              style={[styles.passwordInput, errors.newPassword && styles.inputError]}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        <TouchableOpacity 
          onPress={() => setShowNew(!showNew)} 
          style={styles.eyeIcon}
        >
          <Feather name={showNew ? 'eye-off' : 'eye'} size={20} color="#555" />
        </TouchableOpacity>
      </View>
      {errors.newPassword && <AppText style={styles.error}>{errors.newPassword.message}</AppText>}

      {/* Confirm Password Input */}
      <View style={styles.passwordContainer}>
        <Controller
          control={control}
          name="confirmPassword"
          defaultValue=""
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              placeholder="Confirm New Password"
              placeholderTextColor="#6B8E6B"
              secureTextEntry={!showConfirm}
              style={[styles.passwordInput, errors.confirmPassword && styles.inputError]}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        <TouchableOpacity 
          onPress={() => setShowConfirm(!showConfirm)} 
          style={styles.eyeIcon}
        >
          <Feather name={showConfirm ? 'eye-off' : 'eye'} size={20} color="#555" />
        </TouchableOpacity>
      </View>
      {errors.confirmPassword && <AppText style={styles.error}>{errors.confirmPassword.message}</AppText>}

      <TouchableOpacity
        style={[styles.primaryBtn, isSubmitting && styles.btnDisabled]}
        disabled={isSubmitting}
        onPress={handleSubmit(onSubmit)}
      >
        <AppText style={styles.btnText}>
          {isSubmitting ? 'Resetting...' : 'Reset Password'}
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
            {ResetPasswordForm}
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
    marginBottom: 12,
  },
  passwordContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  passwordInput: {
    height: 48,
    color: '#000',
    backgroundColor: INPUT_BG,
    borderRadius: 6,
    paddingHorizontal: 14,
    fontSize: 16,
    width: '100%',
    paddingRight: 40,
  },
  eyeIcon: {
    position: 'absolute',
    right: 12,
    top: 14,
  },
  inputError: { borderWidth: 1, borderColor: 'red' },
  error: { color: 'red', marginTop: -8, marginBottom: 8 },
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