# christmas-tree 架构与渲染设计

## 模块分层

1. **存储层（`src/storage/`）**：封装 IndexedDB（`photos` 与 `tracks` 对象仓库）及基于 `createImageBitmap` + Canvas 的双规格图片压缩（挂件缩略图 `512px` 与灯箱高清图 `<= 1600px`），并在无痕模式或配额受限时自动降级为内存存储。
2. **音频引擎（`src/audio/`）**：管理单一 `AudioContext` 与复用的 `<audio>` 元素，提供 3 首内置 Web Audio 钢片琴／八音盒旋律与本地音频播放，经由 `AnalyserNode` 每帧零 GC 输出 `{ bass, mid, treble, energy, beatPulse }` 供 3D 场景读取。
3. **3D 渲染引擎（`src/scene/`）**：纯 TypeScript Three.js 模块，负责 7 层粒子松针树体、螺旋金尘、InstancedMesh 挂球与 HDR 灯珠、树顶八芒星、GPU 飘雪、3D 拍立得挂件与 `pmndrs/postprocessing` 选择性 Bloom 管线；提供聚树态 ↔ 星河态平滑形变、防误触射线拾取、相机飞镜与完整 `dispose()` 资源回收。
4. **交互界面层（`src/components/`）**：轻透全屏浮层，包括首屏点亮仪式、单行无边框顶栏、底部指挥胶囊、高清拍立得回忆灯箱与右侧工坊抽屉。

## 关键渲染约定

- **选择性辉光防泛白**：`BloomEffect` 设置 `mipmapBlur: true`、`luminanceThreshold: 1.05`；拍立得材质使用 `THREE.SRGBColorSpace` 保持在 `[0, 1]` 范围，仅灯珠、树顶星与金尘设置 `toneMapped: false` 进入 HDR 发光区间。
- **单一色调映射**：`WebGLRenderer.toneMapping = THREE.NoToneMapping`，统一交由 `EffectPass` 末端的 `ToneMappingEffect(ToneMappingMode.ACES_FILMIC)` 处理。
- **帧率与生命周期**：像素比封顶 `Math.min(window.devicePixelRatio, 2)`，切后台暂停渲染并钳制 `dt <= 0.05`，画布设置 `touch-action: none`。
