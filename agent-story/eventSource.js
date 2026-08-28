// agent-story/eventSource.js
// 今はダミーイベントを一定間隔で発生させるシミュレーター。
//
// 本番連携するときは、Claude Code の hooks (PreToolUse/PostToolUse/SubagentStop 等) を
// ローカルサーバーで受けて WebSocket や EventSource で配信し、この
// startSimulatedEvents の代わりに { type, zone, label } を同じ形で onEvent へ渡せばよい。
//
// type:  'read' | 'edit' | 'bash' | 'web' | 'task' | 'error' | 'done'
// zone:  ZONES のキー、または該当なしなら null
// label: ティッカーに表示する1行テキスト

const SAMPLE_FILES = [
  'main.py',
  'voice_agent/config.py',
  'voice_agent/conversation.py',
  'voice_agent/llm.py',
  'voice_agent/stt.py',
  'voice_agent/tts.py',
  'voice_agent/wake.py',
  'README.md',
  'requirements.txt',
];
const SAMPLE_CMDS = ['pytest -q', 'python3 main.py', 'pip install -r requirements.txt', 'git status'];

function pickOne(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function nextSampleEvent() {
  const roll = Math.random();
  if (roll < 0.30) return { type: 'read', zone: 'shelf', label: `Read ${pickOne(SAMPLE_FILES)}`, file: pickOne(SAMPLE_FILES) };
  if (roll < 0.55) return { type: 'edit', zone: 'desk', label: `Edit ${pickOne(SAMPLE_FILES)}`, file: pickOne(SAMPLE_FILES) };
  if (roll < 0.72) return { type: 'bash', zone: 'server', label: `Bash: ${pickOne(SAMPLE_CMDS)}` };
  if (roll < 0.85) return { type: 'web', zone: 'window', label: 'WebFetch docs' };
  if (roll < 0.93) return { type: 'task', zone: 'meeting', label: 'Task: spawned subagent' };
  if (roll < 0.97) return { type: 'error', zone: null, label: 'Error: assertion failed' };
  return { type: 'done', zone: null, label: 'Task complete' };
}

// onEvent(event) を intervalMs おきに呼ぶ。戻り値の id で stopSimulatedEvents できる。
function startSimulatedEvents(onEvent, intervalMs) {
  intervalMs = intervalMs || 2600;
  onEvent(nextSampleEvent());
  return setInterval(function () {
    onEvent(nextSampleEvent());
  }, intervalMs);
}

function stopSimulatedEvents(id) {
  clearInterval(id);
}
