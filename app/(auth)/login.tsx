// screens/login.tsx

import { AppText } from '@/components/AppText';
import LoginTFA from '@/components/LoginTFA';
import { useAuth } from '@/contexts/AuthContext';
import { Feather } from '@expo/vector-icons';
import { yupResolver } from '@hookform/resolvers/yup';
import axios from 'axios';
import Checkbox from 'expo-checkbox';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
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

/* ─────────────── Validation ─────────────── */
const schema = yup.object({
  identifier: yup
    .string()
    .required('Username or email is required')
    .test('valid-id', 'Invalid username or email', (v = '') => {
      const usernameRegex = /^[a-zA-Z0-9_]{3,25}$/;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return usernameRegex.test(v) || emailRegex.test(v);
    }),
  password: yup.string().required('Password is required').min(8, 'Min 8 characters'),
});

type FormData = yup.InferType<typeof schema>;

/* ─────────────── API ─────────────── */
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;
const LOGIN_ENDPOINT = `${API_BASE}/api/auth/login`;

const loginRequest = (username: string, password: string, keepSignedIn: boolean) =>
  axios.post(LOGIN_ENDPOINT, { username, password, keepSignedIn });

/* ─────────────── Decorative Side View for Web (Corrected) ─────────────── */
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

/* ─────────────── Component ─────────────── */
export default function LoginScreen() {
  const { signIn, isLoading: authLoading } = useAuth();
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showTFA, setShowTFA] = useState(false);
  const [method, setMethod] = useState<'email' | 'authenticator' | null>(null);
  const [authDetails, setAuthDetails] = useState<{ email: string; password: string } | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: yupResolver(schema) });

  const { width } = useWindowDimensions();
  const isWebTwoView = Platform.OS === 'web' && width > 768;

  const onSubmit = async ({ identifier, password }: FormData) => {
    try {
      const response = await loginRequest(identifier, password, keepSignedIn);
      const { token, user, twoFactorEnabled, twoFactorMethod } = response.data;

      if (twoFactorEnabled) {
        setShowTFA(true);
        setMethod(twoFactorMethod);
        setAuthDetails({ email: identifier, password });
      } else {
        await signIn({ token, user, remember: keepSignedIn });
        Toast.show({ type: 'success', text1: 'Welcome back!' });
        router.replace('/(main)');
      }
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Login failed',
        text2: e?.response?.data?.message || e.message || 'Unknown error',
      });
    }
  };

  if (authLoading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // This is the main content of the login form, extracted for clarity
  const LoginForm = (
    <>
      <View style={styles.card}>
        <AppText style={styles.title}>Welcome back</AppText>

        <Controller
          control={control}
          name="identifier"
          defaultValue=""
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              placeholder="Username or Email"
              placeholderTextColor="#6B8E6B"
              autoCapitalize="none"
              style={[styles.input, errors.identifier && styles.inputError]}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.identifier && <AppText style={styles.error}>{errors.identifier.message}</AppText>}

        <Controller
          control={control}
          name="password"
          defaultValue=""
          render={({ field: { onChange, onBlur, value } }) => (
            <View style={styles.passwordContainer}>
              <TextInput
                placeholder="Password"
                placeholderTextColor="#6B8E6B"
                secureTextEntry={!showPassword}
                style={[styles.input, styles.passwordInput, errors.password && styles.inputError]}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
              />
              <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)} style={styles.eyeIcon}>
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={20} color="#555" />
              </TouchableOpacity>
            </View>
          )}
        />
        {errors.password && <AppText style={styles.error}>{errors.password.message}</AppText>}

        <View style={styles.row}>
          <View style={styles.checkboxContainer}>
            <Checkbox value={keepSignedIn} onValueChange={setKeepSignedIn} color={keepSignedIn ? PRIMARY : undefined} />
            <AppText style={styles.keepText}>Keep me signed in</AppText>
          </View>
          <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')}>
            <AppText style={styles.forgotText}>Forgot password?</AppText>
          </TouchableOpacity>
        </View>



        <TouchableOpacity
          style={[styles.primaryBtn, isSubmitting && styles.btnDisabled]}
          onPress={handleSubmit(onSubmit)}
          disabled={isSubmitting}
        >
          <AppText style={styles.btnText}>{isSubmitting ? 'Logging in…' : 'Log In'}</AppText>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
          <AppText style={styles.link}>Create new account</AppText>
        </TouchableOpacity>

      </View>

      {!isWebTwoView && (
        <View style={styles.footerMobile}>
          <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
            <AppText style={styles.accountLink}>Create new account</AppText>
          </TouchableOpacity>
          <AppText style={styles.brand}>AgricLink</AppText>
        </View>
      )}
    </>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={isWebTwoView ? styles.webContainer : styles.mobileContainer}>
        {isWebTwoView && <DecorativeSideView />}

        <KeyboardAvoidingView
          style={styles.formContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {isWebTwoView ? (
            <View style={styles.centeredForm}>{LoginForm}</View>
          ) : (
            <View style={styles.centeredForm}>{LoginForm}</View>
          )}
        </KeyboardAvoidingView>
      </View>

      {showTFA && (
        <LoginTFA
          visible={showTFA}
          onClose={() => setShowTFA(false)}
          method={method}
          email={authDetails?.email ?? ''}
          password={authDetails?.password ?? ''}
        />
      )}
    </SafeAreaView>
  );
}

