// Every 6 hours: removes coach videos that are past their 30 days, and sends that never finished.
import { getStore } from '@netlify/blobs';
import { videoMode, sweep } from '../lib/coach-video.mjs';

export default async () => { const n = videoMode() === 'off' ? 0 : await sweep(getStore('coachvideo')); return new Response(String(n)); };
export const config = { schedule: '23 */6 * * *' };
