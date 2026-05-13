/* eslint-disable react-hooks/refs */
import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet, Image } from 'react-native';

interface Pet {
  level: number;
  experience?: number;
  mood: string;
}

interface CutePetProps {
  pet: Pet;
  message?: string;
  size?: number;
  showMood?: boolean;
  moodBubbleTop?: number; // 心情气泡顶部偏移，默认10
}

// 精灵图片 - 本地资源（新版本，带渐变边缘）
const PET_IMAGES = {
  1: require('@/assets/pet/lv1.png'),
  2: require('@/assets/pet/lv2.png'),
  3: require('@/assets/pet/lv3.png'),
};

export default function CutePet({ 
  pet, 
  message = '',
  size = 280,
  showMood = false,
  moodBubbleTop = 10 
}: CutePetProps) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // 悬浮飘动动画 - 只应用到精灵图片
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 2500,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [floatAnim]);

  // 心情脉冲动画
  useEffect(() => {
    if (showMood) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [showMood, pulseAnim]);

  // 根据等级选择图片
  const imageLevel = Math.min(Math.max(pet.level, 1), 3) as 1 | 2 | 3;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* 粉色背景圆圈 */}
      <View style={[styles.backgroundCircle, { width: size, height: size, borderRadius: size / 2 }]} />
      
      {/* 精灵图片 - 悬浮动画只应用在这里 */}
      <Animated.Image
        source={PET_IMAGES[imageLevel]}
        style={[
          styles.petImage, 
          { 
            width: size * 0.85, 
            height: size * 0.85,
            transform: [{ translateY: floatAnim }] 
          }
        ]}
        resizeMode="contain"
      />

      {/* 心情气泡 */}
      {showMood && (
        <Animated.View 
          style={[
            styles.moodBubble,
            { top: moodBubbleTop, transform: [{ scale: pulseAnim }] }
          ]}
        >
          <Text style={styles.moodText}>
            {pet.mood === 'love' ? 'LOVE' : pet.mood === 'happy' ? 'HAPPY' : pet.mood === 'sleep' ? 'SLEEP' : pet.mood === 'normal' ? '' : pet.mood === 'sleepy' ? '' : pet.mood === 'excited' ? 'EXCITED' : ''}
          </Text>
        </Animated.View>
      )}

      {/* Lv标识 */}
      <View style={styles.levelBadge}>
        <Text style={styles.levelText}>
          Lv.{pet.level}
        </Text>
      </View>

      {/* 对话气泡 */}
      {message ? (
        <View style={styles.speechBubble}>
          <Text style={styles.speechText}>{message}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  backgroundCircle: {
    position: 'absolute',
    backgroundColor: '#F8E8FF', // 淡粉色背景
  },
  petImage: {
    // 透明背景精灵图
  },
  moodBubble: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  moodText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9370DB',
  },
  levelBadge: {
    position: 'absolute',
    bottom: -25,
    backgroundColor: 'rgba(147, 112, 219, 0.9)',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 16,
    shadowColor: '#9370DB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  levelText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 1,
  },
  speechBubble: {
    position: 'absolute',
    top: -50,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#9370DB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 999,
    maxWidth: 200,
  },
  speechText: {
    fontSize: 14,
    color: '#6B5B95',
    fontWeight: '600',
    textAlign: 'center',
  },
});