/* ─────────────── Styles ─────────────── */
const PRIMARY = '#00A000';
const INPUT_BG = '#E6F3E6';
const BACKDROP = '#EAF8E5';
const CARD_RAD = 16;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BACKDROP },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BACKDROP },
  flex1: { flex: 1 },

  // --- Main Layout Containers ---
  webContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  mobileContainer: {
    flex: 1,
  },
  formContainer: {
    flex: 1, // Takes up half the screen on web, full screen on mobile
  },
  centeredForm: {
    flex: 1,
    justifyContent: 'center', // Vertically centers the content
    alignItems: 'center', // Horizontally centers the content
    padding: 16,
  },

  // --- Decorative Side View (Web) ---
  decorativeView: {
    flex: 1,
    backgroundColor: '#000', // Fallback color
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
    backgroundColor: 'rgba(0, 0, 0, 0.4)', // Dark overlay for readability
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
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  keepText: {
    fontSize: 14,
    color: '#222',
    marginLeft: 8,
  },
  forgotText: {
    color: PRIMARY,
    fontSize: 14,
    textDecorationLine: 'underline',
  },

  // --- Form Card and Elements ---
  card: {
    backgroundColor: '#FFF',
    borderRadius: CARD_RAD,
    padding: 24, // Increased padding slightly for better spacing
    width: '100%',
    maxWidth: 400, // Constrains width on larger screens
    shadowColor: '#000', // Subtle shadow for depth
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 20, textAlign: 'center' },
  input: {
    color: '#000',
    height: 48,
    backgroundColor: INPUT_BG,
    borderRadius: 6,
    paddingHorizontal: 14,
    fontSize: 16,
    marginBottom: 8,
  },
  inputError: { borderColor: 'red', borderWidth: 1 },
  error: { color: 'red', marginBottom: 6, marginTop: -4 },
  passwordContainer: { position: 'relative' },
  passwordInput: { paddingRight: 40 },
  eyeIcon: { position: 'absolute', right: 12, top: 14 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', // This will space the items to opposite ends
    alignItems: 'center', marginVertical: 12
  },
  keepText: { fontSize: 14, color: '#222', marginLeft: 8 },
  primaryBtn: {
    height: 48,
    backgroundColor: PRIMARY,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 18,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  link: { color: PRIMARY, textAlign: 'center', textDecorationLine: 'underline' },

  // --- Mobile Footer ---
  footerMobile: {
    alignItems: 'center',
    paddingVertical: 20,
    marginTop: 'auto', // Pushes the footer to the bottom
  },
  accountLink: {
    color: PRIMARY,
    textAlign: 'center',
    fontWeight: '600',
    textDecorationLine: 'underline',
    marginBottom: 12,
  },
  brand: { fontSize: 16, fontWeight: '500', color: '#4C794C' },
});