# 云朵健康助手 ☁️

一款可爱的健康助手 APP，包含喝水提醒和睡眠白噪音功能，陪伴你养成健康好习惯。

## 📱 功能特性

### 💧 喝水提醒
- 8 个科学饮水时间点提醒
- 每日喝水记录追踪
- 可爱的云朵精灵陪伴成长

### 🌙 睡眠助眠
- 8 种精选白噪音（雨声、海浪、森林等）
- 自定义播放时长
- 温馨助眠话语

### 🐱 精灵养成
- 云朵精灵陪伴每一天
- 完成健康任务获得经验值
- 5 个进化形态等你解锁

## 🛠️ 技术栈

| 端 | 技术 | 版本 |
|---|---|---|
| 前端 | React Native (Expo) | SDK 54 |
| 后端 | Express.js | ^4.x |
| 样式 | TailwindCSS (Uniwind) | - |
| 语言 | TypeScript | ^5.0 |

## 📁 项目结构

```
├── client/                          # 前端应用
│   ├── app/                        # Expo Router 路由
│   │   ├── _layout.tsx            # 根布局配置
│   │   └── (tabs)/                # 底部 Tab 导航
│   │       ├── _layout.tsx        # Tab 布局
│   │       ├── index.tsx          # 喝水首页
│   │       ├── sleep.tsx          # 睡眠页
│   │       └── settings.tsx        # 设置页
│   │
│   ├── screens/                    # 页面组件
│   │   ├── home/                  # 喝水提醒页
│   │   ├── sleep/                 # 睡眠助眠页
│   │   └── settings/              # 设置页
│   │
│   ├── components/                 # 可复用组件
│   │   ├── Screen.tsx            # 页面容器
│   │   └── CutePet.tsx           # 精灵组件
│   │
│   ├── contexts/                   # 状态管理
│   │   └── AuthContext.tsx
│   │
│   └── assets/                    # 静态资源
│       └── pet/                   # 精灵图片
│
├── server/                          # 后端服务
│   └── src/
│       └── index.ts               # 服务入口
│
├── package.json                     # Workspace 根配置
├── .coze                          # Coze 平台配置
└── .cozeproj/                     # 构建脚本
```

## 🚀 快速开始

### 环境要求
- Node.js ≥ 18
- pnpm ≥ 8
- Java 17 (Android 构建需要)

### 安装依赖
```bash
pnpm install
```

### 启动开发
```bash
pnpm dev
```

### 代码检查
```bash
pnpm lint:client   # 前端
pnpm lint:server   # 后端
pnpm lint:all      # 全部
```

## 📖 开发指南

### 添加新页面

1. 创建页面组件：`screens/example/index.tsx`
2. 配置路由：`app/(tabs)/example.tsx`
3. 添加 Tab 配置：更新 `app/(tabs)/_layout.tsx`

### 组件规范

- 使用 `@/` 别名代替相对路径
- 页面组件使用 `<Screen>` 容器包裹
- 使用 TailwindCSS 语法

```tsx
<View className="flex-1 bg-white dark:bg-gray-900">
  <Text className="text-lg font-bold">Hello</Text>
</View>
```

## ⚠️ 注意事项

- 禁止修改 `.coze` 和 `.cozeproj` 目录
- 前端依赖使用 `npx expo install`
- 后端依赖使用 `pnpm add`

## 📄 License

MIT
