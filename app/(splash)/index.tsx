import { AppText } from '@/components/AppText';
import { useAuth } from '@/contexts/AuthContext';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, TouchableOpacity, View } from 'react-native';

export default function Splash1() {
  const { token } = useAuth();
  const [progress] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(1));
  const [showPartners, setShowPartners] = useState(false);

  useEffect(() => {
    // Logo pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Progress bar animation
    Animated.timing(progress, {
      toValue: 1,
      duration: 2800,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();

    // Show partners after delay
    const partnerTimer = setTimeout(() => setShowPartners(true), 1500);

    // Navigation timeout
   const navTimer = setTimeout(() => 
      token ? router.replace('/(main)') : router.replace('/login'), 
      10000
    );  

    return () => {
      clearTimeout(navTimer);
      clearTimeout(partnerTimer);
    };
  }, [token]);

  return (
    <View style={styles.container}>
      {/* Animated background elements */}
      <View style={styles.backgroundCircles}>
        <Animated.View style={[styles.circle, styles.circle1]} />
        <Animated.View style={[styles.circle, styles.circle2]} />
      </View>
    
      {/* Centered content with animations */}
      <View style={styles.centerContent}>
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <Image 
            source={require('../../assets/images/adaptive-icon.png')} 
            style={styles.logo} 
          />
        </Animated.View>
     
        
        <AppText style={styles.title}>AgricLink</AppText>
        <AppText style={styles.subtitle}>Connecting Farmers to Opportunities</AppText>
        
        {/* Progress bar */}
        <View style={styles.progressBarContainer}>
          <Animated.View 
            style={[
              styles.progressBar,
              { width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              })}
            ]}
          />
        </View>
      </View>

      {/* Interactive partner section */}
      <Animated.View 
        style={[
          styles.brandContainer,
          { 
            opacity: showPartners ? 1 : 0,
            transform: [{
              translateY: showPartners ? 0 : 20
            }]
          }
        ]}
      >
        <TouchableOpacity activeOpacity={0.7}>
          <AppText style={styles.brand}>Powered by</AppText>
          <View style={styles.brandlogos}>
            <Image 
              source={require('../../assets/patners/armti.png')} 
              resizeMode='contain' 
              style={styles.partnerLogo} 
            />
            <Image 
              source={require('../../assets/patners/col.png')} 
              resizeMode='contain' 
              style={styles.colpartnerLogo} 
            />
            <Image 
              source={require('../../assets/patners/oau.png')} 
              resizeMode='contain' 
              style={styles.partnerLogo} 
            />
          </View>
        </TouchableOpacity>
      </Animated.View>

      
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8faf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backgroundCircles: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  circle: {
    position: 'absolute',
    borderRadius: 500,
    opacity: 0.1,
  },
  circle1: {
    width: 400,
    height: 400,
    backgroundColor: '#4CAF50',
    top: -100,
    right: -100,
  },
  circle2: {
    width: 300,
    height: 300,
    backgroundColor: '#8BC34A',
    bottom: -50,
    left: -50,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 80,
  },
  logo: {
    width: 140,
    height: 140,
    marginBottom: 16,
    borderRadius: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2E7D32',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
  },
  progressBarContainer: {
    height: 4,
    width: '60%',
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    marginTop: 30,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
  brandContainer: {
    position: 'absolute',
    bottom: 40,
    alignItems: 'center',
    width: '100%',
  },
  brandlogos: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center',
    marginBottom: 4,
    alignItems: 'center',
  },
  colpartnerLogo: {
    width: 100,
    height: 100,
  },
  partnerLogo: {
    width: 80,
    height: 80,
  },
  brand: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginBottom: 8,
  },
  
});