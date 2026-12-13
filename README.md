# PicVault

本地 AI 图片管理系统：Electron + React + TypeScript，向量检索使用嵌入式 LanceDB，图片描述走 OpenAI 兼容的视觉模型，全程不依赖 Python，也不依赖 Docker。

## 开发

```bash
npm install
npm run dev        # 启动 Electron 开发窗口
npm run build      # 构建 main / preload / renderer
npm run dist       # 打包 Windows 安装包（electron-builder）
```

## 向量库

LanceDB 以嵌入式方式运行，无需启动任何服务。首次索引时会自动在用户数据目录下创建：

```
%APPDATA%\picvault\lancedb\
  image_captions.lance   # 描述文本向量（384 维）
  image_vectors.lance    # CLIP 图片向量（512 维）
```

## 模型

文本 / 图片向量模型支持两种来源，在 `设置 → 模型与下载` 中切换：

- **本地下载**：从 ModelScope 镜像下载到 `%APPDATA%\picvault\models\local\<模型 id>\`，之后离线运行
- **在线 API**：每个模型单独配置服务地址、API Key、模型名与向量维度（Key 加密保存）

本地方案按设备提供不同精度：CPU 版为 q8（`model_quantized.onnx`），GPU 版为 fp16（`model_fp16.onnx`）。检测到 NVIDIA 显卡时「自动」默认使用 GPU（onnxruntime DirectML / CUDA，不可用时自动回退 CPU）。

默认模型：`multilingual-MiniLM-L12-v2`（384 维）+ `CLIP ViT-B/32`（512 维）；备选 BGE-small-zh、multilingual-e5-small、CLIP ViT-B/16。切换模型或维度后，必须点击「重建向量索引」。

**图像描述模型**同样支持本地/在线切换：本地可选 `SmolVLM-256M-Instruct`（约 490MB，速度快，中文能力有限）或 `Qwen2-VL-2B-Instruct`（约 4.7GB，中文描述效果好）；在线则使用「AI 与模型」页的 OpenAI 兼容视觉接口。

人脸模型随应用内置（face-api + tfjs WASM，CPU 运行），无需下载。

需要批量补建索引时可以用无窗口模式（Git Bash）：

```bash
PICVAULT_HEADLESS_INDEX=1 ./node_modules/electron/dist/electron.exe .
```

## 目录

```
src/main/          主进程（窗口、IPC、后续的数据与 RAG 服务）
src/preload/       contextBridge 暴露的 typed API
src/renderer/      React 界面（侧栏 / 图墙 / 设置面板）
```

## 当前进度

- [x] 阶段 0：Electron + Vite + React + Tailwind 骨架，无边框窗口，原生窗口控制
- [x] 阶段 1：整体 UI（侧栏、顶栏、瀑布流/网格/列表、设置面板 6 个标签页）
- [x] 阶段 2：设置持久化 + API Key 用 safeStorage 加密存储
- [x] 阶段 3：图片导入（sha256 去重、缩略图、自定义协议）、SQLite 元数据、图墙、收藏、查看器
- [x] 阶段 4：RAG 服务移植（LanceDB 表、MiniLM/CLIP ONNX 向量、文字搜图/以图搜图、补建索引）
- [x] 阶段 5：AI 描述流水线（OpenAI 兼容视觉模型、失败可重试、导入后自动触发）
- [x] 阶段 6：人脸库（右侧面板录入姓名/描述，face-api + tfjs WASM，本地识别），生成描述时自动带上已录入人物姓名
- [x] 阶段 7：相册与标签（新建/重命名/删除相册、批量移动、标签创建与批量添加、侧栏计数与筛选）
- [x] 阶段 8：模型管理（每模型本地/在线、ModelScope 下载、CPU/GPU 变体、GPU 自动检测）
- [x] 阶段 9：导出 CSV/JSON、导入/缓存/向量库目录选择、打开数据目录
- [x] 阶段 10：全局快捷键（搜索/新建相册/批量移动/切换视图/预览/删除/导入/设置）与设置内自定义改键
- [x] 阶段 11：Windows 打包（NSIS 安装包，`release/PicVault Setup 0.1.0.exe`）；打包自检通过（人脸 WASM、LanceDB、本地向量模型）

