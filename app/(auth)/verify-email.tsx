import { AppText } from '@/components/AppText';
import { Feather } from '@expo/vector-icons';
import { yupResolver } from '@hookform/resolvers/yup';
import { router, useLocalSearchParams } from 'expo-router';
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
  code: yup
    .string()
    .required('Verification code is required')
    .matches(/^\d{6}$/, 'Enter the 6-digit code sent to you'),
});

type FormData = yup.InferType<typeof schema>;

/* ─────────────────── Decorative Side View ─────────────────── */
const DecorativeSideView = () => (
  <View style={styles.decorativeView}>
    {bgimg ? (
      <Image source={bgimg} style={styles.backgroundImage} resizeMode="cover" />
    ) : (
      <View style={[styles.backgroundImage, { backgroundColor: '#00A000' }]} />
    )}
    <View style={styles.overlay} />
    <View style={styles.textContainer}>
      <AppText style={styles.decorativeTitle}>Verify Your Email</AppText>
      <AppText style={styles.decorativeText}>Secure your account with email verification</AppText>
    </View>
  </View>
);

/* ─────────────────── Screen ─────────────────── */
export default function VerifyEmail() {
  const { email } = useLocalSearchParams<{ email?: string }>();

  const { width } = useWindowDimensions();
  const isWebTwoView = Platform.OS === 'web' && (width || 1024) > 768;
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: yupResolver(schema) });

  async function onSubmit({ code }: FormData) {
    try {
      await fakeVerify(email ?? '', code); // replace with API
      Toast.show({ type: 'success', text1: 'Email verified successfully!' });
      router.replace('/(main)');
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Verification failed',
        text2: e.message || 'Please try again',
      });
    }
  }

  const VerifyEmailForm = (
    <View style={styles.card}>
      <TouchableOpacity
        onPress={() => router.back()}
        style={styles.backBtn}
      >
        <Feather name="arrow-left" size={24} color="#000" />
      </TouchableOpacity>

      <AppText style={styles.title}>Verify Your Email</AppText>
      <AppText style={styles.subtitle}>
        Enter the 6-digit code we sent to {email ?? 'your email address'}
      </AppText>

      <Controller
        control={control}
        name="code"
        defaultValue=""
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            placeholder="123456"
            placeholderTextColor="#6B8E6B"
            keyboardType="number-pad"
            maxLength={6}
            style={[styles.input, errors.code && styles.inputError]}
            onBlur={onBlur}
            onChangeText={onChange}
            value={value}
          />
        )}
      />
      {errors.code && <AppText style={styles.error}>{errors.code.message}</AppText>}

      <TouchableOpacity
        style={[styles.primaryBtn, isSubmitting && styles.btnDisabled]}
        disabled={isSubmitting}
        onPress={handleSubmit(onSubmit)}
      >
        <AppText style={styles.btnText}>
          {isSubmitting ? 'Verifying...' : 'Verify Email'}
        </AppText>
      </TouchableOpacity>

      <View style={styles.footer}>
        <AppText style={styles.footerText}>Didn't receive a code?</AppText>
        <TouchableOpacity onPress={() => Toast.show({ type: 'info', text1: 'New code sent!' })}>
          <AppText style={styles.footerLink}>Resend code</AppText>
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
            {VerifyEmailForm}
          </View>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

/* ------- fake API ------- */
async function fakeVerify(email: string, code: string) {
  return new Promise((res, rej) => {
    setTimeout(() => {
      code === '123456'
        ? res(true)
        : rej(new Error('Invalid verification code'));
    }, 1200);
  });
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