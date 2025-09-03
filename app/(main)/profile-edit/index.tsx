import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

import random1 from '@/assets/avatars/rand1.jpg';
import { AppText } from '@/components/AppText';
import { useProfileQuery, useUpdateProfileMutation, useUploadPhotoMutation } from '@/components/profilehelper';

const { width } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';
const isTablet = width >= 768;
const STATUS_TOP = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 16;
const RANDOM_POOL = [random1];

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

export default function ProfileEditScreen() {
  const { data: user, isLoading: profileLoading } = useProfileQuery();
  const updateProfile = useUpdateProfileMutation();
  const { mutateAsync: uploadPhoto, isPending: uploadPending } = useUploadPhotoMutation();

  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [genderPrefilled, setGenderPrefilled] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [farmName, setFarmName] = useState('');
  const [address, setAddress] = useState('');
  const [farmSize, setFarmSize] = useState('');
  const [farmingType, setFarmingType] = useState('');
  const [experience, setExperience] = useState('');
  const [aboutMe, setAboutMe] = useState('');

  const randomPlaceholder = useRef(
    RANDOM_POOL[Math.floor(Math.random() * RANDOM_POOL.length)],
  );
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user) return;

    const resolvedAvatar = user.user.profilePhoto ? user.user.profilePhoto : null;
    setAvatarUri(resolvedAvatar);

    if (user.user.gender) {
      setGender(user.user.gender);
      setGenderPrefilled(true);
    }

    setFirstName(user.user.firstName ?? '');
    setLastName(user.user.lastName ?? '');
    setEmail(user.user.email ?? '');
    setPhone(user.user.phone ?? '');
    setFarmName(user.user.farmName ?? '');
    setAddress(user.user.address ?? '');
    setFarmSize(user.user.farmSize?.toString() ?? '');
    setFarmingType(user.user.FarmingType ?? '');
    setExperience(user.user.experience?.toString() ?? '');
    setAboutMe(user.user.aboutMe ?? '');
  }, [user]);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please allow access to your photo library to upload images.');
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: true,
        aspect: [1, 1],
      });

      if (res.canceled) return;

      const localUri = res.assets[0].uri;
      setAvatarUri(localUri);

      try {
        const remoteUrl = await uploadPhoto(localUri);
        setAvatarUri(remoteUrl);
        Alert.alert('Success', 'Profile photo updated successfully!');
      } catch (err) {
        console.error('[Profile] Upload failed', err);
        Alert.alert('Error', 'Failed to upload image. Please try again.');
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const save = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Validation Error', 'First name and last name are required.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        phone: phone.trim(),
        farmName: farmName.trim(),
        address: address.trim(),
        farmSize: farmSize.trim() ? Number(farmSize) : undefined,
        FarmingType: farmingType.trim(),
        experience: experience.trim() ? Number(experience) : undefined,
        aboutMe: aboutMe.trim(),
      };

      await updateProfile.mutateAsync(payload);
      Alert.alert('Success', 'Profile updated successfully!');
      router.back();
    } catch (err) {
      console.warn('[Profile] failed to save', err);
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (profileLoading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={[styles.flex1, styles.center]}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <AppText style={styles.loadingText}>Loading profile...</AppText>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <AppText style={styles.headerTitle}>Edit Profile</AppText>
        <View style={{ width: 40 }} /> {/* Spacer for balance */}
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex1}
      >
        <ScrollView 
          contentContainerStyle={[styles.container, isWeb && styles.containerWeb]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.card, isWeb && styles.cardWeb]}>
            {/* Avatar Section */}
            <View style={styles.avatarSection}>
              <TouchableOpacity onPress={pickImage} style={styles.avatarWrapper}>
                <Image
                  source={avatarUri && !avatarFailed ? { uri: avatarUri } : randomPlaceholder.current}
                  resizeMode='cover'
                  onError={() => setAvatarFailed(true)}
                  style={styles.avatar}
                />
                <View style={styles.avatarOverlay}>
                  <Ionicons name="camera" size={24} color="#FFF" />
                </View>
              </TouchableOpacity>
              <AppText style={styles.changeText}>
                {uploadPending ? 'Uploading…' : 'Tap to change photo'}
              </AppText>
            </View>

            {/* Gender Selector */}
            <View style={styles.section}>
              <AppText style={styles.sectionLabel}>Gender</AppText>
              <View style={styles.genderRow}>
                <TouchableOpacity
                  style={[styles.genderBtn, gender === 'male' && styles.genderBtnActive]}
                  onPress={() => setGender('male')}
                >
                  <Ionicons 
                    name="male" 
                    size={20} 
                    color={gender === 'male' ? COLORS.primary : COLORS.textLight} 
                  />
                  <AppText style={[styles.genderText, gender === 'male' && styles.genderTextActive]}>
                    Male
                  </AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.genderBtn, gender === 'female' && styles.genderBtnActive]}
                  onPress={() => setGender('female')}
                >
                  <Ionicons 
                    name="female" 
                    size={20} 
                    color={gender === 'female' ? COLORS.primary : COLORS.textLight} 
                  />
                  <AppText style={[styles.genderText, gender === 'female' && styles.genderTextActive]}>
                    Female
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>

            {/* Personal Details Section */}
            <View style={styles.section}>
              <AppText style={styles.sectionLabel}>Personal Details</AppText>
              
              <View style={styles.inputRow}>
                <View style={[styles.inputContainer, { flex: 1, marginRight: 12 }]}>
                  <AppText style={styles.label}>First Name *</AppText>
                  <TextInput 
                    style={styles.input} 
                    value={firstName} 
                    onChangeText={setFirstName}
                    placeholder="Enter your first name"
                    placeholderTextColor={COLORS.textLight}
                  />
                </View>
                
                <View style={[styles.inputContainer, { flex: 1 }]}>
                  <AppText style={styles.label}>Last Name *</AppText>
                  <TextInput 
                    style={styles.input} 
                    value={lastName} 
                    onChangeText={setLastName}
                    placeholder="Enter your last name"
                    placeholderTextColor={COLORS.textLight}
                  />
                </View>
              </View>

              <View style={styles.inputContainer}>
                <AppText style={styles.label}>Email</AppText>
                <TextInput
                  style={[styles.input, { color: COLORS.textLight }]}
                  value={email}
                  editable={false}
                  placeholderTextColor={COLORS.textLight}
                />
                <AppText style={styles.helperText}>Email cannot be changed</AppText>
              </View>

              <View style={styles.inputContainer}>
                <AppText style={styles.label}>Phone Number</AppText>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="Enter your phone number"
                  placeholderTextColor={COLORS.textLight}
                />
              </View>
            </View>

            {/* Farm Information Section */}
            <View style={styles.section}>
              <AppText style={styles.sectionLabel}>Farm Information</AppText>
              
              <View style={styles.inputContainer}>
                <AppText style={styles.label}>Farm Name</AppText>
                <TextInput 
                  style={styles.input} 
                  value={farmName} 
                  onChangeText={setFarmName}
                  placeholder="Enter your farm name"
                  placeholderTextColor={COLORS.textLight}
                />
              </View>

              <View style={styles.inputContainer}>
                <AppText style={styles.label}>Farm Location / Address</AppText>
                <TextInput
                  style={[styles.input, styles.multiline]}
                  value={address}
                  onChangeText={setAddress}
                  multiline
                  numberOfLines={3}
                  placeholder="Enter your farm address"
                  placeholderTextColor={COLORS.textLight}
                />
              </View>

              <View style={styles.inputRow}>
                <View style={[styles.inputContainer, { flex: 1, marginRight: 12 }]}>
                  <AppText style={styles.label}>Farm Size (acres)</AppText>
                  <TextInput
                    style={styles.input}
                    value={farmSize}
                    onChangeText={setFarmSize}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={COLORS.textLight}
                  />
                </View>

                <View style={[styles.inputContainer, { flex: 1 }]}>
                  <AppText style={styles.label}>Years of Experience</AppText>
                  <TextInput
                    style={styles.input}
                    value={experience}
                    onChangeText={setExperience}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={COLORS.textLight}
                  />
                </View>
              </View>

              <View style={styles.inputContainer}>
                <AppText style={styles.label}>Farming Type</AppText>
                <TextInput
                  style={styles.input}
                  value={farmingType}
                  onChangeText={setFarmingType}
                  placeholder="e.g., Crop farming, Livestock, Mixed"
                  placeholderTextColor={COLORS.textLight}
                />
              </View>

              <View style={styles.inputContainer}>
                <AppText style={styles.label}>About Me</AppText>
                <TextInput
                  style={[styles.input, styles.multiline]}
                  value={aboutMe}
                  onChangeText={setAboutMe}
                  multiline
                  numberOfLines={4}
                  placeholder="Tell us about your farming experience and interests..."
                  placeholderTextColor={COLORS.textLight}
                />
              </View>
            </View>

            {/* Save Button */}
            <TouchableOpacity 
              style={[styles.saveBtn, (uploadPending || isSaving) && styles.saveBtnDisabled]} 
              onPress={save} 
              disabled={uploadPending || isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                  <AppText style={styles.saveText}>Save Changes</AppText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { 
    flex: 1, 
    backgroundColor: COLORS.background 
  },
  flex1: { 
    flex: 1 
  },
  center: { 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  loadingText: {
    marginTop: 16,
    color: COLORS.textLight,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  containerWeb: {
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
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
  cardWeb: {
    maxWidth: '100%',
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: COLORS.primaryLight,
    marginBottom: 12,
    position: 'relative',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0,
  },
  changeText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '500',
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  genderRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  genderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  genderBtnActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  genderText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  genderTextActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 16,
    color: COLORS.text,
  },
  multiline: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 4,
    marginLeft: 4,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  saveBtnDisabled: {
    backgroundColor: COLORS.textLight,
    opacity: 0.7,
  },
  saveText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});