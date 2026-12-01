# christmas-tree 项目规范

## 项目定位与核心功能

基于 Vite + React 19 + TypeScript + Three.js + `postprocessing` + Web Audio API 构建的沉浸式 3D 圣诞树网页，支持照片拍立得挂件、内置与自定义音乐律动及高清明信片导出。

- 全屏 3D 粒子松针圣诞树，支持「聚树态 ↔ 记忆星河态」双形态切换与 3 套光影皮肤
- 树身 3D 拍立得照片挂件，支持批量上传／拖拽、双规格压缩、IndexedDB 持久化与回忆灯箱编辑
- Web Audio 内置 3 首八音盒旋律 + 本地音频上传持久化 + 三频段 FFT 实时驱动灯光律动
- 支持自定义标题与祝福语（含 URL 参数定制）及一键导出高清圣诞明信片 PNG

## 核心目录结构

```text
christmas-tree/
├── src/
│   ├── scene/           # 独立 Three.js 3D 渲染引擎、粒子/灯带/雪花/拍立得、Bloom 后处理
│   ├── audio/           # Web Audio 八音盒合成器、本地音轨播放与 AnalyserNode 频谱分析
│   ├── storage/         # IndexedDB 持久化与图片双规格压缩管线
│   ├── components/      # 首屏点亮层、顶栏/底栏浮层、回忆灯箱、照片与音乐工坊抽屉
│   ├── data/            # 光影皮肤配置、默认程序化冬日拍立得插画与内置曲谱
│   └── utils/           # 明信片 PNG 合成导出与 URL 祝福参数解析
└── docs/                # 架构与视觉设计说明
```

## 文档入口

- 项目说明与使用手册：`README.md`
- 当前进度与验证快照：`ROADMAP.md`
- 架构与渲染设计：`docs/architecture.md`

## 约定与注意事项

- 工具与风格：使用 npm 管理依赖；Three.js 渲染循环与 Web Audio 分析完全独立于 React 状态，严禁在 `requestAnimationFrame` 中触发 React 重渲染。
- 标杆与禁区：所有 3D 照片纹理须显式设置 `THREE.SRGBColorSpace` 并控制 `BloomEffect` 阈值 `> 1.0` 防止拍立得泛白；使用 `pmndrs/postprocessing` 时保持 `renderer.toneMapping = THREE.NoToneMapping`，由末尾 `ToneMappingEffect(ACES_FILMIC)` 统一色调映射。
- 常见雷区：iOS Safari 解锁 `AudioContext` 必须位于用户点击的同步回调内；同一 `<audio>` 元素只调用一次 `createMediaElementSource`；替换或删除照片时必须调用 `texture.dispose()` 与 `URL.revokeObjectURL()`。

## 项目红线

- 不依赖第三方不稳定外链图片或音频 CDN，确保离线与国内网络开箱可用。
- 不将大体积图片写入 `localStorage`，统一经压缩管线落盘 IndexedDB 并做好无痕模式内存降级。

## 常用命令与验证

安装与开发启动：

```bash
npm install
npm run dev
```

日常局部改动（定向快验）：

```bash
npx tsc --noEmit
```

跨模块核心改动或发布前（全量校验）：

```bash
npx tsc --noEmit && npm run build
```
