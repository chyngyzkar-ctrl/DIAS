// Подключение библиотеки Supabase через CDN
// (эта строка нужна, чтобы сайт работал на GitHub)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

//  URL!
const SUPABASE_URL = 'https://sbyoqlsyxhgxjetyxreo.supabase.co';

// Твой ключ (Publishable key)
const SUPABASE_KEY = 'sb_publishable_DGfUcWpc7g2d5adw9I9fAg_CNuR3-eh'; 

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);