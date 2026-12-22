import { AgoraClient, Agent, OpenAIGPTLive } from 'agora-agents';
import { ADA_GREETING, ADA_INSTRUCTIONS } from '@/lib/ada';

type PriorMessage = { role: 'user' | 'assistant'; content: string };

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

// Area is optional. The v3 SDK defaults to the global host, https://agents.api.agora.io.
export function createClient() {
  return new AgoraClient({
    appId: requireEnv('NEXT_PUBLIC_AGORA_APP_ID'),
    appCertificate: requireEnv('NEXT_AGORA_APP_CERTIFICATE'),
  });
}

// Prior turns are separate from the persistent instructions.
export function readPriorMessages(): PriorMessage[] {
  const raw = process.env.AGENT_PRIOR_MESSAGES;
  if (!raw?.trim()) return [];

  const errorMessage =
    'AGENT_PRIOR_MESSAGES must be a JSON array of user/assistant messages with string content';
  let messages: unknown;
  try {
    messages = JSON.parse(raw);
  } catch {
    throw new Error(errorMessage);
  }
  if (!Array.isArray(messages)) throw new Error(errorMessage);
  return messages.map((message) => {
    if (
      !message ||
      (message.role !== 'user' && message.role !== 'assistant') ||
      typeof message.content !== 'string'
    ) {
      throw new Error(errorMessage);
    }
    return { role: message.role, content: message.content };
  });
}

// OpenAI GPT Live handles audio end-to-end; there is no STT/LLM/TTS cascade.
// GPT Live owns turn detection, so the agent sets no turnDetection.
export function buildAgent(client: AgoraClient, priorMessages: PriorMessage[]) {
  return new Agent({
    client,
    // First thing the agent says when a user joins the channel.
    greeting: process.env.NEXT_AGENT_GREETING ?? ADA_GREETING,
    instructions: process.env.AGENT_INSTRUCTIONS ?? ADA_INSTRUCTIONS,
    messages: priorMessages,
  }).withMllm(
    new OpenAIGPTLive({
      apiKey: requireEnv('NEXT_OPENAI_API_KEY'),
      model: 'gpt-live-1',
      voice: 'cedar',
    }),
  );
}
