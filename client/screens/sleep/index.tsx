import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { Screen } from '@/components/Screen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Slider from '@react-native-community/slider';
import CutePet from '@/components/CutePet';

const COLORS = {
  primary: '#6C63FF',
  primaryEnd: '#896BFF',
  secondary: '#FF6584',
  background: '#F0F0F3',
  cardBg: '#F0F0F3',
  pressed: '#E8E8EB',
  shadowDark: '#D1D9E6',
  shadowLight: '#FFFFFF',
  textPrimary: '#2D3436',
  textSecondary: '#636E72',
  placeholder: '#B2BEC3',
  success: '#00B894',
  cutePink: '#FFB6C1',
  cutePurple: '#DDA0DD',
  cuteBlue: '#87CEEB',
  cuteYellow: '#FFD700',
};

const STORAGE_KEY = '@sleep_settings';

interface SleepSettings {
  timerMinutes: number;
  volume: number;
  lastVisits?: number;
}

interface SoundItem {
  id: string;
  name: string;
  icon: string;
  url: string;
}

// 暖心话语
const SLEEP_MESSAGES = [
  '晚安~我会一直陪着你',
  '做个好梦，我会守护你',
  '安心睡吧，我在这里',
  '甜甜的梦，晚安宝贝',
  '我在身边，不要害怕',
  '安心入睡，有我陪伴',
  '好梦连连，我会想你',
  '今夜月色真美，晚安',
];

// 内置白噪音URL - 全部经过可用性验证
const BUILT_IN_SOUNDS: SoundItem[] = [
  {
    id: 'rain',
    name: '雨声',
    icon: 'cloud-rain',
    url: 'https://assets.mixkit.co/active_storage/sfx/212/212.wav',
  },
  {
    id: 'ocean',
    name: '海浪',
    icon: 'water',
    url: 'https://cdn.pixabay.com/audio/2022/06/07/audio_b9bd4170e4.mp3',
  },
  {
    id: 'forest',
    name: '森林',
    icon: 'tree',
    url: 'https://cdn.pixabay.com/audio/2022/08/04/audio_2dde668d05.mp3',
  },
  {
    id: 'wind',
    name: '微风',
    icon: 'wind',
    url: 'https://assets.mixkit.co/active_storage/sfx/2426/2426.wav',
  },
  {
    id: 'fire',
    name: '篝火',
    icon: 'fire',
    url: 'https://assets.mixkit.co/active_storage/sfx/2546/2546.wav',
  },
  {
    id: 'thunder',
    name: '雷声',
    icon: 'bolt',
    url: 'https://assets.mixkit.co/active_storage/sfx/2966/2966.wav',
  },
  {
    id: 'birds',
    name: '鸟鸣',
    icon: 'dove',
    url: 'https://assets.mixkit.co/active_storage/sfx/2482/2482.wav',
  },
  {
    id: 'creek',
    name: '溪流',
    icon: 'droplet',
    url: 'https://assets.mixkit.co/active_storage/sfx/2565/2565.wav',
  },
];

const shadowStyle = {
  shadowColor: COLORS.shadowDark,
  shadowOffset: { width: 6, height: 6 },
  shadowOpacity: 0.7,
  shadowRadius: 8,
  borderRadius: 24,
};

const lightShadowStyle = {
  shadowColor: COLORS.shadowLight,
  shadowOffset: { width: -6, height: -6 },
  shadowOpacity: 0.9,
  shadowRadius: 8,
};


