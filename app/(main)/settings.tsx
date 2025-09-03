import { yupResolver } from '@hookform/resolvers/yup';
import Slider from '@react-native-community/slider';
import { router } from 'expo-router';
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import WebView from 'react-native-webview';
import * as Yup from 'yup';

import femaleAvatar from '@/assets/avatars/female.png';
import maleAvatar from '@/assets/avatars/male.png';
import { default as random1 } from '@/assets/avatars/rand1.jpg';
import { AppText } from '@/components/AppText';
import { TwoFAMethodSelector } from '@/components/TwoFAMethodSelector';
import TwoFAModal from '@/components/TwoFAModal';
import { useAuth } from '@/contexts/AuthContext';
import { FontScaleContext } from '@/contexts/FontScaleContext';
import { useEnable2FA } from '@/hooks/useEnable2FA';
import { usePushPreference } from '@/hooks/usePush';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { LinearGradient } from 'expo-linear-gradient';
import ShimmerPlaceHolder from 'react-native-shimmer-placeholder';
import { useProfileQuery } from '../../components/profilehelper';

const RANDOM_POOL = [femaleAvatar, maleAvatar, random1];
const API_BASE = process.env.EXPO_PUBLIC_API_BASE;

const { width } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';
const isTablet = width >= 768;

// Color palette
const COLORS = {
  primary: '#4CAF50',
  primaryLight: '#E8F5E9',
  primaryDark: '#388E3C',
  background: '#F8F9FA',
  surface: '#FFFFFF',
  text: '#2C3E50',
  textLight: '#7F8C8D',
  error: '#F44336',
  success: '#4CAF50',
  warning: '#FFC107',
  border: '#E0E0E0',
  overlay: 'rgba(0, 0, 0, 0.5)',
};

// Schema
const passwordSchema = Yup.object().shape({
  currentPassword: Yup.string().required('Current password is required'),
  newPassword: Yup.string()
    .required('New password is required')
    .min(8, 'Min 8 characters')
    .matches(/[a-z]/, 'Need a lowercase letter')
    .matches(/[A-Z]/, 'Need an uppercase letter')
    .matches(/\d/, 'Need a number')
    .matches(/[^a-zA-Z0-9]/, 'Include a special character')
    .notOneOf(
      [Yup.ref('currentPassword')],
      'New password must be different from current password',
    ),
  confirmPassword: Yup.string()
    .required('Confirm password is required')
    .oneOf([Yup.ref('newPassword')], 'Passwords must match'),
});

