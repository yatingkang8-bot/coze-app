import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Animated,
  Dimensions,
  Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Screen } from '@/components/Screen';
import CutePet from '@/components/CutePet';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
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
  warning: '#FDCB6E',
  error: '#FF6B6B',
  sparkle: '#FFD700',
  cutePink: '#FFB6C1',
  cutePurple: '#DDA0DD',
  cuteBlue: '#87CEEB',
  cuteYellow: '#FFD700',
};

const SETTINGS_KEY = '@water_settings';
const DRINK_LOG_KEY = '@water_log';
const PET_KEY = '@water_pet';

interface WaterLog {
  date: string;
  logs: string[];
}

interface Settings {
  wakeUpHour: number;
  wakeUpMinute: number;
  enabled: boolean;
}

interface Pet {
  level: number;
  name: string;
  mood: 'sleepy' | 'normal' | 'happy' | 'excited';
  exp: number;
}

interface DialogMessage {
  id: number;
  text: string;
  type: 'pet' | 'system';
}

const SETTINGS = {
  wakeUpHour: 7,
  wakeUpMinute: 0,
  enabled: true,
};

const DRINK_SCHEDULE = [
  { offsetMinutes: 0, label: '起床第一杯', desc: '清理肠胃、促进新陈代谢', amount: '200-300ml' },
  { offsetMinutes: 150, label: '第二杯', desc: '肠道排毒，养颜通便', amount: '200ml' },
  { offsetMinutes: 270, label: '第三杯', desc: '提神醒脑，补充水分', amount: '200-300ml' },
  { offsetMinutes: 420, label: '第四杯', desc: '促进消化、帮助减肥', amount: '200ml' },
  { offsetMinutes: 510, label: '第五杯', desc: '提神醒脑、舒缓疲劳', amount: '200-300ml' },
  { offsetMinutes: 630, label: '第六杯', desc: '缓解下午疲劳、养足气神', amount: '200-300ml' },
  { offsetMinutes: 750, label: '第七杯', desc: '加快脂肪消耗，帮助减肥', amount: '200ml' },
  { offsetMinutes: 1020, label: '第八杯', desc: '预防血稠、增进血液循环', amount: '200ml' },
];

const PET_LEVELS = [
  { level: 1, minExp: 0, size: 100, name: '小云朵', color: '#E8D5FF' },
  { level: 2, minExp: 3, size: 115, name: '云精灵', color: '#D4B8FF' },
  { level: 3, minExp: 5, size: 130, name: '星云精灵', color: '#C19BFF' },
  { level: 4, minExp: 7, size: 145, name: '云精灵王', color: '#A06FFF' },
  { level: 5, minExp: 9, size: 160, name: '梦幻精灵', color: '#8040FF' },
];

const PET_DIALOGS = {
  sleepy: [
    '唔...我好困...',
    '主人，醒醒~',
    '好口渴啊...',
  ],
  normal: [
    '加油，快给我喝水~',
    '主人，该喝水啦！',
    '咕噜咕噜~快来一杯！',
    '今天天气冷记得穿衣服哦~',
    '快给我喝水！',
    '喝口水休息一下吧~',
  ],
  happy: [
    '太棒了！继续加油！',
    '好喝！再来一杯吧~',
    '主人真棒！',
  ],
  excited: [
    '哇！主人太厉害了！',
    '我好开心！',
    '今天的任务完成啦！',
  ],
  miss: [
    '呜...错过了...',
    '下次一定要提醒我哦~',
    '没关系的，继续努力！',
  ],
  justDrank: [
    '太棒了！',
    '好喝好喝！',
    '主人真棒！',
    '继续加油哦~',
  ],
};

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

/* eslint-disable react-hooks/refs */

// 扁平化萌系风格

function formatTime(hour: number, minute: number): string {
  const h = (hour ?? 0).toString().padStart(2, '0');
  const m = (minute ?? 0).toString().padStart(2, '0');
  return `${h}:${m}`;
}