export default function SleepScreen() {
  const [selectedSound, setSelectedSound] = useState<SoundItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [timerMinutes, setTimerMinutes] = useState(30);
  const [remainingTime, setRemainingTime] = useState<number | null>(null);
  const [currentMessage, setCurrentMessage] = useState(SLEEP_MESSAGES[0]);
  const [settings, setSettings] = useState<SleepSettings>({
    timerMinutes: 30,
    volume: 0.7,
  });
  const [customTimerModal, setCustomTimerModal] = useState(false);
  const [customMinutes, setCustomMinutes] = useState('');
  const [isCustomTimer, setIsCustomTimer] = useState(false);
  
  // 宠物状态 - 与喝水页面共享
  const [pet, setPet] = useState({ 
    level: 1, 
    name: '小水水', 
    mood: 'sleep' as const, 
    exp: 0 
  });
  
  const soundRef = useRef<Audio.Sound | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 加载宠物数据并设置为睡眠状态
  const loadPetData = async () => {
    try {
      const saved = await AsyncStorage.getItem('@water_pet');
      if (saved) {
        const parsed = JSON.parse(saved);
        setPet({ ...parsed, mood: 'sleep' });
      } else {
        setPet(prev => ({ ...prev, mood: 'sleep' }));
      }
    } catch (error) {
      console.error('Error loading pet:', error);
    }
  };

  useEffect(() => {
    loadPetData();
  }, []);

  const loadSettings = async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setSettings(parsed);
        setTimerMinutes(parsed.timerMinutes);
        setVolume(parsed.volume);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const saveSettings = async (newSettings: SleepSettings) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  };

  const setupAudio = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        shouldDuckAndroid: true,
      });
    } catch (error) {
      console.error('Error setting up audio:', error);
    }
  };

  const playSound = async (sound: SoundItem) => {
    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      setSelectedSound(sound);
      await setupAudio();

      const { sound: audioSound } = await Audio.Sound.createAsync(
        { uri: sound.url },
        { 
          shouldPlay: true, 
          isLooping: true, 
          volume: volume,
        },
        (status) => {
          if (status.isLoaded && status.didJustFinish) {
            setIsPlaying(false);
          }
        }
      );

      soundRef.current = audioSound;
      setIsPlaying(true);
      
      // 随机选择暖心话语
      const randomMessage = SLEEP_MESSAGES[Math.floor(Math.random() * SLEEP_MESSAGES.length)];
      setCurrentMessage(randomMessage);
      
      if (remainingTime === null) {
        startTimer();
      }
    } catch (error) {
      console.error('Error playing sound:', error);
      setIsPlaying(false);
    }
  };

  const stopSound = async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      setIsPlaying(false);
      setSelectedSound(null);
      setRemainingTime(null);
      setCurrentMessage(SLEEP_MESSAGES[0]);
      clearTimer();
    } catch (error) {
      console.error('Error stopping sound:', error);
    }
  };

  const togglePlayPause = async () => {
    if (!soundRef.current) return;

    try {
      if (isPlaying) {
        await soundRef.current.pauseAsync();
        setIsPlaying(false);
      } else {
        await soundRef.current.playAsync();
        setIsPlaying(true);
        if (remainingTime === null) {
          startTimer();
        }
      }
    } catch (error) {
      console.error('Error toggling playback:', error);
    }
  };

  const changeVolume = async (newVolume: number) => {
    setVolume(newVolume);
    if (soundRef.current) {
      try {
        await soundRef.current.setVolumeAsync(newVolume);
      } catch (error) {
        console.error('Error changing volume:', error);
      }
    }
    await saveSettings({ ...settings, volume: newVolume });
  };

  const changeTimer = async (minutes: number) => {
    setTimerMinutes(minutes);
    setIsCustomTimer(false);
    await saveSettings({ ...settings, timerMinutes: minutes });
    if (remainingTime !== null) {
      startTimer();
    }
  };

  const applyCustomTimer = async () => {
    const mins = parseInt(customMinutes, 10);
    if (!mins || mins < 1 || mins > 480) return;
    setTimerMinutes(mins);
    setIsCustomTimer(true);
    await saveSettings({ ...settings, timerMinutes: mins });
    if (remainingTime !== null) {
      startTimer();
    }
    setCustomTimerModal(false);
    setCustomMinutes('');
  };

  const startTimer = () => {
    clearTimer();
    const totalSeconds = timerMinutes * 60;
    setRemainingTime(totalSeconds);

    timerRef.current = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev === null || prev <= 1) {
          stopSound();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    loadSettings();
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
      clearTimer();
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Screen>
      <ScrollView 
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>助眠小屋</Text>
          <Text style={styles.subtitle}>小精灵陪你入眠~</Text>
        </View>

        {/* 可爱精灵 - 居中展示 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <LinearGradient
              colors={['#E8D5F2', '#D4E4F7', '#F7E8E8']}
              style={styles.fairyGradient}
            >
              <View style={styles.petTouchable}>
                <CutePet pet={pet} size={200} message={currentMessage} showMood={true} moodBubbleTop={10} />
              </View>
            </LinearGradient>
          </View>
        </View>

        {/* Now Playing Card */}
        {selectedSound && (
          <View style={[styles.shadowContainer, shadowStyle]}>
            <View style={[styles.card, lightShadowStyle]}>
              <LinearGradient
                colors={[COLORS.cutePurple, COLORS.primaryEnd]}
                style={styles.nowPlayingGradient}
              >
                <View style={styles.nowPlayingContent}>
                  <View style={styles.soundIconContainer}>
                    <FontAwesome6 name={selectedSound.icon as any} size={28} color={COLORS.primary} />
                  </View>
                  <View style={styles.nowPlayingInfo}>
                    <Text style={styles.nowPlayingLabel}>正在播放</Text>
                    <Text style={styles.nowPlayingTitle}>{selectedSound.name}</Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.stopButton}
                    onPress={stopSound}
                  >
                    <FontAwesome6 name="stop" size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                {remainingTime !== null && (
                  <View style={styles.timerDisplay}>
                    <FontAwesome6 name="clock" size={16} color="rgba(255,255,255,0.8)" />
                    <Text style={styles.timerText}>{formatTime(remainingTime)}</Text>
                  </View>
                )}
              </LinearGradient>
            </View>
          </View>
        )}

        {/* Play/Pause Controls */}
        {selectedSound && (
          <View style={[styles.shadowContainer, shadowStyle]}>
            <View style={[styles.card, lightShadowStyle, styles.controlsCard]}>
              <TouchableOpacity 
                style={styles.playButton}
                onPress={togglePlayPause}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={[COLORS.cutePurple, COLORS.primaryEnd]}
                  style={styles.playButtonGradient}
                >
                  <FontAwesome6 
                    name={isPlaying ? 'pause' : 'play'} 
                    size={32} 
                    color="#FFFFFF" 
                  />
                </LinearGradient>
              </TouchableOpacity>

              {/* Volume Control */}
              <View style={styles.volumeContainer}>
                <FontAwesome6 name="volume-low" size={18} color={COLORS.textSecondary} />
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={1}
                  value={volume}
                  onValueChange={changeVolume}
                  minimumTrackTintColor={COLORS.cutePurple}
                  maximumTrackTintColor={COLORS.pressed}
                  thumbTintColor={COLORS.cutePurple}
                />
                <FontAwesome6 name="volume-high" size={18} color={COLORS.textSecondary} />
              </View>
            </View>
          </View>
        )}

        {/* Timer Settings */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.sectionHeader}>
              <FontAwesome6 name="hourglass-half" size={20} color={COLORS.cutePurple} />
              <Text style={styles.sectionTitle}>定时关闭</Text>
            </View>
            
            <View style={styles.timerOptions}>
              {[15, 30, 60, 120].map((mins) => (
                <TouchableOpacity
                  key={mins}
                  style={[
                    styles.timerButton,
                    timerMinutes === mins && !isCustomTimer && styles.timerButtonActive
                  ]}
                  onPress={() => changeTimer(mins)}
                >
                  <Text style={[
                    styles.timerText2,
                    timerMinutes === mins && !isCustomTimer && styles.timerText2Active
                  ]}>
                    {mins < 60 ? `${mins}分钟` : `${mins / 60}小时`}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[
                  styles.timerButton,
                  isCustomTimer && styles.timerButtonActive
                ]}
                onPress={() => setCustomTimerModal(true)}
              >
                <Text style={[
                  styles.timerText2,
                  isCustomTimer && styles.timerText2Active
                ]}>
                  {isCustomTimer ? `${timerMinutes}分钟` : '自定义'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Custom Timer Modal */}
        <Modal visible={customTimerModal} transparent animationType="fade">
          <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); setCustomTimerModal(false); }} disabled={Platform.OS === 'web'}>
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <View style={styles.modalOverlay}>
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                  <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                      <Text style={styles.modalTitle}>自定义时长</Text>
                      <TouchableOpacity onPress={() => setCustomTimerModal(false)}>
                        <FontAwesome6 name="xmark" size={20} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.modalHint}>请输入1~480之间的分钟数</Text>
                    <TextInput
                      style={styles.modalInput}
                      keyboardType="number-pad"
                      placeholder="输入分钟数"
                      placeholderTextColor={COLORS.placeholder}
                      value={customMinutes}
                      onChangeText={setCustomMinutes}
                      maxLength={3}
                      autoFocus
                    />
                    <View style={styles.modalQuickOptions}>
                      {[45, 90, 180, 240].map((mins) => (
                        <TouchableOpacity
                          key={mins}
                          style={styles.quickOption}
                          onPress={() => setCustomMinutes(String(mins))}
                        >
                          <Text style={styles.quickOptionText}>{mins}分钟</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <View style={styles.modalFooter}>
                      <TouchableOpacity
                        style={[styles.modalBtn, styles.modalCancelBtn]}
                        onPress={() => setCustomTimerModal(false)}
                      >
                        <Text style={styles.modalCancelText}>取消</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.modalBtn, styles.modalConfirmBtn]}
                        onPress={applyCustomTimer}
                      >
                        <Text style={styles.modalConfirmText}>确定</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableWithoutFeedback>
              </View>
            </KeyboardAvoidingView>
          </TouchableWithoutFeedback>
        </Modal>

        {/* Sound Selection */}
        <View style={styles.sectionHeader2}>
          <Text style={styles.sectionTitle2}>选择声音</Text>
        </View>
        
        <View style={styles.soundsGrid}>
          {BUILT_IN_SOUNDS.map((sound) => (
            <TouchableOpacity
              key={sound.id}
              style={[
                styles.soundCard,
                shadowStyle,
                selectedSound?.id === sound.id && styles.soundCardActive
              ]}
              onPress={() => playSound(sound)}
              activeOpacity={0.8}
            >
              <View style={[
                styles.soundCardInner,
                lightShadowStyle,
                selectedSound?.id === sound.id && styles.soundCardInnerActive
              ]}>
                <View style={[
                  styles.soundIconBg,
                  selectedSound?.id === sound.id && styles.soundIconBgActive
                ]}>
                  <FontAwesome6 
                    name={sound.icon as any} 
                    size={24} 
                    color={selectedSound?.id === sound.id ? '#FFFFFF' : COLORS.cutePurple} 
                  />
                </View>
                <Text style={[
                  styles.soundName,
                  selectedSound?.id === sound.id && styles.soundNameActive
                ]}>
                  {sound.name}
                </Text>
                {selectedSound?.id === sound.id && isPlaying && (
                  <View style={styles.playingIndicator}>
                    <View style={[styles.bar, styles.bar1]} />
                    <View style={[styles.bar, styles.bar2]} />
                    <View style={[styles.bar, styles.bar3]} />
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 120,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  shadowContainer: {
    marginBottom: 16,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 24,
    overflow: 'visible',
  },
  fairyGradient: {
    padding: 24,
    alignItems: 'center',
  },
  petTouchable: {
    alignItems: 'center',
  },
  fairyBody: {
    alignItems: 'center',
    position: 'relative',
  },
  hairLeft: {
    position: 'absolute',
    left: -20,
    top: -10,
  },
  hairRight: {
    position: 'absolute',
    right: -20,
    top: -10,
  },
  hairText: {
    fontSize: 24,
  },
  fairyHead: {
    alignItems: 'center',
    backgroundColor: '#FFE4E1',
    borderRadius: 50,
    width: 100,
    height: 100,
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFF0F5',
  },
  crown: {
    position: 'absolute',
    top: -30,
    fontSize: 32,
  },
  face: {
    alignItems: 'center',
  },
  eyes: {
    marginBottom: 5,
  },
  eye: {},
  eyeText: {
    fontSize: 18,
    color: '#333',
  },
  blush: {
    position: 'absolute',
    bottom: 15,
    left: -30,
  },
  blushText: {
    fontSize: 14,
    color: '#FFB6C1',
  },
  mouth: {
    fontSize: 20,
    color: '#FF6B6B',
    marginTop: 5,
  },
  bow: {
    position: 'absolute',
    top: 5,
    right: -15,
    fontSize: 20,
  },
  fairyDress: {
    alignItems: 'center',
    marginTop: -10,
  },
  dress: {
    backgroundColor: '#DDA0DD',
    borderRadius: 30,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderWidth: 2,
    borderColor: '#E6E6FA',
  },
  dressPattern: {
    fontSize: 20,
  },
  magicWand: {
    position: 'absolute',
    right: -40,
    top: 0,
  },
  magicStar: {
    fontSize: 28,
    color: '#FFD700',
  },
  speechBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 20,
    borderWidth: 2,
    borderColor: COLORS.cutePurple,
    maxWidth: 250,
  },
  speechText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    textAlign: 'center',
    fontWeight: '600',
  },
  star1: {
    position: 'absolute',
    top: 0,
    left: 0,
    fontSize: 16,
  },
  star2: {
    position: 'absolute',
    top: 10,
    right: 10,
    fontSize: 12,
  },
  star3: {
    position: 'absolute',
    bottom: 60,
    left: 5,
    fontSize: 14,
  },
  floatingHeart: {
    position: 'absolute',
    fontSize: 16,
  },
  heart1: {
    top: -20,
    right: -20,
  },
  heart2: {
    top: -10,
    left: -25,
  },
  heart3: {
    top: 20,
    right: -30,
  },
  nowPlayingGradient: {
    padding: 20,
  },
  nowPlayingContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  soundIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  nowPlayingInfo: {
    flex: 1,
  },
  nowPlayingLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 2,
  },
  nowPlayingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stopButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  timerText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 16,
    fontWeight: '600',
  },
  controlsCard: {
    padding: 20,
  },
  playButton: {
    alignSelf: 'center',
    marginBottom: 20,
  },
  playButtonGradient: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  volumeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slider: {
    flex: 1,
    marginHorizontal: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  timerOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timerButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.pressed,
  },
  timerButtonActive: {
    backgroundColor: COLORS.cutePurple,
  },
  timerText2: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  timerText2Active: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  sectionHeader2: {
    marginBottom: 16,
    marginTop: 8,
  },
  sectionTitle2: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  soundsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  soundCard: {
    width: '48%',
    marginBottom: 12,
  },
  soundCardActive: {
    transform: [{ scale: 1.02 }],
  },
  soundCardInner: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  soundCardInnerActive: {
    borderColor: COLORS.cutePurple,
    backgroundColor: '#F5F0FF',
  },
  soundIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F0E6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  soundIconBgActive: {
    backgroundColor: COLORS.cutePurple,
  },
  soundName: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  soundNameActive: {
    color: COLORS.cutePurple,
  },
  playingIndicator: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 16,
    marginTop: 8,
    gap: 3,
  },
  bar: {
    width: 4,
    backgroundColor: COLORS.cutePurple,
    borderRadius: 2,
  },
  bar1: {
    height: 8,
  },
  bar2: {
    height: 16,
  },
  bar3: {
    height: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    width: '85%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalHint: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  modalInput: {
    borderWidth: 2,
    borderColor: '#E8E8EB',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    color: COLORS.textPrimary,
    fontWeight: '600',
    backgroundColor: '#F8F8FA',
  },
  modalQuickOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
    marginBottom: 20,
  },
  quickOption: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0E6FF',
  },
  quickOptionText: {
    fontSize: 13,
    color: COLORS.cutePurple,
    fontWeight: '600',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  modalCancelBtn: {
    backgroundColor: '#F0F0F3',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  modalConfirmBtn: {
    backgroundColor: COLORS.cutePurple,
  },
  modalConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
