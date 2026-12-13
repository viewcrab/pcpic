export type ModelRole = 'text' | 'image' | 'vision'
export type ModelDeviceSetting = 'auto' | 'cpu' | 'gpu'
export type EffectiveDevice = 'cpu' | 'gpu'

export interface CatalogModel {
  id: string
  role: ModelRole
  label: string
  summary: string
  repo: string
  /** 向量模型维度；视觉语言模型为 0 */
  dim: number
  sizeHint: string
  baseFiles: string[]
  cpuFiles: string[]
  gpuFiles: string[]
  cpuDtype: 'q8' | 'q4'
}

export const MODEL_CATALOG: CatalogModel[] = [
  {
    id: 'text-minilm-multilingual',
    role: 'text',
    label: 'multilingual-MiniLM-L12-v2',
    summary: '默认 · CPU 友好 · 中英文通用',
    repo: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
    dim: 384,
    sizeHint: 'CPU 版约 120 MB / GPU 版约 470 MB',
    baseFiles: [
      'config.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'special_tokens_map.json'
    ],
    cpuFiles: ['onnx/model_quantized.onnx'],
    gpuFiles: ['onnx/model_fp16.onnx'],
    cpuDtype: 'q8'
  },
  {
    id: 'text-bge-small-zh',
    role: 'text',
    label: 'bge-small-zh-v1.5',
    summary: '中文语义检索更强 · 512 维',
    repo: 'Xenova/bge-small-zh-v1.5',
    dim: 512,
    sizeHint: 'CPU 版约 100 MB / GPU 版约 380 MB',
    baseFiles: [
      'config.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'special_tokens_map.json',
      'vocab.txt'
    ],
    cpuFiles: ['onnx/model_quantized.onnx'],
    gpuFiles: ['onnx/model_fp16.onnx'],
    cpuDtype: 'q8'
  },
  {
    id: 'text-e5-small',
    role: 'text',
    label: 'multilingual-e5-small',
    summary: '轻量多语言 · 384 维',
    repo: 'Xenova/multilingual-e5-small',
    dim: 384,
    sizeHint: 'CPU 版约 120 MB / GPU 版约 470 MB',
    baseFiles: [
      'config.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'special_tokens_map.json',
      'sentencepiece.bpe.model'
    ],
    cpuFiles: ['onnx/model_quantized.onnx'],
    gpuFiles: ['onnx/model_fp16.onnx'],
    cpuDtype: 'q8'
  },
  {
    id: 'image-clip-b32',
    role: 'image',
    label: 'CLIP ViT-B/32',
    summary: '默认 · 以图搜图 · 512 维',
    repo: 'Xenova/clip-vit-base-patch32',
    dim: 512,
    sizeHint: 'CPU 版约 90 MB / GPU 版约 350 MB',
    baseFiles: [
      'config.json',
      'preprocessor_config.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'special_tokens_map.json',
      'vocab.json',
      'merges.txt'
    ],
    cpuFiles: ['onnx/vision_model_quantized.onnx'],
    gpuFiles: ['onnx/vision_model_fp16.onnx'],
    cpuDtype: 'q8'
  },
  {
    id: 'image-clip-b16',
    role: 'image',
    label: 'CLIP ViT-B/16',
    summary: '精度更高 · 速度略慢 · 512 维',
    repo: 'Xenova/clip-vit-base-patch16',
    dim: 512,
    sizeHint: 'CPU 版约 170 MB / GPU 版约 650 MB',
    baseFiles: [
      'config.json',
      'preprocessor_config.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'special_tokens_map.json',
      'vocab.json',
      'merges.txt'
    ],
    cpuFiles: ['onnx/vision_model_quantized.onnx'],
    gpuFiles: ['onnx/vision_model_fp16.onnx'],
    cpuDtype: 'q8'
  },
  {
    id: 'vlm-smolvlm-256m',
    role: 'vision',
    label: 'SmolVLM-256M-Instruct',
    summary: '轻量快速 · 约 250MB · 中文能力有限',
    repo: 'HuggingFaceTB/SmolVLM-256M-Instruct',
    dim: 0,
    sizeHint: 'CPU 版约 250 MB / GPU 版约 490 MB',
    baseFiles: [
      'added_tokens.json',
      'chat_template.json',
      'config.json',
      'generation_config.json',
      'merges.txt',
      'preprocessor_config.json',
      'processor_config.json',
      'special_tokens_map.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'vocab.json'
    ],
    cpuFiles: [
      'onnx/decoder_model_merged_quantized.onnx',
      'onnx/embed_tokens_quantized.onnx',
      'onnx/vision_encoder_quantized.onnx'
    ],
    gpuFiles: [
      'onnx/decoder_model_merged_fp16.onnx',
      'onnx/embed_tokens_fp16.onnx',
      'onnx/vision_encoder_fp16.onnx'
    ],
    cpuDtype: 'q8'
  },
  {
    id: 'vlm-qwen2vl-2b',
    role: 'vision',
    label: 'Qwen2-VL-2B-Instruct',
    summary: '中文描述效果更好 · 模型较大 · 推理较慢',
    repo: 'onnx-community/Qwen2-VL-2B-Instruct',
    dim: 0,
    sizeHint: 'CPU 版约 4.3 GB / GPU 版约 4.7 GB',
    baseFiles: [
      'config.json',
      'generation_config.json',
      'preprocessor_config.json',
      'tokenizer.json',
      'tokenizer_config.json',
      'vocab.json',
      'merges.txt',
      'added_tokens.json',
      'chat_template.json'
    ],
    cpuFiles: [
      'onnx/decoder_model_merged_q4.onnx',
      'onnx/embed_tokens_q4.onnx',
      'onnx/vision_encoder_q4.onnx',
      'onnx/vision_encoder_q4.onnx_data'
    ],
    gpuFiles: [
      'onnx/decoder_model_merged_fp16.onnx',
      'onnx/decoder_model_merged_fp16.onnx_data',
      'onnx/embed_tokens_fp16.onnx',
      'onnx/vision_encoder_fp16.onnx'
    ],
    cpuDtype: 'q4'
  }
]

export interface ModelStatus extends CatalogModel {
  downloadedCpu: boolean
  downloadedGpu: boolean
}

export interface ModelDownloadProgress {
  modelId: string
  file: string
  index: number
  total: number
  done: boolean
  error?: string
}

export function modelsForRole(role: ModelRole): CatalogModel[] {
  return MODEL_CATALOG.filter((model) => model.role === role)
}

export function getCatalogModel(id: string): CatalogModel {
  const model = MODEL_CATALOG.find((entry) => entry.id === id)
  if (!model) throw new Error(`未知模型：${id}`)
  return model
}
