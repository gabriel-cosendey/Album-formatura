/* Camada de dados: Supabase (produção) ou IndexedDB (modo demonstração) */
(function () {
  const C = window.APP_CONFIG;
  const modo = C.supabaseUrl && C.supabaseAnonKey ? "supabase" : "demo";
  const sb = modo === "supabase" ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey) : null;

  const novoId = () =>
    crypto.randomUUID ? crypto.randomUUID()
      : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
          const r = (Math.random() * 16) | 0;
          return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
        });

  /* ---------- Imagens ---------- */
  async function carregarImagem(arquivo) {
    try {
      return await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    } catch (_) {
      return await new Promise((ok, erro) => {
        const img = new Image();
        img.onload = () => ok(img);
        img.onerror = erro;
        img.src = URL.createObjectURL(arquivo);
      });
    }
  }
  function redimensionar(img, lado, qualidade) {
    const w = img.width, h = img.height;
    const s = Math.min(1, lado / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.round(w * s);
    c.height = Math.round(h * s);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(ok => c.toBlob(b => ok({ blob: b, w: c.width, h: c.height }), "image/jpeg", qualidade));
  }
  async function prepararFoto(arquivo) {
    const img = await carregarImagem(arquivo);
    const grande = await redimensionar(img, C.ladoMaximo, C.qualidadeJpeg);
    const mini = await redimensionar(img, C.ladoMiniatura, 0.8);
    if (img.close) img.close();
    return { grande, mini };
  }

  /* ---------- IndexedDB (demo) ---------- */
  const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  let _db;
  async function db() {
    if (_db) return _db;
    const r = indexedDB.open("album-formatura-demo", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos", { keyPath: "id" });
    _db = await pedido(r);
    return _db;
  }
  // Reserva em memória, para navegadores que bloqueiam o IndexedDB
  const memoria = new Map();
  const ok = v => ({ set onsuccess(f) { setTimeout(() => f()); }, set onerror(_) {}, result: v });
  const lojaMemoria = {
    put: v => { memoria.set(v.id, v); return ok(); },
    get: id => ok(memoria.get(id)),
    getAll: () => ok([...memoria.values()]),
    delete: id => { memoria.delete(id); return ok(); }
  };
  let semIdb = false;
  async function loja(modoTx) {
    if (!semIdb) {
      try { return (await db()).transaction("fotos", modoTx).objectStore("fotos"); }
      catch (e) { console.warn("IndexedDB indisponível, usando memória", e); semIdb = true; }
    }
    return lojaMemoria;
  }
  const urlsDemo = new Map();
  const urlDe = (chave, blob) => {
    if (!urlsDemo.has(chave)) urlsDemo.set(chave, URL.createObjectURL(blob));
    return urlsDemo.get(chave);
  };

  /* ---------- API ---------- */
  const Store = {
    modo,

    async enviarFoto(arquivo, { autor, dispositivo }) {
      const { grande, mini } = await prepararFoto(arquivo);
      const id = novoId();
      const agora = new Date();
      if (modo === "demo") {
        await pedido((await loja("readwrite")).put({
          id, autor, dispositivo, criado_em: agora.toISOString(),
          largura: grande.w, altura: grande.h, blob: grande.blob, mini: mini.blob
        }));
        return id;
      }
      const dia = agora.toISOString().slice(0, 10);
      const caminho = `${dia}/${id}.jpg`;
      const miniatura = `${dia}/${id}_mini.jpg`;
      const bucket = sb.storage.from(C.bucket);
      const up1 = await bucket.upload(caminho, grande.blob, { contentType: "image/jpeg", upsert: false });
      if (up1.error) throw up1.error;
      const up2 = await bucket.upload(miniatura, mini.blob, { contentType: "image/jpeg", upsert: false });
      if (up2.error) throw up2.error;
      const ins = await sb.from("fotos").insert({
        id, autor, dispositivo, caminho, miniatura, largura: grande.w, altura: grande.h
      });
      if (ins.error) throw ins.error;
      return id;
    },

    async listar() {
      if (modo === "demo") {
        const todas = await pedido((await loja("readonly")).getAll());
        return todas
          .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
          .map(f => ({
            id: f.id, autor: f.autor, dispositivo: f.dispositivo, criado_em: f.criado_em, largura: f.largura, altura: f.altura,
            mini: urlDe(f.id + ":m", f.mini)
          }));
      }
      const { data, error } = await sb.from("fotos").select("*").order("criado_em", { ascending: false });
      if (error) throw error;
      const bucket = sb.storage.from(C.bucket);
      for (let i = 0; i < data.length; i += 100) {
        const lote = data.slice(i, i + 100);
        const r = await bucket.createSignedUrls(lote.map(f => f.miniatura || f.caminho), 60 * 60 * 6);
        if (r.error) throw r.error;
        r.data.forEach((s, j) => { lote[j].mini = s.signedUrl; });
      }
      return data;
    },

    async urlCompleta(foto) {
      if (modo === "demo") {
        const f = await pedido((await loja("readonly")).get(foto.id));
        return urlDe(foto.id + ":g", f.blob);
      }
      const r = await sb.storage.from(C.bucket).createSignedUrl(foto.caminho, 60 * 60);
      if (r.error) throw r.error;
      return r.data.signedUrl;
    },

    async baixarBlob(foto) {
      if (modo === "demo") return (await pedido((await loja("readonly")).get(foto.id))).blob;
      const r = await sb.storage.from(C.bucket).download(foto.caminho);
      if (r.error) throw r.error;
      return r.data;
    },

    async excluir(fotos) {
      if (!fotos.length) return;
      if (modo === "demo") {
        const s = await loja("readwrite");
        await Promise.all(fotos.map(f => pedido(s.delete(f.id))));
        return;
      }
      const caminhos = fotos.flatMap(f => [f.caminho, f.miniatura].filter(Boolean));
      const r1 = await sb.storage.from(C.bucket).remove(caminhos);
      if (r1.error) throw r1.error;
      const r2 = await sb.from("fotos").delete().in("id", fotos.map(f => f.id));
      if (r2.error) throw r2.error;
    },

    /* ---------- Login do admin ---------- */
    async sessao() {
      if (modo === "demo") return { demo: true };
      const { data } = await sb.auth.getSession();
      return data.session;
    },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha });
      if (error) throw error;
    },
    async sair() { if (sb) await sb.auth.signOut(); }
  };

  window.Store = Store;
})();
