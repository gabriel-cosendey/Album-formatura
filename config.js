/* ============================================================
   CONFIGURAÇÃO DO ÁLBUM — edite só este arquivo
   ============================================================ */
window.APP_CONFIG = {
  evento: {
    rotulo: "Formatura de",                 // texto pequeno acima dos nomes
    homenageadas: "Samira & Yasmin",
    subtitulo: "Turma 2026",                // curso / turma
    data: "12 de dezembro de 2026",
    convite: "Registre este momento com a gente. Tire suas fotos e elas vão direto para o álbum das formandas."
  },

  // Endereço público da página dos convidados (o que vai no QR Code).
  // Deixe vazio para usar automaticamente o endereço onde o app está hospedado.
  urlPublica: "",

  // ---- Supabase (onde as fotos ficam guardadas) ----
  // Vazio = MODO DEMONSTRAÇÃO (fotos ficam só no próprio aparelho, para testar)
  supabaseUrl: "https://nrvplppdgecbnxqcxqvi.supabase.co",
  supabaseAnonKey: "sb_publishable_CE2zWwyeVTJohlw6DPbPlA_sszPHS-L",
  bucket: "fotos",

  // ---- Google Drive (botão "Enviar ao Drive" no admin) ----
  // ID do cliente OAuth do Google Cloud (tipo "Aplicativo da Web"). Veja o LEIAME.md
  googleClientId: "479122417577-ke052tadqemuf81ddpdsffrd6a2r1q9f.apps.googleusercontent.com",

  // ---- Qualidade das fotos ----
  ladoMaximo: 2560,      // px do maior lado da foto enviada
  qualidadeJpeg: 0.88,
  ladoMiniatura: 520
};
