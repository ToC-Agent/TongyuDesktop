<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ComposerPickerPanel from './ComposerPickerPanel.vue'

export interface ChatComposerToolbar {
  add?: boolean
  upload?: boolean
  parallel?: boolean
  thinking?: boolean
  model?: boolean
}

export interface ComposerMenuOption {
  id: string
  label: string
  description?: string
  disabled?: boolean
}

export type ComposerContextCategory = 'mode' | 'expert' | 'skill' | 'connector'

export interface ComposerContextOption extends ComposerMenuOption {
  category: ComposerContextCategory
  kind?: 'employee' | 'team' | 'skill' | 'connector' | 'mode'
}

export interface ComposerSubmission {
  mode?: string
  employee_id?: string
  team_id?: string
  skill_id?: string
  library_query?: string
  thinking?: string | null
  model?: string
  context_ids: string[]
}

export interface ComposerAttachment {
  id: string
  name: string
  kind: string
  content: string
  truncated?: boolean
  segmentIndex: number
  segments: string[]
}

const defaultThinking: ComposerMenuOption[] = [
  { id: 'default', label: '模型默认 · 供应商设置' },
  { id: 'none', label: '快速回答 · 不开启思考' },
  { id: 'low', label: '轻度思考 · 日常问题' },
  { id: 'high', label: '深度思考 · 复杂分析' },
  { id: 'xhigh', label: '超深度思考 · 高难度任务' },
]

const defaultModels: ComposerMenuOption[] = [
  { id: 'auto', label: '自动推荐' },
]

const defaultModes: ComposerContextOption[] = [
  { id: 'mode:chat', label: '普通对话', description: '直接与 Tongyu 对话', category: 'mode', kind: 'mode' },
  { id: 'mode:auto', label: '自动团队协作', description: '由 Brain 自动选择岗位', category: 'mode', kind: 'mode' },
  { id: 'mode:advanced', label: '高级任务设置', description: '查看团队、技能及任务历史', category: 'mode', kind: 'mode' },
]

const props = withDefaults(defineProps<{
  sending?: boolean
  showToolbar?: boolean
  toolbar?: ChatComposerToolbar
  placeholder?: string
  modelLabel?: string
  parallel?: number
  thinking?: string | null
  modelOptions?: ComposerMenuOption[]
  thinkingOptions?: ComposerMenuOption[]
  selectedModel?: string
  contextOptions?: ComposerContextOption[]
  contextTags?: ComposerContextOption[]
  attachment?: ComposerAttachment | null
}>(), {
  sending: false,
  showToolbar: true,
  toolbar: () => ({ add: true, upload: true, parallel: true, thinking: true, model: true }),
  placeholder: '描述任务目标、补充背景或直接开始对话',
  modelLabel: '模型',
  parallel: 3,
  thinking: null,
  modelOptions: undefined,
  thinkingOptions: undefined,
  selectedModel: 'auto',
  contextOptions: () => [],
  contextTags: () => [],
  attachment: null,
})

const emit = defineEmits<{
  submit: [message: string, tags: ComposerContextOption[]]
  stop: []
  add: []
  upload: []
  model: []
  'attachment-preview': []
  'attachment-segment': [index: number]
  'attachment-remove': []
  'thinking-change': [id: string | null]
  'model-change': [id: string]
  'parallel-change': [value: { maxParallel: number; retries: number }]
  'test-model': []
  'configure-model': []
  'context-select': [option: ComposerContextOption]
  'context-remove': [id: string]
}>()

