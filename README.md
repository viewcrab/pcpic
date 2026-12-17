# PicVault

**在本机用 AI 管理本地图片的桌面应用**：图片、缩略图、元数据、人脸特征和向量索引全部保存在你的电脑上。AI 会自动为每张图片生成中文描述、识别人脸，并支持用一句自然语言或一张图片检索整个图库。

模型怎么跑由你决定：

- **只用本地模型**：下载轻量模型到本机，断网也能用，图片不出电脑；
- **CPU / GPU 自选**：默认自动检测，有 NVIDIA 显卡时走 GPU（fp16），没有就走 CPU（q8 / q4 量化版）；
- **接入在线模型**：配置任意 OpenAI 兼容服务，获得更好的描述质量；
- **部署自己的服务**：把 vLLM / Ollama / LM Studio / Xinference 等部署在本地或内网，填上地址和 Key 即可，数据仍然只在自己的环境里流转。

全程不需要 Python、不需要 Docker、不需要单独启动数据库服务——Electron + React + TypeScript，向量检索使用嵌入式 LanceDB。

---

## 目录

- [它能做什么](#它能做什么)
- [隐私边界：数据什么时候会离开本机](#隐私边界数据什么时候会离开本机)
- [整体工作原理](#整体工作原理)
- [模型与设备选择](#模型与设备选择)
- [三种典型使用方式](#三种典型使用方式)
- [快速开始](#快速开始)
- [数据存放位置](#数据存放位置)
- [目录结构](#目录结构)
- [开发与测试](#开发与测试)
- [当前进度与限制](#当前进度与限制)
- [License](#license)

---

## 它能做什么

| 能力 | 说明 |
| --- | --- |
| 本地图库 | 导入文件或整个文件夹，支持 jpg / jpeg / png / webp / gif / bmp / tif / tiff / avif，单文件上限 120 MB |
| 去重导入 | 按文件内容 SHA-256 计算 ID，同一张图只入库一次；原图复制进应用数据目录，导入源文件可保留 |
| 缩略图 | `sharp` 生成 WebP 缩略图，支持网格 / 列表 / 瀑布流三种视图和图片查看器（缩放、拖拽平移） |
| AI 描述 | 为每张图生成一句中文描述（物体、场景、颜色、时间、人数、拍摄角度等），导入后自动排队处理 |
| 文字搜图 | 把图库中的描述文本向量化，用自然语言检索，例如「黄昏的城市天际线」 |
| 以图搜图 | CLIP 图片向量检索相似图片，可以直接拖入一张图、选择文件，或从库内某张图发起 |
| 人脸库 | 录入人物姓名/描述后，生成描述时会自动识别人脸并追加「画面中有：某某」，全部本地推理 |
| 收藏 / 最近 | 收藏、7 天内导入的「最近」视图（单次最多加载 500 张） |
| 安全存储 | 在线模型的 API Key 使用 Electron `safeStorage` 加密后写入 `settings.json`，明文不落盘 |

> 相册、标签、导出等功能已在数据库/界面中预留，但尚未接入完整数据流，目前以「所有图片 / 收藏 / 最近 / 人物」为主要入口。

## 隐私边界：数据什么时候会离开本机

默认情况下，导入、缩略图、人脸识别、向量计算和检索都在本机完成。只有当你主动选择在线模型时，才会发生网络上传。初始配置里文本/图片向量使用本地模型，图像描述指向在线接口（未填写 API Key 时不会发起请求）；把描述来源改为「本地模型」并下载视觉模型，即可完全离线。

| 场景 | 离开本机的内容 | 发送到 |
| --- | --- | --- |
| 本地向量模型（默认） | 无 | — |
| 本地面部识别 | 无 | — |
| 本地视觉模型生成描述 | 无 | — |
| 在线生成描述 | 压缩到 1280px 的 JPEG + 提示词 | 你配置的 OpenAI 兼容视觉服务 |
| 在线文本向量 | 查询文字 / 待索引的图片描述 | 你配置的 `/embeddings` 服务 |
| 在线图片向量 | 压缩到 512px 的 JPEG（data URL） | 你配置的 `/embeddings` 服务 |
| 从 ModelScope 下载模型 | 仅模型文件请求（不含图片） | modelscope.cn |

- 应用没有内置遥测、账号体系或云端同步；图库数据不会上传到项目维护方。
- API Key 在内存中以密文形式保存，写入设置文件时同样只有密文（`safeStorage` 不可用的极端环境会退回可逆编码并在日志中告警）。
- 想彻底离线：把「文本向量」「图片向量」「图像描述」全部切换为本地模型，并提前下载对应版本即可。
- 删除图片时可选两种模式：`remove` 只移出图库、保留库内原图；`purge` 连同导入源文件一起删除。

## 整体工作原理

```
选择文件/文件夹
      │
      ▼
读取文件 → SHA-256 去重 → 原图写入 userData/images
      │                      └→ sharp 生成 WebP 缩略图 → userData/thumbs
      ▼
SQLite 元数据（node:sqlite，内置模块）
      │
      ▼
AI 描述流水线
  ├─ 本地视觉语言模型（SmolVLM / Qwen2-VL，transformers.js + ONNX）
  │    或 在线 OpenAI 兼容视觉接口
  └─ 可选：人脸检测 + 人脸库比对，把已知人物姓名追加进描述
      │
      ▼
向量索引（后台队列，逐张处理、失败可重试）
  ├─ 描述文本 → 文本向量表 image_captions
  └─ 原图     → CLIP 图片向量表 image_vectors
      │
      ▼
LanceDB 嵌入式向量库（本地目录，无需服务进程）
      │
      ├─ 文字搜图：查询文本向量 → 余弦检索描述向量
      └─ 以图搜图：图片向量   → 余弦检索图片向量
```

几个实现要点：

- **两套向量各司其职**：文字搜图检索的是「AI 描述的向量」，不是 CLIP 文本塔；以图搜图检索的是 CLIP 视觉向量。两套向量维度可以不同，各自独立建表。
- **索引是增量的**：`images` 表用 `image_indexed` / `text_indexed` 标记是否已入向量库，启动后自动补跑；单张失败只记失败数，不置标记，下次继续。
- **描述失败不阻断入库**：`ai_state` 记录 `pending / done / failed`，错误写进 `caption_error`，可以随时重试补跑。
- **换模型必须重建索引**：向量维度保存在 `picvault-dims.json`，维度不一致会直接拒绝检索并提示重建；「重建向量索引」会删表、重置标记后全量重算。
- **主进程负责重活**：图片、数据库、模型、人脸、向量都在 Electron 主进程；渲染进程只通过 `contextBridge` 暴露的类型化 API 通信，`nodeIntegration` 关闭、`contextIsolation` 开启。
- **自定义协议**：界面通过 `picvault://thumb/<id>`、`picvault://full/<id>`、`picvault://person/<id>` 读取本地文件，避免把绝对路径暴露给页面。

## 模型与设备选择

### CPU 还是 GPU

在「设置 → 模型与下载 → 运行设备」中可选 `自动 / CPU / GPU`：

- **自动**：检测到 NVIDIA 显卡时使用 GPU 版模型，否则使用 CPU 版。
- **CPU**：使用量化模型（文本/图片向量为 q8，Qwen2-VL 为 q4），内存占用小、兼容性最好。
- **GPU**：使用 fp16 模型；Windows 上依次尝试 DirectML → CUDA → CPU，其他平台依次尝试 CUDA → DirectML → CPU，GPU 不可用时自动回退 CPU 并在日志中说明。

本地模型的权重不随安装包分发：首次使用时从 ModelScope 下载到 `%APPDATA%\picvault\models\local\<模型 id>\`，之后完全离线加载。CPU 版与 GPU 版是两套文件，切换设备后需要下载对应版本。

### 内置模型清单

| 用途 | 模型 | 维度 | CPU 版体积 | GPU 版体积 | 备注 |
| --- | --- | --- | --- | --- | --- |
| 文本向量 | `multilingual-MiniLM-L12-v2` | 384 | 约 120 MB | 约 470 MB | 默认，CPU 友好，中英文通用 |
| 文本向量 | `bge-small-zh-v1.5` | 512 | 约 100 MB | 约 380 MB | 中文语义检索更强 |
| 文本向量 | `multilingual-e5-small` | 384 | 约 120 MB | 约 470 MB | 轻量多语言 |
| 图片向量 | `CLIP ViT-B/32` | 512 | 约 90 MB | 约 350 MB | 默认，以图搜图 |
| 图片向量 | `CLIP ViT-B/16` | 512 | 约 170 MB | 约 650 MB | 精度更高，速度略慢 |
| 图像描述 | `SmolVLM-256M-Instruct` | — | 约 250 MB | 约 490 MB | 小、快，中文能力有限 |
| 图像描述 | `Qwen2-VL-2B-Instruct` | — | 约 4.3 GB | 约 4.7 GB | 中文描述效果好，较慢、占内存 |

三类模型（文本向量 / 图片向量 / 图像描述）各自可以独立选择「本地下载」或「在线 API」。

### 在线 / 自建服务

在线接口统一走 OpenAI 兼容协议：

- **图像描述**：`chat/completions`，消息里带 `image_url`（data URL）；
- **文本向量**：`embeddings`，输入为文本；
- **图片向量**：`embeddings`，输入为图片 data URL——需要服务端支持图片输入，普通纯文本 embedding 服务不满足这一项。

因此你可以：

- 用 OpenAI、DeepSeek 等云服务；
- 在自己的机器或内网部署 vLLM、Ollama、LM Studio、Xinference、one-api 等网关，把 Base URL 指向局域网地址，图片和描述只在内网流转；
- 为每个角色单独配置服务地址、API Key、模型名和向量维度；「测试连接」会请求 `/models` 检查可达性与鉴权。

## 三种典型使用方式

**1. 完全离线（最注重隐私）**

下载文本向量、图片向量、图像描述的 CPU 版本 → 三个来源都选「本地模型」→ 之后断网也能导入、描述、索引、搜索。代价是本地视觉模型速度较慢，Qwen2-VL 对内存要求较高。

**2. 本地检索 + 在线描述（默认倾向）**

向量模型用本地小模型（快、免费），图像描述调用在线视觉 API（中文质量更好）。只有生成描述时会上传一张压缩后的图片；如果你在意隐私，可把描述也换成本地模型。

**3. 自建服务**

把视觉模型和 embedding 服务部署在自己的服务器/内网，配置 Base URL 与 Key。适合团队共享一台推理机，或希望统一管理模型的场景；所有请求仍只发往你自己的地址。

> 注意：在线模式首次使用需要先在「AI 与模型」里填写 API Key；本地模式首次使用需要先在「模型与下载」里下载对应设备版本。切换任何向量模型或维度后，都要点一次「重建向量索引」，否则旧索引维度不匹配会被拒绝。

## 快速开始

环境要求：

- Node.js 22 及以上（应用使用内置 `node:sqlite`，无需额外安装数据库）
- npm 或 pnpm
- 开发与打包以 Windows 为主（`npm run dist` 生成 NSIS 安装包）；Linux/macOS 可运行开发模式，但打包配置目前只针对 Windows

```bash
npm install
npm run dev        # 启动 Electron 开发窗口
npm run build      # 构建 main / preload / renderer
npm run typecheck  # TypeScript 类型检查
npm run dist       # 构建并打包 Windows 安装包到 release/
```

首次启动后的建议顺序：

1. 打开「设置 → 模型与下载」，确认运行设备（自动 / CPU / GPU）；
2. 下载文本向量、图片向量模型；若想离线描述，再下载一个视觉语言模型；
3. 在「AI 与模型」里决定描述来源：本地模型，或填写在线服务的 Base URL / API Key / 模型名；
4. 导入图片，等待描述与向量后台任务完成；
5. 用顶部搜索框输入中文描述，或把图片拖进搜索框做以图搜图。

## 数据存放位置

默认全部位于 Electron 的 `userData` 目录（Windows 为 `%APPDATA%\picvault\`）：

```
%APPDATA%\picvault\
  picvault.db                  # SQLite：图片、相册、标签、人物、人脸特征
  settings.json                # 应用设置（API Key 只保存密文）
  images\<sha256>.<ext>        # 去重后的原图副本
  thumbs\<sha256>.webp         # 缩略图
  persons\<uuid>.jpg           # 人物头像
  models\local\<模型 id>\      # 下载的 ONNX 模型与 tokenizer
  lancedb\
    image_captions.lance       # 描述文本向量
    image_vectors.lance        # CLIP 图片向量
    picvault-dims.json         # 当前向量维度，用于一致性校验
```

- 人脸模型（SSD MobileNet + FaceNet 128 维描述子）随 `@vladmandic/face-api` 依赖内置，使用 tfjs WASM 在 CPU 运行，不需要联网下载。
- 向量库路径保存在设置中，默认 `userData/lancedb`；更换目录后需要重建索引（界面上的路径更改入口目前尚未接入选择器）。

## 目录结构

```
src/main/                  Electron 主进程
  index.ts                 窗口、IPC 注册、picvault:// 协议、启动任务
  db.ts                    node:sqlite 表结构与迁移
  images.ts                导入、SHA-256 去重、缩略图、列表、收藏、删除
  settings.ts              设置持久化、safeStorage 加解密、GPU 检测
  models/manager.ts        ModelScope 模型下载与完整性检查
  ai/
    captions.ts            描述入口（本地 / 在线）
    localVlm.ts            本地视觉语言模型推理
    captionQueue.ts        描述任务队列（失败可重试）
  rag/
    embeddings.ts          文本 / 图片向量（本地 ONNX 或在线 API）
    vectordb.ts            LanceDB 表、增删改查、维度校验
    indexQueue.ts          增量索引与全量重建
    search.ts              文字搜图 / 以图搜图与分数归一化
  face/
    engine.ts              face-api + tfjs WASM 检测与特征
    persons.ts             人物录入、头像、姓名匹配
src/preload/index.ts       contextBridge 暴露的 typed API
src/shared/                主进程 / 渲染进程共享的类型与模型目录
src/renderer/              React 界面（侧栏、顶栏、图墙、设置、查看器、人脸面板）
scripts/                   开发期验证脚本（向量、LanceDB、人脸、样例图）
sample-images/             8 张合成样例图，用于本地验证检索效果
```

## 开发与测试

`scripts/` 下是开发期的探针脚本，直接用 Node 运行，验证底层能力而不启动完整应用：

```bash
node scripts/test-lance.mjs      # LanceDB 建表 / 余弦检索 / 删除
node scripts/test-embed.mjs      # 文本 / CLIP 向量维度验证
node scripts/test-face.mjs       # 人脸检测与描述子
node scripts/test-rag-e2e.mjs    # 端到端：描述向量 + CLIP 向量检索
node scripts/make-samples.mjs    # 重新生成 sample-images
```

> 这些脚本中的模型缓存目录、样例图片路径等是作者本机的绝对路径，运行前请按需修改，属于开发工具而非应用功能。

无窗口批量补建索引（Git Bash）：

```bash
PICVAULT_HEADLESS_INDEX=1 ./node_modules/electron/dist/electron.exe .
```

其他调试开关：

- `PICVAULT_TEST_KEY=1`：验证 `safeStorage` 加密 Key 能否异步解密；
- `PICVAULT_CAPTURE=<png 路径>`：启动后截图并退出，用于界面自检。

### IPC 边界

<<<<<<< HEAD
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
=======
渲染进程只能调用 `src/preload/index.ts` 暴露的 `window.api`，对应 `src/shared/api.ts` 的 `PicVaultApi`。新增能力时按「shared 类型 → 主进程 handler → preload 转发 → renderer 调用」的顺序补齐，避免在页面里直接访问 Node。
>>>>>>> a6c960c1d01179aac9c812cc04f3779a01c6700a

## 当前进度与限制

- [x] 阶段 0：Electron + Vite + React + Tailwind 骨架，无边框窗口
- [x] 阶段 1：整体 UI（侧栏、顶栏、瀑布流/网格/列表、设置面板 7 个标签页）
- [x] 阶段 2：设置持久化 + API Key 用 `safeStorage` 加密存储
- [x] 阶段 3：图片导入（SHA-256 去重、缩略图、自定义协议）、SQLite 元数据、图墙、收藏、查看器
- [x] 阶段 4：RAG（LanceDB 表、MiniLM/CLIP ONNX 向量、文字搜图/以图搜图、补建索引）
- [x] 阶段 5：AI 描述流水线（OpenAI 兼容视觉模型、本地 VLM、失败重试、导入后自动触发）
- [x] 阶段 6：人脸库（录入姓名/描述，face-api + tfjs WASM 本地识别，描述自动追加人物姓名）

已知限制：

- 相册与标签目前是界面占位，尚未实现完整的增删改与图片归类；
- 导出、缓存目录选择等设置项尚未接入真实数据流；
- 文字搜图的效果取决于 AI 描述质量；本地小模型的中文描述能力有限；
- 图片向量在线接口要求服务端支持以图片作为 embedding 输入，并非所有 OpenAI 兼容服务都支持；
- 每页最多加载 500 张图片，超大图库的虚拟滚动尚未实现；
- 人脸录入目前一次一张正脸照、一个人物一条特征，尚无多人多姿态合并。

## License

MIT
