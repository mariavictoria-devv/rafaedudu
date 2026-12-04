// Ligação com o banco de dados (Supabase).
// Esta chave "publishable" foi feita pra ficar no site: ela só permite o que as
// regras de segurança do banco deixam. Nunca coloque aqui a chave "secret".
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://djabkufjefgroylpnuew.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_nm2sgrWYkoczSl1kyRgZ6w_tewJ7MZF';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
