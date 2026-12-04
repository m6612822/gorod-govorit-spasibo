declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    GIGACHAT_AUTH_KEY?: string;
    GIGACHAT_SCOPE?: string;
    GIGACHAT_MODEL?: string;
    GIGACHAT_VISION_MODEL?: string;
    OPENAI_API_KEY?: string;
    OPENAI_MODEL?: string;
    ZAI_API_KEY?: string;
    ZAI_TEXT_MODEL?: string;
    ZAI_VISION_MODEL?: string;
    AI_TEXT_PROVIDER?: string;
    AI_VISION_PROVIDER?: string;
  }
}