export default function SettingsScreen() {
  const { token, signOut } = useAuth();
  const { data: user, isLoading: profileLoading } = useProfileQuery();
  const { control, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: yupResolver(passwordSchema),
  });

  const { scale, setScale } = useContext(FontScaleContext);
  const randomPlaceholder = useRef(
    RANDOM_POOL[Math.floor(Math.random() * RANDOM_POOL.length)],
  );
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [isChanging, setIsChanging] = useState(false);
  const [show2FA, setShow2FA] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showDeleteAccount, setShowDeleteAccount] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [webViewVisible, setWebViewVisible] = useState(false);
  const [webViewUrl, setWebViewUrl] = useState('');

  // Delete account state
  const [deleting, setDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  // 2FA State
  const current2FAMethod = user?.user.twoFactorMethod as 'email' | 'authenticator';
  const isAlreadyEnabled = user?.user.twoFactorEnabled;
  const [selectedMethod, setSelectedMethod] = useState<'email' | 'authenticator'>('email');
  const [modalVisible, setModalVisible] = useState(false);
  const [authData, setAuthData] = useState<{ qrCode?: string; secret?: string }>({});

  const enable2FA = useEnable2FA();
  const { enabled: notificationsEnabled, toggle: toggleNotifications, loading: notifBusy } =
    usePushPreference(user?.user.notificationsEnabled);

  // Password change mutation
  const changePassword = useMutation({
    mutationFn: async ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) => {
      setIsChanging(true);
      try {
        const response = await axios.post(
          `${API_BASE}/api/auth/change-password`,
          { currentPassword, newPassword },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        return response.data;
      } catch (error: any) {
        throw new Error(error?.response?.data?.message || 'Password change failed');
      }
    },
    onSuccess: () => {
      Alert.alert('Success', 'Password changed successfully.');
      reset();
      setIsChanging(false);
      signOut();
    },
    onError: (error: any) => {
      setIsChanging(false);
      Alert.alert('Error', error.message || 'Current password is incorrect or request failed.');
    },
  });

  useEffect(() => {
    if (!user) return;

    const resolvedAvatar = user.user.profilePhoto ? user.user.profilePhoto : null;
    setAvatarUri(resolvedAvatar);
    setFirstName(user.user.firstName ?? '');
    setLastName(user.user.lastName ?? '');
    setEmail(user.user.email ?? '');
  }, [user]);

  const onSubmit = (values: { currentPassword: string; newPassword: string; confirmPassword: string }) => {
    changePassword.mutate({ currentPassword: values.currentPassword, newPassword: values.newPassword });
  };

  const startSetup = () => {
    enable2FA.mutate(selectedMethod, {
      onSuccess: (data) => {
        if (selectedMethod === 'authenticator') {
          setAuthData({ qrCode: data.qrCode, secret: data.secret });
        } else {
          setAuthData({});
        }
        setModalVisible(true);
      },
      onError: () => Alert.alert('2FA Error', 'Unable to start two-factor setup.'),
    });
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      Alert.alert('Validation Error', 'Please enter your password.');
      return;
    }

    Alert.alert(
      'Confirm Deletion',
      'Are you sure you want to delete your account? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await axios.delete(`${API_BASE}/api/auth/delete-account`, {
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                data: {
                  password: deletePassword,
                },
              });

              Alert.alert('Account Deleted', 'Your account has been successfully deleted.');
              signOut();
              router.replace('/login');
            } catch (error) {
              console.error('Account deletion failed:', error);
              const message =
                error?.response?.data?.message || 'Failed to delete account. Please try again later.';
              Alert.alert('Error', message);
            }
          },
        },
      ]
    );
  };

  const openWebView = (url: string) => {
    setWebViewUrl(url);
    setWebViewVisible(true);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.container, isWeb && styles.containerWeb]}>
        {/* Header */}
        <View style={styles.header}>
          <AppText style={styles.headerTitle}>Settings</AppText>
          <AppText style={styles.headerSubtitle}>Manage your account preferences</AppText>
        </View>

        {/* Profile Section */}
        <View style={[styles.section, isWeb && styles.sectionWeb]}>
          <AppText style={styles.sectionHeader}>Profile</AppText>
          <View style={styles.card}>
            {profileLoading ? (
              <View style={styles.profileCenter}>
                <ShimmerPlaceHolder
                  style={styles.avatarWrapper}
                  shimmerStyle={{ borderRadius: 32 }}
                  LinearGradient={LinearGradient}
                />
                <ShimmerPlaceHolder style={styles.name} LinearGradient={LinearGradient} />
                <ShimmerPlaceHolder style={styles.email} LinearGradient={LinearGradient} />
              </View>
            ) : (
              <View style={styles.profileCenter}>
                <View style={styles.avatarWrapper}>
                  <Image
                    source={avatarUri ? { uri: avatarUri } : randomPlaceholder.current}
                    resizeMode='cover'
                    style={styles.avatar}
                  />
                </View>
                <AppText style={styles.name}>{firstName} {lastName}</AppText>
                <AppText style={styles.email}>{email}</AppText>
              </View>
            )}

            <TouchableOpacity
              style={styles.button}
              onPress={() => router.push('/profile-edit')}
            >
              <AppText style={styles.buttonText}>Edit Profile</AppText>
              <Ionicons name="chevron-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Preferences Section */}
        <View style={[styles.section, isWeb && styles.sectionWeb]}>
          <AppText style={styles.sectionHeader}>Preferences</AppText>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowContent}>
                <Ionicons name="notifications" size={22} color={COLORS.textLight} />
                <AppText style={styles.label}>Notifications</AppText>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={toggleNotifications}
                disabled={notifBusy}
                trackColor={{ false: '#767577', true: COLORS.primaryLight }}
                thumbColor={notificationsEnabled ? COLORS.primary : '#f4f3f4'}
              />
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.row}>
              <View style={styles.rowContent}>
                <Ionicons name="text" size={22} color={COLORS.textLight} />
                <AppText style={styles.label}>Font size</AppText>
              </View>
              <AppText style={styles.percentage}>{`${Math.round(scale * 100)}%`}</AppText>
            </View>
            
            <Slider
              minimumValue={0.8}
              maximumValue={1.4}
              step={0.05}
              value={scale}
              onValueChange={setScale}
              minimumTrackTintColor={COLORS.primary}
              maximumTrackTintColor={COLORS.border}
              thumbTintColor={COLORS.primary}
              style={styles.slider}
            />
          </View>
        </View>

        {/* Security Section */}
        <View style={[styles.section, isWeb && styles.sectionWeb]}>
          <AppText style={styles.sectionHeader}>Security</AppText>
          <View style={styles.card}>
            {/* 2FA Section */}
            <TouchableOpacity
              onPress={() => setShow2FA(prev => !prev)}
              style={styles.sectionToggle}
            >
              <View style={styles.rowContent}>
                <Ionicons name="shield-checkmark" size={22} color={COLORS.textLight} />
                <AppText style={styles.label}>Two-Factor Authentication</AppText>
              </View>
              <View style={styles.toggleIndicator}>
                <AppText style={[
                  styles.statusText,
                  { color: isAlreadyEnabled ? COLORS.success : COLORS.textLight }
                ]}>
                  {isAlreadyEnabled ? 'Enabled' : 'Disabled'}
                </AppText>
                <Ionicons 
                  name={show2FA ? 'chevron-up' : 'chevron-down'} 
                  size={20} 
                  color={COLORS.textLight} 
                />
              </View>
            </TouchableOpacity>

            {show2FA && (
              <View style={styles.expandedSection}>
                <View style={{ marginTop: 14 }}>
                  <TwoFAMethodSelector
                    currentMethod={selectedMethod}
                    onSelect={setSelectedMethod}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.button, { marginTop: 16 }]}
                  onPress={startSetup}
                  disabled={enable2FA.isPending}
                >
                  <AppText style={styles.buttonText}>
                    {enable2FA.isPending ? 'Starting…' : 'Set up 2FA'}
                  </AppText>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.divider} />

            {/* Change Password Section */}
            <TouchableOpacity
              onPress={() => setShowChangePassword(prev => !prev)}
              style={styles.sectionToggle}
            >
              <View style={styles.rowContent}>
                <Ionicons name="key" size={22} color={COLORS.textLight} />
                <AppText style={styles.label}>Change Password</AppText>
              </View>
              <Ionicons 
                name={showChangePassword ? 'chevron-up' : 'chevron-down'} 
                size={20} 
                color={COLORS.textLight} 
              />
            </TouchableOpacity>

            {showChangePassword && (
              <View style={styles.expandedSection}>
                <Controller
                  control={control}
                  name="currentPassword"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.inputContainer}>
                      <TextInput
                        placeholder="Current Password"
                        secureTextEntry={!showCurrentPassword}
                        style={styles.input}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        value={value}
                        placeholderTextColor={COLORS.textLight}
                      />
                      <TouchableOpacity
                        style={styles.eyeIcon}
                        onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                      >
                        <Ionicons
                          name={showCurrentPassword ? 'eye-off' : 'eye'}
                          size={20}
                          color={COLORS.textLight}
                        />
                      </TouchableOpacity>
                      {errors.currentPassword && (
                        <AppText style={styles.errorText}>
                          {errors.currentPassword.message}
                        </AppText>
                      )}
                    </View>
                  )}
                />

                <Controller
                  control={control}
                  name="newPassword"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.inputContainer}>
                      <TextInput
                        placeholder="New Password"
                        secureTextEntry={!showNewPassword}
                        style={styles.input}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        value={value}
                        placeholderTextColor={COLORS.textLight}
                      />
                      <TouchableOpacity
                        style={styles.eyeIcon}
                        onPress={() => setShowNewPassword(!showNewPassword)}
                      >
                        <Ionicons
                          name={showNewPassword ? 'eye-off' : 'eye'}
                          size={20}
                          color={COLORS.textLight}
                        />
                      </TouchableOpacity>
                      {errors.newPassword && (
                        <AppText style={styles.errorText}>
                          {errors.newPassword.message}
                        </AppText>
                      )}
                    </View>
                  )}
                />

                <Controller
                  control={control}
                  name="confirmPassword"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.inputContainer}>
                      <TextInput
                        placeholder="Confirm New Password"
                        secureTextEntry={!showNewPassword}
                        style={styles.input}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        value={value}
                        placeholderTextColor={COLORS.textLight}
                      />
                      {errors.confirmPassword && (
                        <AppText style={styles.errorText}>
                          {errors.confirmPassword.message}
                        </AppText>
                      )}
                    </View>
                  )}
                />

                <TouchableOpacity
                  style={[styles.button, { marginTop: 12 }]}
                  onPress={handleSubmit(onSubmit)}
                  disabled={isChanging}
                >
                  <AppText style={styles.buttonText}>
                    {isChanging ? 'Updating…' : 'Change Password'}
                  </AppText>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* Support Section */}
        <View style={[styles.section, isWeb && styles.sectionWeb]}>
          <AppText style={styles.sectionHeader}>Support</AppText>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.link}
              onPress={() => openWebView('https://forms.gle/NwjrCHAr237KoXZV6')}
            >
              <View style={styles.rowContent}>
                <Ionicons name="warning" size={22} color={COLORS.textLight} />
                <AppText style={styles.linkText}>Report a Problem</AppText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Legal Section */}
        <View style={[styles.section, isWeb && styles.sectionWeb]}>
          <AppText style={styles.sectionHeader}>Legal</AppText>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.link}
              onPress={() => openWebView('https://www.agriclink.com/terms')}
            >
              <View style={styles.rowContent}>
                <Ionicons name="document-text" size={22} color={COLORS.textLight} />
                <AppText style={styles.linkText}>Terms of Service</AppText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.link}
              onPress={() => openWebView('https://www.agriclink.com/privacy-policy')}
            >
              <View style={styles.rowContent}>
                <Ionicons name="lock-closed" size={22} color={COLORS.textLight} />
                <AppText style={styles.linkText}>Privacy Policy</AppText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.link}
              onPress={() => setShowDeleteAccount(true)}
            >
              <View style={styles.rowContent}>
                <MaterialIcons name="delete-outline" size={22} color={COLORS.error} />
                <AppText style={[styles.linkText, { color: COLORS.error }]}>Delete Account</AppText>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={[styles.logoutButton, isWeb && styles.logoutButtonWeb]}
          onPress={() => {
            signOut();
            router.replace('/login');
          }}
        >
          <Ionicons name="log-out-outline" size={20} color="#FFF" />
          <AppText style={styles.logoutText}>Log Out</AppText>
        </TouchableOpacity>
      </ScrollView>

      {/* Modals */}
      <TwoFAModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        method={selectedMethod}
        qrCode={authData.qrCode}
        secret={authData.secret}
      />
      
      {/* Delete Account Modal */}
      <Modal
        visible={showDeleteAccount}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDeleteAccount(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isWeb && styles.modalContentWeb]}>
            <AppText style={styles.modalTitle}>Delete Account</AppText>
            <AppText style={styles.modalSubtitle}>
              This action cannot be undone. All your data will be permanently removed.
            </AppText>

            <TextInput
              placeholder="Enter your password to confirm"
              style={styles.modalInput}
              secureTextEntry
              value={deletePassword}
              onChangeText={setDeletePassword}
              placeholderTextColor={COLORS.textLight}
            />

            <View style={styles.modalButtonRow}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowDeleteAccount(false)}
              >
                <AppText style={styles.modalButtonText}>Cancel</AppText>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.modalButton, styles.deleteButton]}
                onPress={handleDeleteAccount}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <AppText style={styles.modalButtonText}>Delete Account</AppText>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={webViewVisible}
        animationType="slide"
        onRequestClose={() => setWebViewVisible(false)}
      >
        <View style={{ flex: 1 }}>
          <View style={styles.webViewHeader}>
            <TouchableOpacity
              style={styles.webViewBackButton}
              onPress={() => setWebViewVisible(false)}
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
            </TouchableOpacity>
            <AppText style={styles.webViewTitle}>AgricLink</AppText>
          </View>
          <WebView
            source={{ uri: webViewUrl }}
            style={{ flex: 1 }}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.primary} />
              </View>
            )}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { 
    flex: 1, 
    backgroundColor: COLORS.background 
  },
  container: { 
    padding: 16, 
    paddingBottom: 40 
  },
  containerWeb: {
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: COLORS.textLight,
  },
  section: {
    marginBottom: 24,
  },
  sectionWeb: {
    maxWidth: '100%',
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  profileCenter: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarWrapper: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: COLORS.primaryLight,
    marginBottom: 12,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 48,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    color: COLORS.text,
    marginBottom: 4,
  },
  email: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  percentage: {
    fontSize: 14,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
    marginTop: 8,
  },
  button: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  buttonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 16,
  },
  link: {
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkText: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 8,
  },
  logoutButton: {
    marginTop: 24,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: COLORS.error,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  logoutButtonWeb: {
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  logoutText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  inputContainer: {
    marginBottom: 16,
    position: 'relative',
  },
  input: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 16,
    color: COLORS.text,
    paddingRight: 50,
  },
  eyeIcon: {
    position: 'absolute',
    right: 16,
    top: 16,
    padding: 4,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 14,
    marginTop: 4,
    marginLeft: 4,
  },
  sectionToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  toggleIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  expandedSection: {
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.overlay,
    padding: 16,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    padding: 24,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
  },
  modalContentWeb: {
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.error,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    fontSize: 16,
    backgroundColor: '#F8F9FA',
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: COLORS.border,
  },
  deleteButton: {
    backgroundColor: COLORS.error,
  },
  modalButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 16,
  },
  webViewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  webViewBackButton: {
    marginRight: 16,
  },
  webViewTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});