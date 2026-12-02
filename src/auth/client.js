import { createClient } from '@supabase/supabase-js';
import { accountConfig } from './config.js';
import { getGoogleSignInUrl } from './google.js';
const config=accountConfig(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY);
export const supabase=config?createClient(config.url,config.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}}):null;
export const authReturnUrl=()=>`${globalThis.location.origin}/`;
export const passwordReturnUrl=()=>`${globalThis.location.origin}/?auth=recovery`;

export const googleSignInUrl = auth => getGoogleSignInUrl(auth, config, authReturnUrl());

let dailyGuestClient;
export function getDailyGuestClient() {
  if (!config) return null;
  dailyGuestClient ??= createClient(config.url, config.key, {
    auth: {
      storageKey: 'geokiwi-daily-guest:' + new URL(config.url).host,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  return dailyGuestClient;
}