export default function HomeScreen() {
  const [settings, setSettings] = useState<Settings>(SETTINGS);
  const [completedTimes, setCompletedTimes] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [pet, setPet] = useState<Pet>({ level: 1, name: '小云朵', mood: 'sleepy', exp: 0 });
  const [currentMessage, setCurrentMessage] = useState('嗨~我是一颗小蛋蛋，快给我喝水帮我孵化吧！');
  const [isAnimating, setIsAnimating] = useState(false);
  
  const notificationReceivedListener = useRef<Notifications.EventSubscription | null>(null);
  const notificationResponseListener = useRef<Notifications.EventSubscription | null>(null);

  const getToday = useCallback(() => new Date().toISOString().split('T')[0], []);

  // 计算当前应该提醒的时间点
  const currentScheduleItem = useMemo(() => {
    const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
    
    for (let i = 0; i < DRINK_SCHEDULE.length; i++) {
      const item = DRINK_SCHEDULE[i];
      const totalMinutes = settings.wakeUpHour * 60 + settings.wakeUpMinute + item.offsetMinutes;
      
      if (currentMinutes >= totalMinutes - 15 && currentMinutes <= totalMinutes + 30) {
        return { ...item, index: i, timeStr: formatTime(
          Math.floor(totalMinutes / 60) % 24,
          totalMinutes % 60
        )};
      }
    }
    return null;
  }, [currentTime, settings]);

  const completedCount = completedTimes.length;
  const totalCount = DRINK_SCHEDULE.length;
  const progress = Math.round((completedCount / totalCount) * 100);

  // 更新精灵状态和对话
  const updatePetMood = useCallback(() => {
    
    if (completedCount === totalCount) {
      setPet(prev => ({ ...prev, mood: 'excited', exp: prev.exp + 1 }));
      setCurrentMessage(PET_DIALOGS.excited[Math.floor(Math.random() * PET_DIALOGS.excited.length)]);
    } else if (currentScheduleItem && !completedTimes.includes(currentScheduleItem.timeStr)) {
      if (currentTime.getHours() * 60 + currentTime.getMinutes() > 
          settings.wakeUpHour * 60 + settings.wakeUpMinute + currentScheduleItem.offsetMinutes + 30) {
        setPet(prev => ({ ...prev, mood: 'sleepy' }));
        setCurrentMessage(PET_DIALOGS.miss[Math.floor(Math.random() * PET_DIALOGS.miss.length)]);
      } else {
        setPet(prev => ({ ...prev, mood: 'normal' }));
        setCurrentMessage(PET_DIALOGS.normal[Math.floor(Math.random() * PET_DIALOGS.normal.length)]);
      }
    } else if (completedCount > 0) {
      setPet(prev => ({ ...prev, mood: 'happy' }));
      setCurrentMessage(PET_DIALOGS.happy[Math.floor(Math.random() * PET_DIALOGS.happy.length)]);
    }
  }, [completedCount, currentScheduleItem, completedTimes, currentTime, settings, pet.level]);

  // 检查升级
  const checkLevelUp = (completedCount: number) => {
    const newLevel = PET_LEVELS.reduce((level, l) => {
      if (completedCount >= l.minExp) return l.level;
      return level;
    }, 1);
    
    if (newLevel > pet.level) {
      const newLevelData = PET_LEVELS[Math.min(newLevel - 1, PET_LEVELS.length - 1)];
      setPet(prev => ({ ...prev, level: newLevel, name: newLevelData.name }));
      setCurrentMessage(`升级啦！我是${newLevelData.name}啦！`);
    }
  };

  // 每分钟更新时间
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // 加载数据
  useEffect(() => {
    let isMounted = true;
    
    const loadData = async () => {
      try {
        const savedSettings = await AsyncStorage.getItem(SETTINGS_KEY);
        if (savedSettings && isMounted) {
          const parsed = JSON.parse(savedSettings);
          setSettings({ ...SETTINGS, ...parsed });
        }
        
        const savedPet = await AsyncStorage.getItem(PET_KEY);
        if (savedPet && isMounted) {
          const parsedPet = JSON.parse(savedPet);
          // 根据等级更新名称，确保名称与形态一致
          const levelData = PET_LEVELS.find(l => l.level === parsedPet.level) || PET_LEVELS[0];
          setPet({ ...parsedPet, name: levelData.name });
        }
        
        const savedLog = await AsyncStorage.getItem(DRINK_LOG_KEY);
        if (savedLog && isMounted) {
          const log: WaterLog = JSON.parse(savedLog);
          if (log.date === getToday()) {
            setCompletedTimes(log.logs);
          }
        }
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadData();

    if (Platform.OS !== 'web') {
      notificationReceivedListener.current = Notifications.addNotificationReceivedListener(() => { return; });
      notificationResponseListener.current = Notifications.addNotificationResponseReceivedListener(() => { return; });
    }

    return () => {
      isMounted = false;
      if (Platform.OS !== 'web') {
        notificationReceivedListener.current?.remove();
        notificationResponseListener.current?.remove();
      }
    };
  }, [getToday]);

  // 调度通知
  useEffect(() => {
    if (!isLoading && settings.enabled) {
      scheduleAllNotifications();
    }
  }, [settings, isLoading]);

  // 更新精灵状态
  useEffect(() => {
    if (!isLoading) {
      updatePetMood();
      checkLevelUp(completedCount);
    }
  }, [currentTime, completedCount, isLoading]);

  const saveSettings = async (newSettings: Settings) => {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  };

  const savePet = async (newPet: Pet) => {
    try {
      await AsyncStorage.setItem(PET_KEY, JSON.stringify(newPet));
      setPet(newPet);
    } catch (error) {
      console.error('Error saving pet:', error);
    }
  };

  const saveLog = async (logs: string[]) => {
    try {
      const log: WaterLog = { date: getToday(), logs };
      await AsyncStorage.setItem(DRINK_LOG_KEY, JSON.stringify(log));
    } catch (error) {
      console.error('Error saving log:', error);
    }
  };

  // 请求通知权限
  const requestNotificationPermission = async (): Promise<boolean> => {
    if (Platform.OS === 'web') return false;
    
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        });
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        Alert.alert(
          '提醒权限未开启',
          '为了在喝水时间提醒您，请在系统设置中开启通知权限哦~',
          [
            { text: '取消', style: 'cancel' },
            { text: '去设置', onPress: () => {
              // 提示用户去系统设置中开启
              if (Platform.OS === 'ios') {
                Linking.openURL('app-settings:');
              } else {
                Linking.openSettings();
              }
            }},
          ]
        );
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  };

  const scheduleAllNotifications = async () => {
    if (Platform.OS === 'web') return;
    
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) return;
    
    await Notifications.cancelAllScheduledNotificationsAsync();
    
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    DRINK_SCHEDULE.forEach((schedule) => {
      const totalMinutes = settings.wakeUpHour * 60 + settings.wakeUpMinute + schedule.offsetMinutes;
      const hour = Math.floor(totalMinutes / 60) % 24;
      const minute = totalMinutes % 60;
      
      const trigger: Notifications.NotificationTriggerInput = {
        hour,
        minute,
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
      };
      
      Notifications.scheduleNotificationAsync({
        content: {
          title: `💧 喝水提醒 - ${schedule.label}`,
          body: `${schedule.desc}，建议饮水量 ${schedule.amount}`,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger,
      });
    });
  };

  // 点击精灵喝水
  const handleDrink = async () => {
    if (!currentScheduleItem) {
      Alert.alert('提示', '现在不是喝水时间哦~');
      return;
    }

    if (completedTimes.includes(currentScheduleItem.timeStr)) {
      Alert.alert('提示', '这杯水已经记录过啦~');
      return;
    }

    const newCompleted = [...completedTimes, currentScheduleItem.timeStr];
    setCompletedTimes(newCompleted);
    await saveLog(newCompleted);

    // 动画效果
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 2000);

    // 刚喝完水，弹出"太棒了"鼓励
    setCurrentMessage(PET_DIALOGS.justDrank[Math.floor(Math.random() * PET_DIALOGS.justDrank.length)]);

    // 检查是否是蛋形态需要孵化
    if (pet.level === 0) {
      // 蛋形态：完成第一次喝水后孵化
      const newLevelData = PET_LEVELS[1]; // Lv.1 小水滴
      await savePet({ ...pet, level: 1, name: newLevelData.name, exp: 1 });
      setCurrentMessage('哇！我孵化出来啦！我是小水滴！');
      Alert.alert('孵化成功！', '恭喜！你的小蛋蛋孵化成了小水滴啦！');
      return;
    }
    
    // 正常精灵升级逻辑
    const newPet = { ...pet, exp: pet.exp + 1 };
    await savePet(newPet);
    
    setCurrentMessage(PET_DIALOGS.happy[Math.floor(Math.random() * PET_DIALOGS.happy.length)]);
    
    // 检查升级
    const newLevel = PET_LEVELS.reduce((level, l) => {
      if ((newCompleted.length) >= l.minExp) return l.level;
      return level;
    }, 1);
    
    if (newLevel > pet.level) {
      const newLevelData = PET_LEVELS[Math.min(newLevel - 1, PET_LEVELS.length - 1)];
      await savePet({ ...newPet, level: newLevel, name: newLevelData.name });
      Alert.alert('升级啦！', `恭喜！你的精灵升级为 ${newLevelData.name} 啦！`);
    } else {
      Alert.alert('记录成功', `${currentScheduleItem.label} 已记录！`);
    }
  };

  const changeWakeUpTime = async (delta: number) => {
    let newHour = settings.wakeUpHour + delta;
    if (newHour < 0) newHour = 23;
    if (newHour > 23) newHour = 0;
    
    const newSettings = { ...settings, wakeUpHour: newHour };
    await saveSettings(newSettings);
    await scheduleAllNotifications();
  };

  const handleToggleReminder = async () => {
    const newEnabled = !settings.enabled;
    const newSettings = { ...settings, enabled: newEnabled };
    await saveSettings(newSettings);
    
    if (newEnabled) {
      if (Platform.OS === 'web') {
        Alert.alert('提示', '网页版暂不支持通知提醒，请在手机App中使用~');
        return;
      }
      const granted = await requestNotificationPermission();
      if (granted) {
        await scheduleAllNotifications();
      }
    } else {
      if (Platform.OS !== 'web') {
        await Notifications.cancelAllScheduledNotificationsAsync();
      }
    }
  };

  if (isLoading) {
    return (
      <Screen>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>精灵加载中...</Text>
        </View>
      </Screen>
    );
  }

  const currentLevel = PET_LEVELS[Math.min(pet.level, PET_LEVELS.length - 1)];

  return (
    <Screen>
      <ScrollView 
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.greeting}>{pet.name}</Text>
          <Text style={styles.date}>
            {currentTime.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}
          </Text>
        </View>

        {/* 精灵/蛋区域 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <LinearGradient
              colors={pet.level === 0 ? ['#FFE4EC', '#FFF0F5', '#FCE4EC'] : ['#E8D5F2', '#D4E4F7', '#F7E8E8']}
              style={styles.fairyGradient}
            >
              <TouchableOpacity 
                style={styles.petTouchable}
                onPress={handleDrink}
                activeOpacity={0.9}
              >
                {/* 统一的可爱精灵组件 */}
                <CutePet 
                  pet={pet}
                  size={200}
                  message={currentMessage}
                  showMood={pet.level === 0 ? false : true}
                />
              </TouchableOpacity>

            </LinearGradient>
          </View>
        </View>

        {/* 当前任务卡片 */}
        {currentScheduleItem && !completedTimes.includes(currentScheduleItem.timeStr) && (
          <View style={[styles.shadowContainer, shadowStyle]}>
            <View style={[styles.card, lightShadowStyle]}>
              <LinearGradient
                colors={[COLORS.primary, COLORS.primaryEnd]}
                style={styles.taskGradient}
              >
                <View style={styles.taskContent}>
                  <View style={styles.taskLeft}>
                    <Text style={styles.taskTime}>{currentScheduleItem.timeStr}</Text>
                    <Text style={styles.taskLabel}>{currentScheduleItem.label}</Text>
                    <Text style={styles.taskDesc}>{currentScheduleItem.desc}</Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.drinkButton}
                    onPress={handleDrink}
                  >
                    <FontAwesome6 name="hand-pointer" size={24} color={COLORS.primary} />
                    <Text style={styles.drinkButtonText}>喝水</Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </View>
          </View>
        )}

        {/* 进度卡片 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressTitle}>今日进度</Text>
              <Text style={styles.progressCount}>{completedCount}/{totalCount} 杯</Text>
            </View>
            
            <View style={styles.progressBar}>
              <LinearGradient
                colors={[COLORS.primary, COLORS.primaryEnd]}
                style={[styles.progressFill, { width: `${progress}%` }]}
              />
            </View>
            
            <View style={styles.progressStats}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{completedCount}</Text>
                <Text style={styles.statLabel}>已完成</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{totalCount - completedCount}</Text>
                <Text style={styles.statLabel}>待完成</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: currentLevel.color }]}>{currentLevel.name}</Text>
                <Text style={styles.statLabel}>精灵形态</Text>
              </View>
            </View>
          </View>
        </View>

        {/* 喝水时间表 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <Text style={styles.scheduleTitle}>喝水时间表</Text>
            <View style={styles.scheduleList}>
              {DRINK_SCHEDULE.map((item, index) => {
                const totalMinutes = settings.wakeUpHour * 60 + settings.wakeUpMinute + item.offsetMinutes;
                const timeStr = formatTime(Math.floor(totalMinutes / 60) % 24, totalMinutes % 60);
                const isCompleted = completedTimes.includes(timeStr);
                const isCurrent = currentScheduleItem?.index === index;
                
                return (
                  <View 
                    key={index} 
                    style={[
                      styles.scheduleItem, 
                      isCurrent && styles.scheduleItemCurrent,
                    ]}
                  >
                    <View style={styles.scheduleItemLeft}>
                      <View style={[
                        styles.scheduleCheck,
                        isCompleted && styles.scheduleCheckDone,
                      ]}>
                        {isCompleted ? (
                          <FontAwesome6 name="check" size={10} color="#FFF" />
                        ) : (
                          <FontAwesome6 name="clock" size={10} color={COLORS.textSecondary} />
                        )}
                      </View>
                      <View style={styles.scheduleItemInfo}>
                        <Text style={[
                          styles.scheduleItemTime,
                          isCompleted && styles.scheduleItemDone,
                        ]}>
                          {timeStr}
                        </Text>
                        <Text style={[
                          styles.scheduleItemLabel,
                          isCompleted && styles.scheduleItemDone,
                        ]}>
                          {item.label}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.scheduleItemRight}>
                      <Text style={[
                        styles.scheduleItemAmount,
                        isCompleted && styles.scheduleItemDone,
                      ]}>
                        {item.amount}
                      </Text>
                      <Text style={[
                        styles.scheduleItemDesc,
                        isCompleted && styles.scheduleItemDone,
                      ]}>
                        {isCompleted ? '已完成' : item.desc}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* 开启喝水提醒通知 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <TouchableOpacity 
              style={styles.notificationPermissionBtn}
              onPress={async () => {
                if (Platform.OS === 'web') {
                  Alert.alert('提示', '网页版暂不支持通知提醒，请在手机App中使用~');
                  return;
                }
                const granted = await requestNotificationPermission();
                if (granted) {
                  await scheduleAllNotifications();
                  Alert.alert('✅ 已开启', '到时间会提醒你喝水哦！');
                }
              }}
            >
              <FontAwesome6 name="bell" size={16} color="#FFF" />
              <Text style={styles.notificationPermissionText}>开启喝水提醒通知</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 起床时间设置 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <FontAwesome6 name="sun" size={18} color={COLORS.warning} />
                <Text style={styles.settingLabel}>起床时间</Text>
              </View>
              <TouchableOpacity 
                style={[styles.toggleButton, settings.enabled && styles.toggleButtonActive]}
                onPress={handleToggleReminder}
              >
                <View style={[styles.toggleDot, settings.enabled && styles.toggleDotActive]} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.timeRow}>
              <TouchableOpacity style={styles.timeButton} onPress={() => changeWakeUpTime(-1)}>
                <FontAwesome6 name="minus" size={14} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <Text style={styles.timeText}>{formatTime(settings.wakeUpHour, settings.wakeUpMinute)}</Text>
              <TouchableOpacity style={styles.timeButton} onPress={() => changeWakeUpTime(1)}>
                <FontAwesome6 name="plus" size={14} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* 设置起床提醒 */}
            {settings.enabled && (
              <TouchableOpacity 
                style={styles.notificationPermissionBtn}
                onPress={async () => {
                  if (Platform.OS === 'web') {
                    Alert.alert('提示', '网页版暂不支持通知提醒，请在手机App中使用~');
                    return;
                  }
                  const granted = await requestNotificationPermission();
                  if (granted) {
                    await scheduleAllNotifications();
                    Alert.alert('已开启', '到时间会提醒你起床哦！');
                  }
                }}
              >
                <FontAwesome6 name="alarm-clock" size={16} color="#FFF" />
                <Text style={styles.notificationPermissionText}>设置起床提醒</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* 精灵升级进度 */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.levelHeader}>
              <Text style={styles.levelTitle}>精灵成长</Text>
              <Text style={styles.levelSubtitle}>
                {pet.level === 0 ? '完成1次喝水，帮助蛋蛋孵化！' : '完成更多喝水任务，让精灵进化！'}
              </Text>
            </View>
            
            <View style={styles.levelProgress}>
              {PET_LEVELS.map((l) => {
                // 蛋形态(level 0)的解锁条件：始终解锁（已完成）
                // 其他形态：需要完成 >= minExp 杯水
                const isUnlocked = l.level === 0 ? true : completedCount >= l.minExp;
                const isCurrentLevel = pet.level === l.level;
                
                return (
                  <View key={l.level} style={styles.levelItem}>
                    <View style={[
                      styles.levelDot,
                      { backgroundColor: isUnlocked ? l.color : COLORS.pressed },
                      isCurrentLevel && styles.levelDotActive,
                    ]}>
                      <Text style={[
                        styles.levelDotText,
                        isUnlocked && { color: '#FFF' }
                      ]}>
                        {l.level === 0 ? '0' : l.level}
                      </Text>
                    </View>
                    <Text style={[
                      styles.levelName,
                      isUnlocked && { color: l.color }
                    ]}>{l.name}</Text>
                  </View>
                );
              })}
            </View>
          </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  header: {
    marginBottom: 16,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  date: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  
  // 精灵区域
  petArea: {
    alignItems: 'center',
    marginBottom: 24,
    minHeight: 320,
  },
  petTouchable: {
    alignItems: 'center',
  },
  fairyGradient: {
    padding: 24,
    alignItems: 'center',
  },
  
  // 可爱精灵样式
  fairyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  fairyBody: {
    alignItems: 'center',
    justifyContent: 'center',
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
    backgroundColor: '#FFE4E1',
    borderRadius: 100,
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFF0F5',
    shadowColor: COLORS.cutePurple,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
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
  levelBadge: {
    position: 'absolute',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  levelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFF',
  },
  
  // 新版可爱精灵样式
  newFairyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: 200,
    height: 280,
  },
  newFairyGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: '#E8D5FF',
    top: 20,
    opacity: 0.5,
  },
  newFairyBuddyLeft: {
    position: 'absolute',
    left: -15,
    top: 100,
    zIndex: -1,
  },
  newFairyBuddyBody: {
    alignItems: 'center',
  },
  newFairyBuddyEarLeft: {
    width: 6,
    height: 35,
    borderRadius: 3,
    position: 'absolute',
    left: -2,
    top: -25,
    transform: [{ rotate: '-20deg' }],
  },
  newFairyBuddyEarRight: {
    width: 6,
    height: 35,
    borderRadius: 3,
    position: 'absolute',
    right: -2,
    top: -25,
    transform: [{ rotate: '20deg' }],
  },
  newFairyBuddyMain: {
    width: 35,
    height: 40,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newFairyBuddyFace: {
    flexDirection: 'row',
    gap: 8,
  },
  newFairyBuddyEyeContainer: {
    alignItems: 'center',
  },
  newFairyBuddyEye: {
    width: 8,
    height: 8,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newFairyBuddyPupil: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  newFairyMain: {
    alignItems: 'center',
    position: 'relative',
  },
  newFairyTwinLeft: {
    position: 'absolute',
    left: 15,
    top: 10,
    borderRadius: 10,
    zIndex: -1,
  },
  newFairyTwinLeftLower: {
    position: 'absolute',
    left: 20,
    top: 40,
    borderRadius: 8,
    zIndex: -1,
  },
  newFairyTwinRight: {
    position: 'absolute',
    right: 15,
    top: 10,
    borderRadius: 10,
    zIndex: -1,
  },
  newFairyTwinRightLower: {
    position: 'absolute',
    right: 20,
    top: 40,
    borderRadius: 8,
    zIndex: -1,
  },
  newFairyTwinHighlight: {
    position: 'absolute',
    left: 4,
    top: 5,
    borderRadius: 4,
  },
  newFairyHead: {
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFE4DC',
  },
  newFairyBowMain: {
    position: 'absolute',
    top: -8,
    left: '50%',
    marginLeft: -15,
    width: 30,
    height: 20,
    zIndex: 10,
  },
  newFairyBowLeft: {
    position: 'absolute',
    left: 0,
    top: 5,
    width: 14,
    height: 14,
    borderRadius: 7,
    transform: [{ rotate: '-15deg' }],
  },
  newFairyBowRight: {
    position: 'absolute',
    right: 0,
    top: 5,
    width: 14,
    height: 14,
    borderRadius: 7,
    transform: [{ rotate: '15deg' }],
  },
  newFairyBowCenter: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -4,
    marginTop: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  newFairyBangs: {
    position: 'absolute',
    top: 8,
    width: 70,
    height: 20,
    borderRadius: 10,
  },
  newFairyFace: {
    alignItems: 'center',
    position: 'relative',
    width: '100%',
    height: '100%',
  },
  newFairyEyeContainer: {
    position: 'absolute',
    left: '15%',
  },
  newFairyEye: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  newFairyPupil: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  newFairyEyeShine1: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  newFairyEyeShine2: {
    position: 'absolute',
    bottom: 2,
    left: 2,
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  newFairyEyelid: {
    position: 'absolute',
    top: 0,
    height: 10,
    opacity: 0.7,
  },
  newFairyMouth: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newFairyMouthInner: {},
  newFairyBlushLeft: {
    position: 'absolute',
  },
  newFairyBlushRight: {
    position: 'absolute',
  },
  newFairyBody: {
    alignItems: 'center',
    position: 'relative',
  },
  newFairySkirt: {
    overflow: 'hidden',
  },
  newFairySkirtHighlight: {
    position: 'absolute',
  },
  newFairySkirtTrim: {},
  newFairyChestBow: {
    position: 'absolute',
    left: '50%',
    marginLeft: -10,
    width: 20,
    height: 14,
    zIndex: 10,
  },
  newFairyChestBowLeft: {
    position: 'absolute',
    left: 0,
    top: 3,
    width: 10,
    height: 10,
    borderRadius: 5,
    transform: [{ rotate: '-15deg' }],
  },
  newFairyChestBowRight: {
    position: 'absolute',
    right: 0,
    top: 3,
    width: 10,
    height: 10,
    borderRadius: 5,
    transform: [{ rotate: '15deg' }],
  },
  newFairyChestBowCenter: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -3,
    marginTop: -3,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  newFairyArmLeft: {
    position: 'absolute',
    left: -15,
    top: 20,
  },
  newFairyArmRight: {
    position: 'absolute',
    right: -15,
    top: 20,
  },
  newFairyLevelBadge: {
    position: 'absolute',
    bottom: 40,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  newFairyLevelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  newFairySpeechBubble: {
    position: 'absolute',
    top: -30,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  newFairySpeechText: {
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  newFairySparkles: {
    position: 'absolute',
    width: 200,
    height: 200,
    top: 30,
  },
  newFairySparkle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD700',
  },
  newFairySparkle1: {
    top: 20,
    left: 20,
  },
  newFairySparkle2: {
    top: 10,
    right: 30,
  },
  newFairySparkle3: {
    bottom: 80,
    left: 30,
  },
  newFairySparkle4: {
    bottom: 70,
    right: 20,
  },
  

  // 蛋形态样式
  eggContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  eggBody: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  eggShell: {
    backgroundColor: '#FFE4EC',
    borderRadius: 50,
    width: 100,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFF0F5',
    shadowColor: COLORS.cutePink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    overflow: 'hidden',
  },
  eggShellHatching: {
    backgroundColor: '#FFF0F8',
    borderColor: '#FFB6C1',
  },
  eggContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  eggEyes: {
    marginBottom: 5,
  },
  eggEyeText: {
    fontSize: 18,
    color: '#333',
  },
  eggBlush: {
    position: 'absolute',
    bottom: 25,
    left: -25,
  },
  eggBlushText: {
    fontSize: 12,
    color: '#FFB6C1',
  },
  crackOverlay: {
    position: 'absolute',
    top: 10,
    left: 20,
  },
  crackText: {
    fontSize: 16,
    position: 'absolute',
    top: -5,
    left: 15,
  },
  crackLine1: {
    fontSize: 20,
    color: '#FFB6C1',
    position: 'absolute',
    top: 0,
    left: 5,
    transform: [{ rotate: '-30deg' }],
  },
  crackLine2: {
    fontSize: 20,
    color: '#FFB6C1',
    position: 'absolute',
    top: 5,
    left: 20,
    transform: [{ rotate: '30deg' }],
  },
  eggDecoration: {
    position: 'absolute',
    top: 10,
    right: 10,
    fontSize: 14,
  },
  eggDecoration2: {
    position: 'absolute',
    bottom: 15,
    right: 8,
    fontSize: 12,
  },
  eggStand: {
    marginTop: -5,
  },
  eggStandText: {
    fontSize: 30,
    color: '#FFD4E8',
  },
  eggSpeechBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 20,
    borderWidth: 2,
    borderColor: COLORS.cutePink,
    maxWidth: 250,
  },
  eggSpeechText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    textAlign: 'center',
    fontWeight: '600',
  },
  eggStar1: {
    position: 'absolute',
    top: -10,
    left: -30,
    fontSize: 16,
  },
  eggStar2: {
    position: 'absolute',
    top: 0,
    right: -25,
    fontSize: 12,
  },
  eggHeart1: {
    position: 'absolute',
    top: -30,
    right: -20,
    fontSize: 16,
  },
  eggHeart2: {
    position: 'absolute',
    top: -20,
    left: -30,
    fontSize: 14,
  },
  eggHeart3: {
    position: 'absolute',
    top: 30,
    right: -35,
    fontSize: 12,
  },
  
  // 新版蛋形态样式
  newEggContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    width: 200,
    height: 280,
  },
  newEggGlow: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#FFE4EC',
    top: 30,
  },
  newEggBody: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  newEggBowContainer: {
    position: 'absolute',
    top: 15,
    zIndex: 10,
  },
  newEggBow: {
    width: 40,
    height: 25,
    borderRadius: 12,
  },
  newEggBowCenter: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -5,
    marginTop: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  newEggShell: {
    width: 120,
    height: 140,
    borderRadius: 60,
    borderBottomLeftRadius: 60,
    borderBottomRightRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  newEggHighlight: {
    position: 'absolute',
    top: 20,
    left: 20,
    width: 15,
    height: 25,
    borderRadius: 8,
  },
  newEggFace: {
    alignItems: 'center',
    position: 'relative',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
  },
  newEggEyeContainer: {
    flexDirection: 'row',
    gap: 30,
    marginTop: 20,
  },
  newEggEye: {
    width: 18,
    height: 22,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newEggPupil: {
    width: 12,
    height: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newEggEyeShine: {
    position: 'absolute',
    top: 3,
    right: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  newEggEyelid: {
    position: 'absolute',
    top: 20,
    width: 24,
    height: 12,
    borderRadius: 12,
    opacity: 0.7,
  },
  newEggMouthContainer: {
    marginTop: 5,
  },
  newEggMouth: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newEggMouthInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  newEggBlushLeft: {
    position: 'absolute',
    left: 10,
    bottom: 40,
    width: 18,
    height: 10,
    borderRadius: 5,
    opacity: 0.6,
  },
  newEggBlushRight: {
    position: 'absolute',
    right: 10,
    bottom: 40,
    width: 18,
    height: 10,
    borderRadius: 5,
    opacity: 0.6,
  },
  newEggCracks: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  newEggCrack1: {
    position: 'absolute',
    top: 20,
    left: 25,
    width: 3,
    height: 20,
    borderRadius: 2,
    transform: [{ rotate: '-15deg' }],
  },
  newEggCrack2: {
    position: 'absolute',
    top: 15,
    right: 30,
    width: 3,
    height: 15,
    borderRadius: 2,
    transform: [{ rotate: '20deg' }],
  },
  newEggCrack3: {
    position: 'absolute',
    top: 40,
    left: 60,
    width: 2,
    height: 12,
    borderRadius: 1,
    transform: [{ rotate: '-5deg' }],
  },
  newEggBottom: {
    alignItems: 'center',
    marginTop: -5,
  },
  newEggBase: {
    width: 80,
    height: 15,
    borderRadius: 10,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  newEggWingLeft: {
    position: 'absolute',
    left: 5,
    top: 60,
  },
  newEggWingRight: {
    position: 'absolute',
    right: 5,
    top: 60,
  },
  newEggWing: {
    width: 15,
    height: 30,
    borderRadius: 8,
  },
  newEggSpeechBubble: {
    position: 'absolute',
    top: -20,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  newEggSpeechText: {
    fontSize: 13,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  newEggSparkles: {
    position: 'absolute',
    width: 200,
    height: 200,
    top: 30,
  },
  newEggSparkle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD700',
  },
  newEggSparkle1: {
    top: 20,
    left: 20,
  },
  newEggSparkle2: {
    top: 10,
    right: 30,
  },
  newEggSparkle3: {
    bottom: 80,
    left: 30,
  },
  
  // 卡片样式
  shadowContainer: {
    ...shadowStyle,
    marginBottom: 16,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 24,
    padding: 20,
    ...lightShadowStyle,
  },
  
  // 任务卡片
  taskGradient: {
    borderRadius: 20,
    padding: 20,
  },
  taskContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskLeft: {
    flex: 1,
  },
  taskTime: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
  },
  taskLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginTop: 4,
  },
  taskDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 6,
  },
  drinkButton: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: 'center',
  },
  drinkButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 6,
  },
  
  // 进度卡片
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  progressCount: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  progressBar: {
    height: 10,
    backgroundColor: COLORS.pressed,
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 20,
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.pressed,
  },
  
  // 喝水时间表
  scheduleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  scheduleList: {
    gap: 8,
  },
  scheduleItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFF',
  },
  scheduleItemCurrent: {
    backgroundColor: '#F0EBFF',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  scheduleItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  scheduleCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.pressed,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  scheduleCheckDone: {
    backgroundColor: COLORS.success,
  },
  scheduleItemInfo: {
    flex: 1,
  },
  scheduleItemTime: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  scheduleItemLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scheduleItemRight: {
    alignItems: 'flex-end',
  },
  scheduleItemAmount: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  scheduleItemDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scheduleItemDone: {
    color: COLORS.placeholder,
    textDecorationLine: 'line-through',
  },

  // 设置卡片
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 10,
  },
  toggleButton: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.pressed,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleButtonActive: {
    backgroundColor: COLORS.primary,
  },
  toggleDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFF',
  },
  toggleDotActive: {
    alignSelf: 'flex-end',
  },
  notificationPermissionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    marginTop: 12,
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  notificationPermissionText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.pressed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeText: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginHorizontal: 24,
  },
  
  // 等级进度
  levelHeader: {
    marginBottom: 16,
  },
  levelTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  levelSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  levelProgress: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  levelItem: {
    alignItems: 'center',
    flex: 1,
  },
  levelDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  levelDotActive: {
    borderWidth: 3,
    borderColor: COLORS.cuteYellow,
  },
  levelDotText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  levelName: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  
  // ===== 可爱扁平化精灵样式 =====
  
  // 蛋样式 - 扁平化萌系
  eggMain: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  eggGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFE4EC',
    opacity: 0.6,
  },
  eggHighlight: {
    position: 'absolute',
    top: 15,
    left: 20,
    width: 20,
    height: 30,
    borderRadius: 10,
    opacity: 0.8,
  },
  eggBow: {
    position: 'absolute',
    top: -5,
    left: '50%',
    marginLeft: -15,
    width: 30,
    height: 20,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  eggBowLeft: {
    width: 12,
    height: 12,
    borderRadius: 6,
    position: 'absolute',
    left: 0,
  },
  eggBowRight: {
    width: 12,
    height: 12,
    borderRadius: 6,
    position: 'absolute',
    right: 0,
  },
  eggBowCenter: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eggBottom: {
    width: 90,
    height: 20,
    borderBottomLeftRadius: 45,
    borderBottomRightRadius: 45,
    marginTop: -5,
  },
  eggFace: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    position: 'relative',
  },
  eggEye: {
    position: 'absolute',
  },
  eggEyeClosed: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  eggEyeArc: {
    width: 12,
    height: 3,
    borderRadius: 2,
  },
  eggBlushLeft: {
    position: 'absolute',
    width: 10,
    height: 6,
    borderRadius: 3,
    left: 2,
  },
  eggBlushRight: {
    position: 'absolute',
    width: 10,
    height: 6,
    borderRadius: 3,
    right: 2,
  },
  eggMouth: {
    position: 'absolute',
    top: 28,
    alignItems: 'center',
  },
  eggMouthTop: {
    width: 8,
    height: 4,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  eggMouthBottom: {
    width: 8,
    height: 4,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    marginTop: -1,
  },
  eggPattern: {
    position: 'absolute',
    top: 25,
    right: 15,
    width: 15,
    height: 20,
    borderRadius: 3,
    transform: [{ rotate: '30deg' }],
    opacity: 0.5,
  },
  eggPattern2: {
    position: 'absolute',
    bottom: 25,
    left: 15,
    width: 12,
    height: 15,
    borderRadius: 3,
    transform: [{ rotate: '-20deg' }],
    opacity: 0.4,
  },
  eggWingLeft: {
    position: 'absolute',
    left: -5,
    top: 60,
  },
  eggWingRight: {
    position: 'absolute',
    right: -5,
    top: 60,
  },
  eggWing: {
    width: 20,
    height: 30,
    borderRadius: 10,
    opacity: 0.6,
  },
  
});
