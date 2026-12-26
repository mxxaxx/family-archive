/* Runs under Deno: the function itself, with small limits and fast hashing from CONFIG */
import {createApp} from '../supabase/functions/api/app.js';
Deno.serve({hostname: '127.0.0.1', port: 0, onListen: ({port}) => console.log('port ' + port)}, createApp(JSON.parse(Deno.env.get('CONFIG'))));