type MenuName = 'parallel' | 'thinking' | 'model' | null
const message = ref('')
const focused = ref(false)
const openMenu = ref<MenuName>(null)
const categoryPickerVisible = ref(false)
const listPickerVisible = ref(false)
const pickerCategory = ref<ComposerContextCategory | null>(null)
const listPickerAnchor = ref<HTMLElement | null>(null)
const parallelDialogVisible = ref(false)
const parallelDraft = ref(props.parallel)
const retriesDraft = ref(0)
const canSend = computed(() => Boolean(message.value.trim()) && !props.sending)
const modelOptions = computed(() => props.modelOptions?.length ? props.modelOptions : defaultModels)
const thinkingOptions = computed(() => props.thinkingOptions?.length ? props.thinkingOptions : defaultThinking)
const thinkingLabel = computed(() => thinkingOptions.value.find(item => item.id === (props.thinking || 'default'))?.label.split(' · ')[0] || '模型默认')
const pickerOptions = computed(() => [...defaultModes, ...props.contextOptions])
const pickerVisible = computed(() => categoryPickerVisible.value || listPickerVisible.value)

function submit() {
  if (!canSend.value) return
  emit('submit', message.value, [...props.contextTags])
  message.value = ''
}

function onKeydown(event: KeyboardEvent) {
  if (event.isComposing || event.shiftKey) return
  if (event.key !== 'Enter') return
  event.preventDefault()
  submit()
}

function toggleMenu(name: Exclude<MenuName, null>) {
  openMenu.value = openMenu.value === name ? null : name
}

function openParallelDialog() {
  parallelDraft.value = props.parallel
  retriesDraft.value = 0
  parallelDialogVisible.value = true
}

function chooseThinking(option: ComposerMenuOption) {
  if (option.disabled) return
  emit('thinking-change', option.id === 'default' ? null : option.id)
  openMenu.value = null
}

function chooseModel(option: ComposerMenuOption) {
  if (option.disabled) return
  emit('model-change', option.id)
  openMenu.value = null
}

function openPicker() {
  if (pickerVisible.value) {
    closePicker()
  } else {
    categoryPickerVisible.value = true
  }
}

function setPickerVisible(value: boolean) {
  if (!value) closePicker()
  else categoryPickerVisible.value = true
}

function setListPickerVisible(value: boolean) {
  listPickerVisible.value = value
  if (!value) pickerCategory.value = null
}

function closePicker() {
  categoryPickerVisible.value = false
  listPickerVisible.value = false
  pickerCategory.value = null
}

function choosePickerCategory(category: ComposerContextCategory | null) {
  pickerCategory.value = category
  listPickerVisible.value = Boolean(category)
}

function choosePickerOption(option: ComposerContextOption) {
  if (option.disabled) return
  emit('context-select', option)
  closePicker()
}

function saveParallel() {
  emit('parallel-change', { maxParallel: parallelDraft.value, retries: retriesDraft.value })
  parallelDialogVisible.value = false
}

function closeOnOutside(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (!target?.closest('.chat-composer') && !target?.closest('.composer-picker-popper')) {
    openMenu.value = null
    closePicker()
  }
}

onMounted(() => document.addEventListener('mousedown', closeOnOutside))
onBeforeUnmount(() => document.removeEventListener('mousedown', closeOnOutside))
</script>

