import type { EventType } from '@my-app/types';

/** Companies that release models. A release counts only when it comes from them or links to them. */
const MODEL_MAKERS = ['openai.com', 'anthropic.com', 'claude.com', 'deepmind.google', 'blog.google', 'mistral.ai'];

/** A model name with a version: "GPT-6.2", "Claude Opus 5", "Gemini 4 Pro", "o5-mini". */
const NAME =
    '(?:(?:GPT|Claude|Gemini|Gemma|Mistral|Mixtral|Ministral|Magistral|Codestral|Devstral|Pixtral|Voxtral|Sora|Veo|Imagen|Lyria|Genie|DALL[·-]?E|Whisper)(?:[ -](?:Opus|Sonnet|Haiku|Fable|Large|Medium|Small|Nano|Mini|Pro|Flash|Robotics|oss))*[ -]?v?\\d+(?:\\.\\d+)*[a-z]?|o\\d+)';
const VARIANT = '(?:[ -](?:Opus|Sonnet|Haiku|Large|Medium|Small|Nano|Mini|Pro|Flash|Turbo|Preview))*';
/** The whole title is the name, or it starts with the name: "Voxtral 3", "Lyria 4: ...", "Mistral 5. Nano and Flash". */
const NAME_FIRST = new RegExp(`^${NAME}${VARIANT}(?:$|[:.](?=\\s))`, 'iu');
/** The model comes right after the word. "Introducing computer use in Gemini 3.5" is not a new model. */
const INTRODUCED = new RegExp(`^(?:introducing|announcing|meet|launching|releasing):?\\s+(?:the\\s+)?${NAME}(?![\\p{L}\\d])`, 'iu');
const AVAILABLE = new RegExp(`^${NAME}${VARIANT}(?:\\s\\p{Lu}\\p{L}+)?\\s+is\\s+(?:here|(?:now\\s+)?available)`, 'iu');
/** Texts about a model rather than the model itself. */
const ABOUT = /\b(?:system card|model card|addendum|how|why|customers?|pricing|deprecat\w+|safety|benchmarks?|guide|lessons|evaluat\w+)\b/i;

const isMaker = (link: string): boolean => {
    const { hostname } = new URL(link);
    return MODEL_MAKERS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
};

/** `ai_release` needs all three: a model maker's page, a model with a version, and release words. */
export const classifyStory = (title: string, link: string): EventType => {
    const text = title.normalize('NFKC').replace(/[\u2010-\u2015]/g, '-').trim();
    if (!isMaker(link) || ABOUT.test(text)) return 'ai_news';
    return [NAME_FIRST, INTRODUCED, AVAILABLE].some((rule) => rule.test(text)) ? 'ai_release' : 'ai_news';
};

const AI_WORDS =
    /(?<![\p{L}\d])(?:AI|A\.I\.|AGI|LLMs?|GPT(?:-?\d[\w.]*)?|ChatGPT|OpenAI|Anthropic|Claude|Gemini|Mistral|DeepSeek|Llama|Qwen|Hugging Face|DeepMind|machine learning|neural networks?|language models?|transformers?|diffusion models?)(?![\p{L}\d])/iu;

export const isAboutAi = (title: string): boolean => AI_WORDS.test(title);
