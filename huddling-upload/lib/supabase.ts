import { createClient } from "@supabase/supabase-js";

// 값은 .env.local(내 컴퓨터)과 Vercel 환경 변수에서 읽습니다.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);
