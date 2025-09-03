// app/(auth)/register.tsx

import { AppText } from '@/components/AppText';
import { Feather } from '@expo/vector-icons';
import { yupResolver } from '@hookform/resolvers/yup';
import axios, { AxiosResponse } from 'axios';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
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
const schema = yup.object().shape({
  firstName: yup.string().required('First name is required').min(2, 'Too short'),
  lastName: yup.string().required('Last name is required').min(2, 'Too short'),
  email: yup.string().required('Email is required').email('Invalid email'),
  mobileNo: yup.string().required('Mobile number is required').matches(/^[0-9]{7,15}$/, 'Invalid phone'),
  address: yup.string().required('Address is required').min(5, 'Too short'),
  idNo: yup.string().required('ID number is required').matches(/^[0-9]+$/, 'ID number must be numeric'),
  username: yup.string().required('Username is required').matches(/^[a-zA-Z0-9_]{3,25}$/, '3‑25 letters, digits or _'),
  password: yup.string()
    .required('Password is required')
    .min(8, 'Min 8 characters')
    .matches(/[a-z]/, 'Need a lowercase letter')
    .matches(/[A-Z]/, 'Need an uppercase letter')
    .matches(/\d/, 'Need a number')
    .matches(/[^a-zA-Z0-9]/, 'Include a special character'),
});

type FormData = yup.InferType<typeof schema>;

/* ─────────────────── API ─────────────────── */
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;
export async function registerUser<T = unknown>(
  payload: Record<string, unknown>,
): Promise<AxiosResponse<T>> {
  return axios.post(`${API_BASE}/api/auth/register`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
}

/* ─────────────── Decorative Side View for Web ─────────────── */
const DecorativeSideView = () => (
  <View style={styles.decorativeView}>
    <Image source={bgimg} style={styles.backgroundImage} resizeMode="cover" />
    <View style={styles.overlay} />
    <View style={styles.textContainer}>
      <AppText style={styles.decorativeTitle}>Connect with AgricLink</AppText>
      <AppText style={styles.decorativeText}>Your gateway to modern agriculture.</AppText>
    </View>
  </View>
);

/* ─────────────────── Register Screen ─────────────────── */
export default function RegisterScreen() {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: yupResolver(schema) });
  const [showPassword, setShowPassword] = useState(false);
  const { width } = useWindowDimensions();
  const isWebTwoView = Platform.OS === 'web' && width > 768;

  const onSubmit = async (data: FormData) => {
    try {
      const resp = await registerUser(data);
      const message = (resp.data as any)?.message || 'Registration successful';

      Toast.show({
        type: 'success',
        text1: 'Registration successful',
        text2: message,
      });

      router.push({
        pathname: '/(auth)/verify-otp',
        params: {
          api: `${API_BASE}/api/auth/verify-otp`,
          purpose: 'email',
          email: data.email,
          next: '/login',
        },
      });
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Registration failed',
        text2: e?.response?.data?.message || e.message || 'Unknown error',
      });
    }
  };

  const RegistrationForm = (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Feather name="arrow-left" size={24} onPress={() => router.back()} />
        <AppText style={styles.headerTitle}>Create Account</AppText>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {inputSpec.map(({ name, label, secure }) => (
          <View key={name} style={styles.inputGroup}>
            <AppText style={styles.label}>{label}</AppText>
            <Controller
              control={control}
              name={name as keyof FormData}
              defaultValue=""
              render={({ field: { onBlur, onChange, value } }) => (
                <View style={styles.passwordContainer}>
                  <TextInput
                    placeholder={`Enter your ${label.toLowerCase()}`}
                    placeholderTextColor="#6B8E6B"
                    secureTextEntry={secure && !showPassword}
                    style={[
                      styles.input,
                      secure && styles.passwordInput,
                      errors[name as keyof FormData] && styles.inputError,
                    ]}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                  />
                  {secure && (
                    <TouchableOpacity
                      onPress={() => setShowPassword((v) => !v)}
                      style={styles.eyeIcon}
                    >
                      <Feather name={showPassword ? 'eye-off' : 'eye'} size={20} color="#555" />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            />
            {errors[name as keyof FormData] && (
              <AppText style={styles.error}>
                {errors[name as keyof FormData]?.message as string}
              </AppText>
            )}
          </View>
        ))}

        <TouchableOpacity
          style={[styles.primaryBtn, isSubmitting && styles.btnDisabled]}
          disabled={isSubmitting}
          onPress={handleSubmit(onSubmit)}
        >
          <AppText style={styles.btnText}>
            {isSubmitting ? 'Creating account…' : 'Register'}
          </AppText>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
          <AppText style={styles.link}>
            Already have an account? <AppText style={{ fontWeight: '600' }}>Sign in</AppText>
          </AppText>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={isWebTwoView ? styles.webContainer : styles.mobileContainer}>
        {isWebTwoView && <DecorativeSideView />}

        <KeyboardAvoidingView
          style={styles.formContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.centeredForm}>
            {RegistrationForm}

            {!isWebTwoView && (
              <View style={styles.footerMobile}>
                <AppText style={styles.brand}>AgricLink</AppText>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

/* Inputs used for form generation */
const inputSpec = [
  { name: 'firstName', label: 'First Name' },
  { name: 'lastName', label: 'Last Name' },
  { name: 'email', label: 'Email' },
  { name: 'mobileNo', label: 'Mobile Number' },
  { name: 'address', label: 'Address' },
  { name: 'idNo', label: 'ID Number' },
  { name: 'username', label: 'Username' },
  { name: 'password', label: 'Password', secure: true },
] as const;

/* ─────────────────── Styles ─────────────────── */
const PRIMARY = '#00A000';
const INPUT_BG = '#E6F3E6';
const BACKDROP = '#EAF8E5';
const CARD_RAD = 16;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BACKDROP },

  // --- Main Layout Containers ---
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

  // --- Decorative Side View (Web) ---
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

  // --- Form Card and Elements ---
  card: {
    backgroundColor: '#FFF',
    borderRadius: CARD_RAD,
    padding: 20,
    width: '100%',
    maxWidth: 420,
    maxHeight: '95%', // Ensure card doesn't overflow on smaller screens
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitle: { fontSize: 22, fontWeight: '600' },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 14, marginBottom: 4, color: '#222' },
  input: {
    color: '#000',
    height: 48,
    backgroundColor: INPUT_BG,
    borderRadius: 6,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  inputError: { borderWidth: 1, borderColor: 'red' },
  error: { color: 'red', marginTop: 4, fontSize: 12 },
  passwordContainer: { position: 'relative' },
  passwordInput: { paddingRight: 40 },
  eyeIcon: { position: 'absolute', right: 12, top: 14 },
  primaryBtn: {
    height: 48,
    backgroundColor: PRIMARY,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  link: { color: PRIMARY, textAlign: 'center' },

  // --- Mobile Footer ---
  footerMobile: {
    position: 'absolute',
    bottom: 20,
    alignItems: 'center',
  },
  brand: { fontSize: 16, fontWeight: '500', color: '#4C794C' },
});