<template>
  <div class="chat-composer" :class="{ 'is-focused': focused }">
    <div v-if="contextTags.length" class="chat-composer__context-tags" aria-label="已添加的聊天上下文">
      <el-tag v-for="tag in contextTags" :key="tag.id" class="chat-composer__context-tag" closable @close="emit('context-remove', tag.id)">{{ tag.label }}</el-tag>
    </div>
    <div v-if="attachment" class="chat-composer__attachment" aria-label="当前文件上下文">
      <div class="chat-composer__attachment-info">
        <strong>{{ attachment.name }}{{ attachment.truncated ? '（内容已截断）' : '' }}</strong>
        <small>{{ attachment.kind.toUpperCase() }} · {{ attachment.content.length.toLocaleString() }} 字符 · 第 {{ attachment.segmentIndex + 1 }} / {{ attachment.segments.length }} 段</small>
      </div>
      <div class="chat-composer__attachment-actions">
        <button v-if="attachment.segments.length > 1" type="button" :disabled="attachment.segmentIndex === 0" @click="emit('attachment-segment', attachment.segmentIndex - 1)">上一段</button>
        <button v-if="attachment.segments.length > 1" type="button" :disabled="attachment.segmentIndex === attachment.segments.length - 1" @click="emit('attachment-segment', attachment.segmentIndex + 1)">下一段</button>
        <button type="button" @click="emit('attachment-preview')">预览</button>
        <button type="button" class="is-danger" @click="emit('attachment-remove')">移除</button>
      </div>
    </div>
    <el-input
      v-model="message"
      class="chat-composer__input"
      type="textarea"
      :autosize="{ minRows: 2, maxRows: 7 }"
      resize="none"
      :placeholder="placeholder"
      :aria-label="placeholder"
      @focus="focused = true"
      @blur="focused = false"
      @keydown="onKeydown"
    />

    <div class="chat-composer__toolbar">
      <div v-if="showToolbar" class="chat-composer__actions" aria-label="聊天工具">
        <el-popover
          v-if="toolbar.add"
          v-model:visible="categoryPickerVisible"
          placement="top-start"
          :width="184"
          trigger="manual"
          :teleported="true"
          popper-class="composer-picker-popper"
          @update:visible="setPickerVisible"
        >
          <ComposerPickerPanel
            :category="null"
            :items="pickerOptions"
            @update:category="choosePickerCategory"
          />
          <template #reference>
            <button class="chat-composer__icon-button" :class="{ 'is-open': pickerVisible }" type="button" aria-label="添加模式、专家、技能和连接器" :aria-expanded="pickerVisible" @click="openPicker">
              <span class="fluent-mask chat-composer__icon-add" aria-hidden="true" />
            </button>
          </template>
        </el-popover>

        <span ref="listPickerAnchor" class="chat-composer__picker-list-anchor" aria-hidden="true" />
        <el-popover
          v-if="toolbar.add && pickerCategory"
          v-model:visible="listPickerVisible"
          placement="top-start"
          :width="420"
          trigger="manual"
          :teleported="true"
          :virtual-ref="listPickerAnchor"
          virtual-triggering
          :show-arrow="false"
          popper-class="composer-picker-popper composer-picker-list-popper"
          @update:visible="setListPickerVisible"
        >
          <ComposerPickerPanel
            :category="pickerCategory"
            :items="pickerOptions"
            @select="choosePickerOption"
          />
        </el-popover>

        <button v-if="toolbar.upload" class="chat-composer__tool-button" type="button" aria-label="添加本地文件上下文" @click="emit('upload')">
          <span class="fluent-mask chat-composer__icon-attach" aria-hidden="true" />文件
        </button>

        <div v-if="toolbar.parallel" class="chat-composer__menu-wrap">
          <button class="chat-composer__tool-button" type="button" aria-haspopup="dialog" @click="openParallelDialog">并行 {{ parallel }}</button>
        </div>

        <div v-if="toolbar.thinking" class="chat-composer__menu-wrap">
          <button class="chat-composer__tool-button" type="button" :aria-expanded="openMenu === 'thinking'" @click="toggleMenu('thinking')">{{ thinkingLabel }}<span class="fluent-mask chat-composer__icon-chevron" aria-hidden="true" /></button>
          <div v-if="openMenu === 'thinking'" class="chat-composer__menu chat-composer__list-menu" role="menu">
            <button v-for="option in thinkingOptions" :key="option.id" class="chat-composer__menu-item" type="button" :disabled="option.disabled" :aria-checked="option.id === (thinking || 'default')" role="menuitemradio" @click="chooseThinking(option)"><strong>{{ option.label }}</strong><span v-if="option.id === (thinking || 'default')">✓</span></button>
          </div>
        </div>

        <div v-if="toolbar.model" class="chat-composer__menu-wrap">
          <button class="chat-composer__tool-button" type="button" :aria-expanded="openMenu === 'model'" @click="toggleMenu('model')">{{ modelLabel }}<span class="fluent-mask chat-composer__icon-chevron" aria-hidden="true" /></button>
          <div v-if="openMenu === 'model'" class="chat-composer__menu chat-composer__list-menu" role="menu">
            <button v-for="option in modelOptions" :key="option.id" class="chat-composer__menu-item" type="button" :disabled="option.disabled" @click="chooseModel(option)"><strong>{{ option.label }}</strong><span v-if="option.id === selectedModel">✓</span></button>
            <button class="chat-composer__menu-item" type="button" @click="emit('test-model'); openMenu = null"><strong>测试当前模型</strong></button>
            <button class="chat-composer__menu-item" type="button" @click="emit('configure-model'); openMenu = null"><strong>配置自定义模型</strong></button>
          </div>
        </div>
      </div>

      <button v-if="sending" class="chat-composer__send-button is-stop" type="button" aria-label="停止生成" @click="emit('stop')"><span class="chat-composer__stop-icon" aria-hidden="true" /></button>
      <button v-else class="chat-composer__send-button" type="button" :disabled="!canSend" aria-label="发送" @click="submit"><span class="fluent-mask chat-composer__icon-send" aria-hidden="true" /></button>
    </div>
    <el-dialog v-model="parallelDialogVisible" title="并行执行设置" width="420px" append-to-body>
      <div class="chat-composer__dialog-form">
        <p>优先使用满足依赖的研究岗位，并行数量不等于模型同时请求数。</p>
        <label>最大并行数<input v-model.number="parallelDraft" type="number" min="1" max="10" /></label>
        <label>自动修复重试<input v-model.number="retriesDraft" type="number" min="0" max="5" /></label>
        <small>设置用于下一个任务，不会改动已提交的任务。</small>
      </div>
      <template #footer>
        <el-button @click="parallelDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveParallel">保存设置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.chat-composer { position:relative; display:flex; flex-direction:column; gap:var(--ty-spacing-3); width:100%; min-height:96px; max-height:240px; padding:var(--ty-spacing-4) var(--ty-spacing-4) 10px var(--ty-spacing-5); border:1px solid var(--color-line-strong); border-radius:var(--ty-radius-xl); background:var(--color-surface); color:var(--color-ink); box-shadow:var(--shadow-card); transition:border-color var(--ty-duration-base) var(--ty-ease-out), box-shadow var(--ty-duration-base) var(--ty-ease-out); }
