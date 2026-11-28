// cloud provider ที่คนใช้ประจำ · ใช้ตรงจากเบราว์เซอร์เมื่อไม่มี hope.py
// (เมื่อเปิดผ่าน hope.py คำขอจะผ่านเซิร์ฟเวอร์ในเครื่อง และ key ไม่อยู่ในเบราว์เซอร์)
import { t as tr, getLang } from './i18n.js';

function clean(messages) {
  return messages.filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content)
    .map((m) => ({ role: m.role, content: String(m.content) }));
}

async function post(url, headers, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await r.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* ข้อความผิดพลาดแบบ text */ }
  if (!r.ok) throw new Error(`HTTP ${r.status}:${(data?.error?.message || text).slice(0, 240)}`);
  return data;
}

// ดูจากหน้าตา key ว่าเป็นของเจ้าไหน (ใส่ key ช่องเดียวก็ได้ ไม่ต้องเลือกเจ้าเอง)
export function guessProvider(key) {
  const k = String(key || '').trim();
  if (k.startsWith('sk-ant-')) return 'anthropic';
  if (k.startsWith('sk-or-')) return 'openrouter';
  if (k.startsWith('AIza')) return 'gemini';
  if (k.startsWith('sk-')) return 'openai';
  return null;
}

export const PROVIDERS = {
  anthropic: {
    label: 'Claude (Anthropic)',
    keysUrl: 'https://console.anthropic.com/settings/keys', // ยกเลิก key ได้ที่นี่
    model: 'claude-haiku-5-5',
    tiers: { small: 'claude-haiku-5-5', medium: 'claude-sonnet-5-5', large: 'claude-opus-5-5' },
    keyHint: 'sk-ant-…  ได้ที่ console.anthropic.com',
    async direct(key, { model, system, messages }) {
      const d = await post('https://api.anthropic.com/v1/messages', {
        'x-api-key': key,
        'anthropic-version': '2026-10-21',
        'anthropic-dangerous-direct-browser-access': 'true',
      }, { model: model || this.model, max_tokens: 1500, system, messages: clean(messages), output_config: { effort: 'low' } });
      if (d.stop_reason === 'refusal') return tr('(ผู้ช่วยปฏิเสธคำขอนี้)');
      return d.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    },
  },
  openai: {
    label: 'ChatGPT (OpenAI)',
    keysUrl: 'https://platform.openai.com/api-keys', // ยกเลิก key ได้ที่นี่
    model: 'gpt-5-mini',
    tiers: { small: 'gpt-5-nano', medium: 'gpt-5-mini', large: 'gpt-5' },
    keyHint: 'sk-…  ได้ที่ platform.openai.com',
    async direct(key, { model, system, messages }) {
      const d = await post('https://api.openai.com/v1/chat/completions', { authorization: 'Bearer ' + key },
        { model: model || this.model, messages: [{ role: 'system', content: system }, ...clean(messages)] });
      return d.choices?.[0]?.message?.content || '';
    },
  },
  gemini: {
    label: 'Gemini (Google)',
    keysUrl: 'https://aistudio.google.com/apikey', // ยกเลิก key ได้ที่นี่
    model: 'gemini-3.5-flash-lite',
    tiers: { small: 'gemini-3.5-flash-lite', medium: 'gemini-3.6-flash', large: 'gemini-3.1-pro-preview' },
    keyHint: 'AIza…  ได้ที่ aistudio.google.com',
    async direct(key, { model, system, messages }) {
      const contents = clean(messages).map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
      const d = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || this.model)}:generateContent`,
        { 'x-goog-api-key': key }, { contents, systemInstruction: { parts: [{ text: system }] }, generationConfig: { thinkingConfig: { thinkingLevel: /pro/.test(model || this.model) ? 'low' : 'minimal' } } });
      return (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    },
  },
  openrouter: {
    label: 'OpenRouter (หลายโมเดล)',
    keysUrl: 'https://openrouter.ai/settings/keys', // ยกเลิก key ได้ที่นี่
    model: 'openrouter/auto',
    tiers: { small: 'anthropic/claude-haiku-5-5', medium: 'anthropic/claude-sonnet-5-5', large: 'anthropic/claude-opus-5-5' },
    keyHint: 'sk-or-…  ได้ที่ openrouter.ai',
    async direct(key, { model, system, messages }) {
      const d = await post('https://openrouter.ai/api/v1/chat/completions', { authorization: 'Bearer ' + key },
        { model: model || this.model, messages: [{ role: 'system', content: system }, ...clean(messages)] });
      return d.choices?.[0]?.message?.content || '';
    },
  },
};

export function systemPrompt(assistant, userName) {
  if (getLang() === 'en') {
    return [
      `You are "${assistant.name}", ${userName}'s personal assistant in Hope World, a world of hope.`,
      `Personality: ${assistant.persona || 'warm, cheerful and straightforward'}`,
      'Reply in the same language as the user. Be brief and friendly, and say so plainly when you do not know.',
    ].join('\n');
  }
  return [
    `คุณคือ "${assistant.name}" ผู้ช่วยส่วนตัวของ ${userName} ใน Hope World (โลกแห่งความหวัง)`,
    assistant.persona ? `บุคลิก: ${assistant.persona}` : 'บุคลิก: อบอุ่น ร่าเริง ตรงไปตรงมา',
    'ตอบภาษาเดียวกับผู้ใช้ กระชับ เป็นมิตร ถ้าไม่รู้ให้บอกตรงๆ',
  ].join('\n');
}
