import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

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
};

const SETTINGS_KEY = '@water_settings';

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

interface SettingItemProps {
  icon: string;
  iconColor?: string;
  title: string;
  subtitle?: string;
  rightElement?: React.ReactNode;
  onPress?: () => void;
}

function SettingItem({ icon, iconColor = COLORS.primary, title, subtitle, rightElement, onPress }: SettingItemProps) {
  const content = (
    <View style={styles.settingItem}>
      <View style={[styles.iconContainer, { backgroundColor: `${iconColor}20` }]}>
        <FontAwesome6 name={icon as any} size={20} color={iconColor} />
      </View>
      <View style={styles.settingInfo}>
        <Text style={styles.settingTitle}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      {rightElement || (onPress && <FontAwesome6 name="chevron-right" size={16} color={COLORS.placeholder} />)}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
}

export default function SettingsScreen() {
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [appVersion] = useState('1.0.0');

  const loadSettings = async () => {
    try {
      const saved = await AsyncStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const settings = JSON.parse(saved);
        setNotificationsEnabled(settings.enabled ?? true);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleToggleNotifications = async (value: boolean) => {
    try {
      const saved = await AsyncStorage.getItem(SETTINGS_KEY);
      const currentSettings = saved ? JSON.parse(saved) : {};
      const newSettings = { ...currentSettings, enabled: value };
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));
      setNotificationsEnabled(value);

      if (!value) {
        await Notifications.cancelAllScheduledNotificationsAsync();
      }
    } catch (error) {
      console.error('Error toggling notifications:', error);
    }

    if (value) {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('提示', '请在系统设置中开启通知权限');
        setNotificationsEnabled(false);
      }
    }
  };

  const handleClearData = () => {
    Alert.alert(
      '清除数据',
      '确定要清除所有饮水记录吗？此操作不可恢复。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确定',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('@drink_log');
            await AsyncStorage.removeItem('@sleep_settings');
            Alert.alert('成功', '数据已清除');
          },
        },
      ]
    );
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
          <Text style={styles.title}>设置</Text>
          <Text style={styles.subtitle}>个性化你的健康助手</Text>
        </View>

        {/* Water Reminder Settings */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.sectionHeader}>
              <FontAwesome6 name="bell" size={20} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>喝水提醒</Text>
            </View>

            <SettingItem
              icon="clock"
              title="提醒开关"
              subtitle={notificationsEnabled ? '已开启' : '已关闭'}
              rightElement={
                <Switch
                  value={notificationsEnabled}
                  onValueChange={handleToggleNotifications}
                  trackColor={{ false: COLORS.pressed, true: COLORS.primary }}
                  thumbColor="#FFFFFF"
                />
              }
            />

            <View style={styles.divider} />

            <SettingItem
              icon="sun"
              title="起床时间设置"
              subtitle="在喝水页面直接调整"
              rightElement={
                <Text style={styles.settingValue}>点击调整</Text>
              }
            />
          </View>
        </View>

        {/* Sleep Settings */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.sectionHeader}>
              <FontAwesome6 name="moon" size={20} color={COLORS.secondary} />
              <Text style={styles.sectionTitle}>助眠设置</Text>
            </View>

            <SettingItem
              icon="clock"
              title="默认定时"
              subtitle="白噪音播放时长"
              rightElement={
                <Text style={styles.settingValue}>30 分钟</Text>
              }
            />

            <View style={styles.divider} />

            <SettingItem
              icon="volume-high"
              title="默认音量"
              subtitle="白噪音播放音量"
              rightElement={
                <Text style={styles.settingValue}>70%</Text>
              }
            />
          </View>
        </View>

        {/* Data Management */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.sectionHeader}>
              <FontAwesome6 name="database" size={20} color={COLORS.success} />
              <Text style={styles.sectionTitle}>数据管理</Text>
            </View>

            <SettingItem
              icon="trash-alt"
              iconColor={COLORS.warning}
              title="清除数据"
              subtitle="清除所有饮水记录"
              onPress={handleClearData}
            />
          </View>
        </View>

        {/* About */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <View style={styles.sectionHeader}>
              <FontAwesome6 name="info" size={20} color={COLORS.textSecondary} />
              <Text style={styles.sectionTitle}>关于</Text>
            </View>

            <SettingItem
              icon="tag"
              title="版本号"
              rightElement={
                <Text style={styles.settingValue}>v{appVersion}</Text>
              }
            />

            <View style={styles.divider} />

            <SettingItem
              icon="heart"
              title="关于我们"
              subtitle="让健康生活更简单"
              onPress={() => Alert.alert('健康助手', '版本 1.0.0\n\n一款帮助你养成健康习惯的应用。')}
            />
          </View>
        </View>

        {/* Tips */}
        <View style={[styles.shadowContainer, shadowStyle]}>
          <View style={[styles.card, lightShadowStyle]}>
            <LinearGradient
              colors={['rgba(108,99,255,0.08)', 'rgba(137,107,255,0.05)']}
              style={styles.tipsGradient}
            >
              <View style={styles.tipsContent}>
                <FontAwesome6 name="lightbulb" size={24} color={COLORS.primary} />
                <View style={styles.tipsText}>
                  <Text style={styles.tipsTitle}>健康小贴士</Text>
                  <Text style={styles.tipsDesc}>
                    成人每日建议饮水8杯，约2升。睡前听白噪音可以帮助放松，提高睡眠质量。
                  </Text>
                </View>
              </View>
            </LinearGradient>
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
    padding: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginLeft: 10,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  settingSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  settingValue: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.05)',
    marginVertical: 12,
    marginLeft: 52,
  },
  tipsGradient: {
    borderRadius: 16,
    padding: 16,
  },
  tipsContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tipsText: {
    flex: 1,
    marginLeft: 12,
  },
  tipsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  tipsDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});
