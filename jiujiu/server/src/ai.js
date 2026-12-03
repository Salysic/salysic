'use strict';
/* DeepSeek（OpenAI 兼容）大模型客户端。
 * 通过运行时环境变量配置，未配置或调用失败时返回 null，由调用方回退到本地知识库，
 * 保证急救场景下“宁可给出可靠的基础指引，也不能因为模型不可用而没有回答”。 */

function config() {
  const apiKey = process.env.DEEPSEEK_API_KEY || process.env.AI_API_KEY || '';
  const baseUrl = String(process.env.AI_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const model = process.env.AI_MODEL || 'deepseek-chat';
  return { apiKey, baseUrl, model, enabled: !!apiKey };
}

function isEnabled() {
  return config().enabled;
}

function publicStatus() {
  const c = config();
  return { provider: 'deepseek', model: c.model, enabled: c.enabled };
}

function clip(value, max) {
  return String(value == null ? '' : value).slice(0, max);
}

function parseJSON(text) {
  if (!text) return null;
  let s = String(text).trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(s.slice(start, end + 1)); } catch (e) { return null; }
}

async function chatJSON(messages, opts = {}) {
  const c = config();
  if (!c.apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeout || 25000);
  try {
    const res = await fetch(c.baseUrl + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.apiKey },
      body: JSON.stringify({
        model: c.model,
        messages,
        temperature: opts.temperature == null ? 0.3 : opts.temperature,
        max_tokens: opts.maxTokens || 900,
        response_format: { type: 'json_object' }
      }),
      signal: controller.signal
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[ai] http ' + res.status + ' ' + detail.slice(0, 300));
      return null;
    }
    const json = await res.json().catch(() => null);
    const content = json && json.choices && json.choices[0] && json.choices[0].message
      ? json.choices[0].message.content : '';
    return parseJSON(content);
  } catch (e) {
    console.error('[ai] request failed:', e && e.message ? e.message : e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const FIRSTAID_SYSTEM = [
  '你是“救在身边”平台的急救现场助手，面向普通公众提供现场初步处置建议。',
  '必须遵守：',
  '1. 生命安全优先。出现无反应、无正常呼吸、大出血、抽搐不止、意识不清等危重表现时，第一步必须明确提示拨打 120 并尽快取用 AED。',
  '2. 不做疾病诊断，不推荐处方药与剂量，不替代专业医疗。',
  '3. 步骤必须是普通人在现场可执行的动作，每条不超过 45 个汉字，使用祈使句。',
  '4. 若信息不足，先给出最关键的判断与处置，再在 reply 中追问 1 个最关键的补充信息。',
  '5. 严禁任何可能造成二次伤害的民间偏方（如烫伤涂牙膏、抽搐时塞异物、溺水控水等）。',
  '只输出 JSON 对象，不要输出 Markdown。字段：',
  '{"matched":"场景英文id或null","title":"场景名称","category":"分类","severity":"critical|urgent|info",',
  '"summary":"一句话判断与处置要点","steps":["步骤1","步骤2"],"warning":"最重要的禁忌或注意",',
  '"reply":"给用户的自然语言回答，必要时追问一个关键信息","followups":["可继续追问的场景"]}'
].join('\n');

function normalizeReply(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const steps = Array.isArray(raw.steps) ? raw.steps.filter((s) => typeof s === 'string' && s.trim()).slice(0, 8).map((s) => clip(s, 120)) : [];
  const followups = Array.isArray(raw.followups) ? raw.followups.filter((s) => typeof s === 'string' && s.trim()).slice(0, 6).map((s) => clip(s, 40)) : [];
  const severity = ['critical', 'urgent', 'info'].includes(raw.severity) ? raw.severity : 'urgent';
  const title = clip(raw.title, 40);
  const summary = clip(raw.summary, 200);
  const reply = clip(raw.reply, 500);
  if (!title && !summary && !reply && !steps.length) return null;
  return {
    matched: raw.matched ? clip(raw.matched, 40) : null,
    title: title || undefined,
    category: clip(raw.category, 20) || undefined,
    severity,
    summary: summary || undefined,
    steps,
    warning: clip(raw.warning, 160) || undefined,
    reply: reply || undefined,
    followups
  };
}

async function askFirstAid(question, history) {
  const turns = Array.isArray(history) ? history.slice(-6) : [];
  const messages = [{ role: 'system', content: FIRSTAID_SYSTEM }];
  turns.forEach((h) => {
    if (!h || !h.text) return;
    messages.push({ role: h.role === 'user' ? 'user' : 'assistant', content: clip(h.text, 300) });
  });
  messages.push({ role: 'user', content: clip(question, 300) });
  const raw = await chatJSON(messages, { temperature: 0.25, maxTokens: 800 });
  return normalizeReply(raw);
}

const SIM_SYSTEM = [
  '你是急救情景模拟教练，负责带着学员完成一次沉浸式现场演练。',
  '规则：',
  '1. 你只扮演“现场环境 + 教练”，不替学员做操作；每轮描述新的现场变化，并让学员选择或输入下一步动作。',
  '2. 每次只推进一小步，保持紧张但真实；患者情况要符合医学常识。',
  '3. 对学员上一步操作给出明确判定：good（正确）/partial（部分正确）/risky（有风险），并用一句话说明原因。',
  '4. 出现危及生命的错误时，立即指出并纠正，不能放任错误继续。',
  '5. 共 4-6 轮，结束时给出 0-100 分与三条复盘要点。',
  '只输出 JSON：',
  '{"situation":"新的现场情况，2-3 句","feedback":{"verdict":"good|partial|risky","text":"对上一动作的点评"},',
  '"options":["下一步可选项1","可选项2","可选项3"],"done":false,"score":null,"debrief":[]}'
].join('\n');

function normalizeTurn(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const options = Array.isArray(raw.options) ? raw.options.filter((s) => typeof s === 'string' && s.trim()).slice(0, 4).map((s) => clip(s, 60)) : [];
  const debrief = Array.isArray(raw.debrief) ? raw.debrief.filter((s) => typeof s === 'string' && s.trim()).slice(0, 5).map((s) => clip(s, 120)) : [];
  const f = raw.feedback && typeof raw.feedback === 'object' ? raw.feedback : {};
  const verdict = ['good', 'partial', 'risky'].includes(f.verdict) ? f.verdict : null;
  const done = !!raw.done;
  let score = Number(raw.score);
  score = Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : null;
  return {
    situation: clip(raw.situation, 400) || null,
    feedback: verdict ? { verdict, text: clip(f.text, 160) } : null,
    options,
    done,
    score: done ? (score == null ? 70 : score) : null,
    debrief
  };
}

async function simulationTurn(scenario, transcript, action) {
  const history = (transcript || []).slice(-10).map((t) => (t.role === 'user' ? '学员：' : '现场：') + clip(t.text, 200)).join('\n');
  const content = [
    '【场景】' + scenario.title + '（' + scenario.difficulty + '）',
    '【现场设定】' + scenario.scene,
    '【训练目标】' + scenario.goal,
    history ? '【已发生】\n' + history : '【已发生】演练刚刚开始。',
    action ? '【学员本轮操作】' + clip(action, 200) : '【学员本轮操作】无，请给出开场情况与可选动作。'
  ].join('\n');
  const raw = await chatJSON([
    { role: 'system', content: SIM_SYSTEM },
    { role: 'user', content }
  ], { temperature: 0.6, maxTokens: 800 });
  return normalizeTurn(raw);
}

module.exports = { isEnabled, publicStatus, askFirstAid, simulationTurn };
