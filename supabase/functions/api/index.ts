// The address of the function is https://<project>.supabase.co/functions/v1/api. Deploy it with verify_jwt off: it checks its own sessions.
import {createApp} from './app.js';
import {fromEnv} from './config.js';

declare const EdgeRuntime: {waitUntil(p: Promise<unknown>): void} | undefined;
const after = (work: Promise<unknown>) => { if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work); };
Deno.serve(createApp({...fromEnv((name: string) => Deno.env.get(name)), after}));
