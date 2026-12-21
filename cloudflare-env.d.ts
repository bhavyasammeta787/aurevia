declare namespace Cloudflare {
  interface Env {
    BLYNK_TOKEN?: string;
    BLYNK_PINS?: string;
    BLYNK_HOST?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
