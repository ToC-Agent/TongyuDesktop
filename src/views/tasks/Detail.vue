<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TaskDetail, TraceEvent } from '@/api/types'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ task: TaskDetail | null; traces: TraceEvent[] }>()
const emit = defineEmits<{ resume: [answer?: string] }>()
const answer = ref('')
const activityStatus = ref('all')
const selectedTrace = ref<TraceEvent | null>(null)
const view = ref<'result' | 'activity'>('result')
const selectedStep = ref<string>('')
const activityStatuses = computed(() => [...new Set(props.traces.map(item => item.status).filter((status): status is string => Boolean(status)))])
const visibleTraces = computed(() => activityStatus.value === 'all' ? props.traces : props.traces.filter(item => item.status === activityStatus.value))
const activeStep = computed(() => props.task?.steps.find(step => step.id === selectedStep.value) || props.task?.steps[0] || null)
const statusLabels: Record<string, string> = { queued: '排队中', planning: '规划中', running: '执行中', pending: '等待中', in_progress: '执行中', paused: '已暂停', awaiting_input: '等待确认', interrupted: '已中断', succeeded: '已完成', completed: '已完成', success: '成功', failed: '失败', cancelled: '已取消', error: '错误', started: '已开始', finished: '已结束' }
function statusLabel(status: string) { return statusLabels[status] || '其他状态' }
function traceStatusClass(status?: string | null) {
  if (!status) return 'is-neutral'
  if (['succeeded', 'completed', 'success', 'finished'].includes(status)) return 'is-success'
  if (['failed', 'error', 'cancelled', 'interrupted'].includes(status)) return 'is-danger'
  if (['awaiting_input', 'pending', 'queued', 'paused'].includes(status)) return 'is-warning'
  if (['running', 'planning', 'in_progress', 'started'].includes(status)) return 'is-primary'
  return 'is-neutral'
}
function traceDetails(trace: TraceEvent) { return JSON.stringify(trace.details || {}, null, 2) }
</script>

<template>
  <el-empty v-if="!task" description="选择任务查看详情" />
  <div v-else class="task-detail">
    <div class="task-meta"><span>创建于 {{ formatDateTime(task.created_at) }}</span><span>更新于 {{ formatDateTime(task.updated_at) }}</span></div>
    <el-alert v-if="task.status === 'awaiting_input'" title="任务需要你的确认或补充信息" description="请填写回答或确认内容后继续执行。" type="warning" show-icon><template #default><div class="task-clarification"><el-input v-model="answer" type="textarea" :rows="3" placeholder="输入给任务的回答或确认内容" /><el-button type="primary" @click="emit('resume', answer.trim() || undefined); answer = ''">提交并继续</el-button></div></template></el-alert>
    <div class="task-view-tabs"><el-radio-group v-model="view" size="small"><el-radio-button label="result">任务结果</el-radio-button><el-radio-button label="activity">实时执行轨迹</el-radio-button></el-radio-group></div>
    <template v-if="view === 'result'"><h3>协作步骤</h3><div v-if="task.steps.length" class="task-result-layout"><div class="task-steps"><button v-for="step in task.steps" :key="step.id" class="task-step" :class="{ selected: activeStep?.id === step.id }" @click="selectedStep = step.id"><el-tag size="small" effect="plain">{{ step.status }}</el-tag><div><strong>{{ step.agent_id }}</strong><p>{{ step.instruction }}</p><small v-if="step.error" class="task-error-text">{{ step.error }}</small></div></button></div><div v-if="activeStep" class="step-inspector"><strong>{{ activeStep.agent_id }}</strong><el-tag size="small" effect="plain">{{ activeStep.status }}</el-tag><p>{{ activeStep.instruction }}</p><pre v-if="activeStep.result">{{ activeStep.result }}</pre><el-empty v-else description="该步骤暂无结果" :image-size="45" /></div></div><el-empty v-else description="任务尚未生成步骤" :image-size="64" /><div v-if="task.result" class="task-result"><h3>任务结果</h3><pre>{{ task.result }}</pre></div></template>
    <template v-else><div class="trace-section"><div class="trace-toolbar"><span>{{ traces.length }} 条事件</span><el-select v-model="activityStatus" size="small" aria-label="筛选活动状态"><el-option label="全部状态" value="all" /><el-option v-for="status in activityStatuses" :key="status" :label="statusLabel(status)" :value="status" /></el-select></div><ol v-if="visibleTraces.length" class="trace-timeline"><li v-for="trace in visibleTraces" :key="trace.id" class="trace-timeline-item"><span class="trace-timeline-marker" :class="traceStatusClass(trace.status)" aria-hidden="true" /><button type="button" class="trace-row" :class="{ selected: selectedTrace?.id === trace.id }" @click="selectedTrace = selectedTrace?.id === trace.id ? null : trace"><time>{{ formatDateTime(trace.timestamp) }}</time><span class="trace-row-main"><strong>{{ trace.kind }}</strong><small>{{ trace.agent_id || trace.status || '系统' }}</small></span></button><div v-if="selectedTrace?.id === trace.id" class="trace-detail"><pre>{{ traceDetails(trace) }}</pre></div></li></ol><el-empty v-else description="暂无匹配活动" :image-size="48" /></div></template>
    <el-alert v-if="task.error" :title="task.error" type="error" show-icon />
  </div>
</template>
