import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://wngohfktqbdhkbolxjhv.supabase.co';
const supabaseAnonKey = 'sb_publishable_Ol2bwRQg7XFwnXuTrassCg_CyT69SHR';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);