.chat-composer:hover { border-color:color-mix(in srgb,var(--color-line-strong) 70%,var(--color-ink)); }
.chat-composer.is-focused { border-color:var(--color-primary-focus); box-shadow:0 0 0 2px color-mix(in srgb,var(--color-primary-focus) 20%,transparent),var(--shadow-card); }
.chat-composer__input { min-width:0; flex:1; }
.chat-composer__context-tags { display:flex; flex-wrap:wrap; gap:6px; }
.chat-composer__context-tag { display:inline-flex; align-items:center; gap:5px; max-width:260px; padding:4px 8px; border:1px solid var(--color-primary-soft); border-radius:999px; background:var(--color-primary-soft); color:var(--color-primary); font-size:var(--ty-font-size-200); }
.chat-composer__attachment { display:flex; align-items:center; justify-content:space-between; gap:12px; min-width:0; padding:8px 10px; border:1px solid var(--color-primary-soft); border-radius:var(--ty-radius-md); background:var(--color-primary-soft); }
.chat-composer__attachment-info { display:grid; min-width:0; gap:3px; }
.chat-composer__attachment-info strong { overflow:hidden; color:var(--color-ink); font-size:var(--ty-font-size-300); font-weight:var(--ty-font-weight-medium); text-overflow:ellipsis; white-space:nowrap; }
.chat-composer__attachment-info small { color:var(--color-muted); font-size:var(--ty-font-size-200); }
.chat-composer__attachment-actions { display:flex; flex:0 0 auto; gap:4px; }
.chat-composer__attachment-actions button { padding:3px 5px; border:0; border-radius:var(--ty-radius-sm); background:transparent; color:var(--color-primary); cursor:pointer; font-size:var(--ty-font-size-200); }
.chat-composer__attachment-actions button:hover:not(:disabled) { background:var(--color-surface); }
.chat-composer__attachment-actions button:disabled { color:var(--color-subtle); cursor:not-allowed; }
.chat-composer__attachment-actions button.is-danger { color:var(--color-danger); }
.chat-composer__context-tag button { border:0; background:transparent; color:inherit; cursor:pointer; font-size:14px; line-height:1; }
.chat-composer__input :deep(.el-textarea__inner) { min-height:44px!important; max-height:154px; margin:0; padding:0; border:0!important; border-radius:0; background:transparent; color:var(--color-ink); box-shadow:none!important; caret-color:var(--color-primary); font-family:var(--font-body); font-size:var(--ty-font-size-400); line-height:22px; resize:none; }
.chat-composer__input :deep(.el-textarea__inner)::placeholder { color:var(--color-subtle); opacity:1; }
.chat-composer__toolbar { display:flex; align-items:center; justify-content:space-between; gap:var(--ty-spacing-4); min-height:32px; }
.chat-composer__actions { position:relative; display:flex; align-items:center; gap:6px; min-width:0; overflow:visible; }
.chat-composer__picker-list-anchor { position:absolute; left:184px; bottom:32px; width:1px; height:1px; pointer-events:none; }
.chat-composer__menu-wrap { position:relative; }
.chat-composer__icon-button,.chat-composer__tool-button,.chat-composer__send-button { display:inline-flex; align-items:center; justify-content:center; flex:0 0 auto; height:32px; margin:0; border:0; cursor:pointer; transition:background-color var(--ty-duration-base) var(--ty-ease-out),color var(--ty-duration-base) var(--ty-ease-out),transform var(--ty-duration-fast) var(--ty-ease-out); }
.chat-composer__icon-button { width:32px; padding:0; border-radius:var(--ty-radius-md); background:transparent; color:var(--color-muted); }
.chat-composer__icon-button .chat-composer__icon-add { transition:transform var(--ty-duration-base) var(--ty-ease-out); }
.chat-composer__icon-button.is-open { background:var(--color-control-hover); color:var(--color-ink); }
.chat-composer__icon-button.is-open .chat-composer__icon-add { transform:rotate(45deg); }
.chat-composer__tool-button { gap:4px; padding:0 9px; border-radius:var(--ty-radius-md); background:transparent; color:var(--color-muted); font-size:var(--ty-font-size-300); font-weight:var(--ty-font-weight-medium); white-space:nowrap; }
.chat-composer__icon-button:hover,.chat-composer__tool-button:hover { background:var(--color-control-hover); color:var(--color-ink); }
.chat-composer__icon-button:focus-visible,.chat-composer__tool-button:focus-visible,.chat-composer__send-button:focus-visible { outline:2px solid var(--color-primary-focus); outline-offset:2px; }
.chat-composer__send-button { width:32px; padding:0; border-radius:50%; background:var(--color-primary); color:var(--color-on-primary); box-shadow:none; }
.chat-composer__send-button:not(:disabled):hover { background:var(--color-primary-hover); transform:scale(1.05); }
.chat-composer__send-button:not(:disabled):active { transform:scale(.92); }
.chat-composer__send-button:disabled { background:var(--color-control-disabled); color:var(--color-subtle); cursor:not-allowed; }
.chat-composer__send-button.is-stop { border-radius:var(--ty-radius-md); background:var(--color-danger); }
.chat-composer__stop-icon { width:10px; height:10px; border-radius:2px; background:currentColor; }
.chat-composer__menu { position:absolute; z-index:20; top:calc(100% + 8px); left:0; width:300px; padding:8px; border:1px solid var(--color-line-strong); border-radius:var(--ty-radius-lg); background:var(--color-surface); box-shadow:var(--shadow-deep); text-align:left; }
.chat-composer__add-menu { width:330px; }
.chat-composer__settings-menu { display:grid; gap:10px; width:310px; color:var(--color-ink); }
.chat-composer__settings-menu > small,.chat-composer__menu-hint { color:var(--color-muted); font-size:var(--ty-font-size-200); line-height:1.5; }
.chat-composer__menu-item { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:2px 10px; width:100%; padding:9px 10px; border:0; border-radius:var(--ty-radius-md); background:transparent; color:var(--color-ink); cursor:pointer; text-align:left; }
.chat-composer__menu-item:hover:not(:disabled) { background:var(--color-control-hover); }
.chat-composer__menu-item:disabled { color:var(--color-subtle); cursor:not-allowed; }
.chat-composer__menu-item strong { font-size:var(--ty-font-size-300); font-weight:var(--ty-font-weight-medium); }
.chat-composer__menu-item small { grid-column:1 / -1; color:var(--color-muted); font-size:var(--ty-font-size-200); line-height:1.4; }
.chat-composer__back { border:0; background:transparent; color:var(--color-primary); cursor:pointer; padding:6px 10px; text-align:left; }
.chat-composer__settings-menu label { display:flex; align-items:center; justify-content:space-between; gap:12px; color:var(--color-muted); font-size:var(--ty-font-size-300); }
.chat-composer__settings-menu input { width:72px; height:32px; padding:0 8px; border:1px solid var(--color-line); border-radius:var(--ty-radius-md); background:var(--color-surface); color:var(--color-ink); }
.chat-composer__dialog-form { display:grid; gap:14px; color:var(--color-ink); }
.chat-composer__dialog-form p,.chat-composer__dialog-form small { margin:0; color:var(--color-muted); font-size:var(--ty-font-size-300); line-height:1.5; }
.chat-composer__dialog-form label { display:flex; align-items:center; justify-content:space-between; gap:12px; font-size:var(--ty-font-size-300); }
.chat-composer__dialog-form input { width:84px; height:34px; box-sizing:border-box; padding:0 8px; border:1px solid var(--color-line); border-radius:var(--ty-radius-md); background:var(--color-surface); color:var(--color-ink); }
.chat-composer__menu-actions { display:flex; justify-content:flex-end; gap:8px; padding-top:2px; }
.chat-composer__menu-actions button { height:32px; padding:0 12px; border:1px solid var(--color-line); border-radius:var(--ty-radius-md); background:var(--color-surface); color:var(--color-muted); cursor:pointer; }
.chat-composer__menu-actions .is-primary { border-color:var(--color-primary); background:var(--color-primary); color:var(--color-on-primary); }
.fluent-mask { display:block; width:17px; height:17px; background:currentColor; mask-position:center; mask-repeat:no-repeat; mask-size:contain; -webkit-mask-position:center; -webkit-mask-repeat:no-repeat; -webkit-mask-size:contain; }
.chat-composer__icon-add { mask-image:url('../assets/fluent/add.svg'); -webkit-mask-image:url('../assets/fluent/add.svg'); }
.chat-composer__icon-attach { mask-image:url('../assets/fluent/attach.svg'); -webkit-mask-image:url('../assets/fluent/attach.svg'); }
.chat-composer__icon-send { mask-image:url('../assets/fluent/send.svg'); -webkit-mask-image:url('../assets/fluent/send.svg'); }
.chat-composer__icon-chevron { width:12px; height:12px; mask-image:url('../assets/fluent/chevron_down.svg'); -webkit-mask-image:url('../assets/fluent/chevron_down.svg'); }
.chat-composer :deep(.composer-picker-popper) { z-index:3000!important; box-sizing:border-box; max-width:calc(100vw - 24px); padding:0; overflow:hidden; border:1px solid var(--color-line-strong); border-radius:var(--ty-radius-lg); background:var(--color-surface); box-shadow:var(--shadow-deep); }
</style>
