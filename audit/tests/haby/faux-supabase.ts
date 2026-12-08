// Faux client Supabase : un seul jeton est valide ("jeton-valide" -> utilisatrice u1, plan gratuit).
export const usage: Record<string, number> = {};
export function createClient() {
  return {
    auth: { getUser: async (j: string) => ({ data: { user: j === "jeton-valide" ? { id: "u1" } : null } }) },
    from: (table: string) => {
      const q: any = { filtres: {} as Record<string, string> };
      q.select = () => q; q.eq = (c: string, v: string) => { q.filtres[c] = v; return q; };
      q.single = async () => ({ data: { plan: "free", role: "user" } });
      q.maybeSingle = async () => ({ data: usage[q.filtres.user_id] != null ? { nb: usage[q.filtres.user_id] } : null, error: null });
      q.upsert = async (r: any) => { usage[r.user_id] = r.nb; return {}; };
      return q;
    },
  };
}
