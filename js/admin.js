(() => {
  const C = window.APP_CONFIG;
  const ev = C.evento;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  $$("[data-i]").forEach(el => el.insertAdjacentHTML("afterbegin", ICONES[el.dataset.i]));
  $("#cab-nomes").innerHTML = esc(ev.homenageadas).replace(/\s*&amp;\s*/, ' <span class="amp">&amp;</span> ');
  const linhaEvento = [ev.rotulo.replace(/\s+de$/i, ""), ev.subtitulo, ev.data].filter(Boolean).join(" · ");
  $("#demo-aviso").textContent = linhaEvento;
  document.title = `Álbum · ${ev.homenageadas}`;

  /* ---------- Estado ---------- */
  let fotos = [];
  let filtro = null;            // chave da pessoa ou null
  let selecionando = false;
  const selecionadas = new Set();

  const chave = nome => (nome || "Sem nome").trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const visiveis = () => (filtro ? fotos.filter(f => chave(f.autor) === filtro) : fotos);
  function pessoas() {
    const m = new Map();
    fotos.forEach(f => {
      const k = chave(f.autor);
      if (!m.has(k)) m.set(k, { k, nome: (f.autor || "Sem nome").trim(), n: 0 });
      m.get(k).n++;
    });
    return [...m.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt-BR"));
  }
  const tons = ["#1a1712", "#a8813f", "#c9a253", "#3b332a", "#8a6a35", "#6f675a", "#b8925a"];
  const tom = k => tons[[...k].reduce((a, c) => a + c.charCodeAt(0), 0) % tons.length];
  const iniciais = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();

  const fmtHora = iso => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("on"), 3200);
  }

  /* ---------- Login ---------- */
  async function iniciar() {
    if (Store.modo === "demo") {
      $("#demo-aviso").innerHTML = `${esc(linhaEvento)}<br><b>Modo demonstração</b> · fotos deste aparelho`;
      return abrirPainel();
    }
    const s = await Store.sessao();
    if (s) abrirPainel(); else $("#login").classList.remove("hidden");
  }
  $("#form-login").addEventListener("submit", async e => {
    e.preventDefault();
    $("#l-erro").textContent = "";
    const b = e.submitter; b.disabled = true; b.textContent = "Entrando…";
    try {
      await Store.entrar($("#l-email").value.trim(), $("#l-senha").value);
      $("#login").classList.add("hidden");
      abrirPainel();
    } catch (err) {
      $("#l-erro").textContent = "E-mail ou senha incorretos.";
    } finally { b.disabled = false; b.textContent = "Entrar"; }
  });
  $("#b-sair").addEventListener("click", async () => { await Store.sair(); location.reload(); });

  async function abrirPainel() {
    $("#painel").classList.remove("hidden");
    if (Store.modo !== "demo") $("#b-sair").classList.remove("hidden");
    await carregar(true);
    setInterval(() => { if (!document.hidden && !algumaJanelaAberta()) carregar(false); }, 30000);
  }
  const algumaJanelaAberta = () => $$(".veu.on, .lightbox.on").length > 0;

  async function carregar(mostrarErro) {
    const b = $("#b-atualizar svg");
    b && b.animate([{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], { duration: 700 });
    try {
      const novas = await Store.listar();
      const antigas = new Map(fotos.map(f => [f.id, f]));
      novas.forEach(f => { const a = antigas.get(f.id); if (a) f.mini = a.mini; });
      const mudou = novas.length !== fotos.length || novas.some((f, i) => !fotos[i] || fotos[i].id !== f.id);
      const chegaram = novas.filter(f => !antigas.has(f.id)).length;
      fotos = novas;
      [...selecionadas].forEach(id => { if (!antigas.has(id) && !fotos.some(f => f.id === id)) selecionadas.delete(id); });
      if (mudou) render();
      if (!mostrarErro && chegaram) toast(chegaram === 1 ? "Chegou 1 foto nova ✦" : `Chegaram ${chegaram} fotos novas ✦`);
    } catch (err) {
      console.error(err);
      if (mostrarErro) toast("Não foi possível carregar as fotos.");
    }
  }
  $("#b-atualizar").addEventListener("click", () => carregar(true));

  /* ---------- Render ---------- */
  function render() {
    const ps = pessoas();
    if (filtro && !ps.some(p => p.k === filtro)) filtro = null;
    $("#n-fotos").textContent = fotos.length;
    $("#n-pessoas").textContent = ps.length;

    $("#chips").innerHTML =
      `<button class="pilula chip ${!filtro ? "on" : ""}" data-k="">Todas <span class="qtd">${fotos.length}</span></button>` +
      ps.map(p => `<button class="pilula chip ${filtro === p.k ? "on" : ""}" data-k="${esc(p.k)}" style="padding-left:8px">
        <span class="avatar" style="background:${tom(p.k)};margin-left:0">${esc(iniciais(p.nome))}</span>${esc(p.nome)} <span class="qtd">${p.n}</span></button>`).join("");

    const pessoa = filtro && ps.find(p => p.k === filtro);
    $("#titulo-filtro").innerHTML = pessoa ? `Fotos de <em>${esc(pessoa.nome)}</em>` : "Todas as <em>fotos</em>";

    const lista = visiveis();
    $("#vazio").classList.toggle("hidden", fotos.length > 0);
    $("#galeria").innerHTML = lista.map((f, i) => `
      <button class="figurinha foto ${selecionadas.has(f.id) ? "sel" : ""}" data-id="${f.id}" style="animation-delay:${Math.min(i, 20) * 25}ms">
        <span class="corpo">
          <img src="${f.mini}" alt="Foto de ${esc(f.autor)}" loading="lazy" ${f.largura ? `width="${f.largura}" height="${f.altura}"` : ""}>
          <span class="info"><b>${esc(f.autor)}</b><span>${fmtHora(f.criado_em)}</span></span>
          <span class="faixa" style="background:${tom(chave(f.autor))}"></span>
        </span>
        <span class="marca">${ICONES.check}</span>
      </button>`).join("");
    atualizarSelecao();
  }

  $("#chips").addEventListener("click", e => {
    const c = e.target.closest(".chip");
    if (!c) return;
    filtro = c.dataset.k || null;
    render();
  });

  /* ---------- Seleção ---------- */
  function atualizarSelecao() {
    document.body.classList.toggle("selecionando", selecionando);
    $("#barra-sel").classList.toggle("on", selecionando);
    $("#n-sel").textContent = selecionadas.size;
    $("#s-exportar").disabled = $("#s-excluir").disabled = !selecionadas.size;
    $("#b-selecionar span:last-child").textContent = selecionando ? "Concluir" : "Selecionar";
    const todasVis = visiveis().length && visiveis().every(f => selecionadas.has(f.id));
    $("#s-todas span").textContent = todasVis ? "Nenhuma" : "Todas";
  }
  function alternar(id, el) {
    selecionadas.has(id) ? selecionadas.delete(id) : selecionadas.add(id);
    el.classList.toggle("sel", selecionadas.has(id));
    atualizarSelecao();
  }
  $("#b-selecionar").addEventListener("click", () => {
    selecionando = !selecionando;
    if (!selecionando) { selecionadas.clear(); $$(".foto.sel").forEach(e => e.classList.remove("sel")); }
    atualizarSelecao();
  });
  $("#s-fechar").addEventListener("click", () => $("#b-selecionar").click());
  $("#s-todas").addEventListener("click", () => {
    const vis = visiveis();
    const todas = vis.every(f => selecionadas.has(f.id));
    vis.forEach(f => (todas ? selecionadas.delete(f.id) : selecionadas.add(f.id)));
    $$(".foto").forEach(el => el.classList.toggle("sel", selecionadas.has(el.dataset.id)));
    atualizarSelecao();
  });
  $("#galeria").addEventListener("click", e => {
    const el = e.target.closest(".foto");
    if (!el) return;
    if (selecionando || e.target.closest(".marca") || e.shiftKey || e.metaKey || e.ctrlKey) {
      if (!selecionando) { selecionando = true; }
      return alternar(el.dataset.id, el);
    }
    abrirLightbox(visiveis().findIndex(f => f.id === el.dataset.id));
  });
  $("#s-exportar").addEventListener("click", () => abrirExportar("sel"));
  $("#s-excluir").addEventListener("click", () => {
    const lista = fotos.filter(f => selecionadas.has(f.id));
    confirmarExclusao(lista);
  });

  /* ---------- Excluir ---------- */
  let aoConfirmar = null;
  function confirmarExclusao(lista) {
    if (!lista.length) return;
    $("#conf-titulo").textContent = lista.length === 1 ? "Excluir esta foto?" : `Excluir ${lista.length} fotos?`;
    $("#conf-texto").textContent = "Elas saem do álbum para sempre. Se ainda não baixou, exporte antes.";
    aoConfirmar = async () => {
      const b = $("#conf-sim"); b.disabled = true; b.textContent = "Excluindo…";
      try {
        await Store.excluir(lista);
        const ids = new Set(lista.map(f => f.id));
        fotos = fotos.filter(f => !ids.has(f.id));
        ids.forEach(id => selecionadas.delete(id));
        render();
        toast(lista.length === 1 ? "Foto excluída." : `${lista.length} fotos excluídas.`);
        fechar("#veu-conf");
        if ($("#lb").classList.contains("on")) {
          const vis = visiveis();
          if (!vis.length) fecharLightbox(); else mostrarNoLightbox(Math.min(lbIdx, vis.length - 1));
        }
      } catch (err) {
        console.error(err); toast("Não foi possível excluir.");
      } finally { b.disabled = false; b.textContent = "Excluir"; }
    };
    abrir("#veu-conf");
  }
  $("#conf-sim").addEventListener("click", () => aoConfirmar && aoConfirmar());
  $("#conf-nao").addEventListener("click", () => fechar("#veu-conf"));

  /* ---------- Janelas ---------- */
  const abrir = s => $(s).classList.add("on");
  const fechar = s => $(s).classList.remove("on");
  $$(".veu").forEach(v => v.addEventListener("click", e => { if (e.target === v && !ocupado) v.classList.remove("on"); }));

  /* ---------- Lightbox ---------- */
  let lbIdx = 0;
  function abrirLightbox(i) { abrir("#lb"); mostrarNoLightbox(i); }
  function fecharLightbox() { fechar("#lb"); $("#lb-img").removeAttribute("src"); }
  async function mostrarNoLightbox(i) {
    const vis = visiveis();
    if (!vis.length) return fecharLightbox();
    lbIdx = (i + vis.length) % vis.length;
    const f = vis[lbIdx];
    $("#lb-autor").textContent = f.autor;
    $("#lb-hora").textContent = fmtHora(f.criado_em);
    $("#lb-pos").textContent = `${lbIdx + 1} de ${vis.length}`;
    const img = $("#lb-img");
    img.src = f.mini;
    try {
      const url = f.completa || (f.completa = await Store.urlCompleta(f));
      if (vis[lbIdx] === f) { const pre = new Image(); pre.onload = () => { if (vis[lbIdx] === f) img.src = url; }; pre.src = url; }
    } catch (_) {}
  }
  $("#lb-fechar").addEventListener("click", fecharLightbox);
  $("#lb-ant").addEventListener("click", () => mostrarNoLightbox(lbIdx - 1));
  $("#lb-prox").addEventListener("click", () => mostrarNoLightbox(lbIdx + 1));
  $("#lb-excluir").addEventListener("click", () => confirmarExclusao([visiveis()[lbIdx]]));
  $("#lb-baixar").addEventListener("click", async () => {
    const f = visiveis()[lbIdx];
    try { salvarBlob(await Store.baixarBlob(f), nomesDeArquivo([f], false).get(f.id)); }
    catch (_) { toast("Não foi possível baixar."); }
  });
  document.addEventListener("keydown", e => {
    if (!$("#lb").classList.contains("on")) {
      if (e.key === "Escape") $$(".veu.on").forEach(v => !ocupado && v.classList.remove("on"));
      return;
    }
    if (e.key === "Escape") fecharLightbox();
    if (e.key === "ArrowLeft") mostrarNoLightbox(lbIdx - 1);
    if (e.key === "ArrowRight") mostrarNoLightbox(lbIdx + 1);
  });
  let toqueX = null;
  $("#lb").addEventListener("touchstart", e => (toqueX = e.touches[0].clientX), { passive: true });
  $("#lb").addEventListener("touchend", e => {
    if (toqueX == null) return;
    const dx = e.changedTouches[0].clientX - toqueX; toqueX = null;
    if (Math.abs(dx) > 50) mostrarNoLightbox(lbIdx + (dx < 0 ? 1 : -1));
  });

  /* ---------- Nomes dos arquivos ---------- */
  const limpar = t => t.replace(/&/g, " e ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, " ") || "Sem nome";
  function nomesDeArquivo(lista, porPessoa) {
    const ordem = [...lista].sort((a, b) => a.criado_em.localeCompare(b.criado_em));
    const cont = new Map();
    const out = new Map();
    ordem.forEach(f => {
      const pessoa = limpar(f.autor);
      const n = (cont.get(pessoa) || 0) + 1; cont.set(pessoa, n);
      const d = new Date(f.criado_em);
      const p2 = x => String(x).padStart(2, "0");
      const carimbo = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}h${p2(d.getMinutes())}`;
      out.set(f.id, porPessoa ? `${carimbo} - ${String(n).padStart(3, "0")}.jpg` : `${carimbo} - ${pessoa} ${String(n).padStart(3, "0")}.jpg`);
    });
    return out;
  }
  let emMoldura = false;
  try { emMoldura = window.self !== window.top; } catch (_) { emMoldura = true; }
  async function salvarBlob(blob, nome) {
    if (emMoldura && window.claude && window.claude.use) {
      const dl = await window.claude.use("downloads").catch(() => null);
      if (dl) {
        try { await dl.save({ filename: nome, data: blob }); }
        catch (_) {
          try { await dl.save({ filename: nome, data: new Uint8Array(await blob.arrayBuffer()) }); }
          catch (e) { toast("O download foi cancelado."); }
        }
        return;
      }
    }
    salvarBlobDireto(blob, nome);
  }
  function salvarBlobDireto(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function emParalelo(lista, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, lista.length) }, async () => {
      while (i < lista.length) { const idx = i++; await fn(lista[idx], idx); }
    }));
  }

  /* ---------- Exportar ---------- */
  let escopo = "todas", destino = "zip", ocupado = false;
  const nomeAlbumPadrao = `${ev.rotulo} ${ev.homenageadas}`.replace(/\s+/g, " ").trim();

  function listaDoEscopo() {
    if (escopo === "sel") return fotos.filter(f => selecionadas.has(f.id));
    if (escopo === "filtro") return visiveis();
    return fotos;
  }
  function abrirExportar(pref) {
    escopo = pref || (selecionadas.size ? "sel" : filtro ? "filtro" : "todas");
    $("#exp-nome").value = nomeAlbumPadrao;
    $("#exp-estado").textContent = "";
    $("#exp-prog").classList.add("hidden");
    atualizarExportar();
    abrir("#veu-exp");
  }
  function atualizarExportar() {
    const segs = $$("#exp-escopo button");
    segs.forEach(b => {
      const v = b.dataset.v;
      b.disabled = (v === "sel" && !selecionadas.size) || (v === "filtro" && !filtro);
      b.classList.toggle("on", v === escopo);
    });
    const pessoa = filtro && pessoas().find(p => p.k === filtro);
    segs[1].textContent = pessoa ? `De ${pessoa.nome.split(" ")[0]}` : "Desta pessoa";
    segs[0].textContent = selecionadas.size ? `Selecionadas (${selecionadas.size})` : "Selecionadas";
    $$(".opcao").forEach(o => o.classList.toggle("on", o.dataset.dest === destino));
    const n = listaDoEscopo().length;
    $("#exp-desc").textContent = n === 1 ? "1 foto será exportada." : `${n} fotos serão exportadas.`;
    const semDrive = destino === "drive" && !C.googleClientId;
    $("#exp-aviso").classList.toggle("hidden", !semDrive);
    $("#exp-aviso").innerHTML = semDrive
      ? "Para enviar ao Google Drive, preencha <b>googleClientId</b> no arquivo <b>config.js</b> (o passo a passo está no LEIAME). Enquanto isso, use “Baixar”."
      : "";
    const ir = $("#exp-ir");
    ir.textContent = destino === "zip" ? "Baixar .zip" : "Enviar ao Drive";
    ir.disabled = !n || semDrive;
  }
  $("#exp-escopo").addEventListener("click", e => { const b = e.target.closest("button"); if (b && !b.disabled && !ocupado) { escopo = b.dataset.v; atualizarExportar(); } });
  $$(".opcao").forEach(o => o.addEventListener("click", () => { if (!ocupado) { destino = o.dataset.dest; atualizarExportar(); } }));
  $("#b-exportar").addEventListener("click", () => abrirExportar());
  $("#exp-cancelar").addEventListener("click", () => { if (!ocupado) fechar("#veu-exp"); });

  function progresso(feito, total, txt) {
    $("#exp-prog").classList.remove("hidden");
    $("#exp-prog i").style.width = `${total ? (feito / total) * 100 : 0}%`;
    $("#exp-estado").textContent = txt;
  }

  $("#exp-ir").addEventListener("click", async () => {
    const lista = listaDoEscopo();
    if (!lista.length || ocupado) return;
    const nomeAlbum = limpar($("#exp-nome").value || nomeAlbumPadrao);
    const porPessoa = $("#exp-pastas").checked;
    ocupado = true;
    const ir = $("#exp-ir"); ir.disabled = true;
    $("#exp-cancelar").disabled = true;
    try {
      if (destino === "zip") await exportarZip(lista, nomeAlbum, porPessoa);
      else await exportarDrive(lista, nomeAlbum, porPessoa);
    } catch (err) {
      console.error(err);
      $("#exp-estado").textContent = err && err.message === "cancelado"
        ? "Autorização do Google cancelada."
        : "Algo deu errado. Tente de novo.";
    } finally {
      ocupado = false; ir.disabled = false; $("#exp-cancelar").disabled = false;
    }
  });

  async function exportarZip(lista, nomeAlbum, porPessoa) {
    const zip = new JSZip();
    const nomes = nomesDeArquivo(lista, porPessoa);
    let feitas = 0;
    progresso(0, lista.length, "Preparando fotos…");
    await emParalelo(lista, 4, async f => {
      const blob = await Store.baixarBlob(f);
      const caminho = porPessoa ? `${limpar(f.autor)}/${nomes.get(f.id)}` : nomes.get(f.id);
      zip.folder(nomeAlbum).file(caminho, blob, { binary: true });
      feitas++;
      progresso(feitas, lista.length, `Juntando fotos… ${feitas} de ${lista.length}`);
    });
    const arquivo = await zip.generateAsync({ type: "blob", compression: "STORE" }, m =>
      progresso(m.percent, 100, `Gerando arquivo… ${Math.round(m.percent)}%`));
    salvarBlob(arquivo, `${nomeAlbum}.zip`);
    progresso(1, 1, `Pronto! ${lista.length} ${lista.length === 1 ? "foto baixada" : "fotos baixadas"}.`);
  }

  /* ---------- Google Drive ---------- */
  let gisPronto = null, tokenGoogle = null, tokenExpira = 0;
  function carregarGis() {
    if (gisPronto) return gisPronto;
    gisPronto = new Promise((ok, erro) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true; s.onload = ok; s.onerror = erro;
      document.head.appendChild(s);
    });
    return gisPronto;
  }
  if (C.googleClientId) carregarGis().catch(() => {});

  async function pegarToken() {
    if (tokenGoogle && Date.now() < tokenExpira - 60000) return tokenGoogle;
    await carregarGis();
    return new Promise((ok, erro) => {
      const cliente = google.accounts.oauth2.initTokenClient({
        client_id: C.googleClientId,
        scope: "https://www.googleapis.com/auth/drive.file",
        callback: r => {
          if (r.error) return erro(new Error(r.error));
          tokenGoogle = r.access_token;
          tokenExpira = Date.now() + (r.expires_in || 3600) * 1000;
          ok(tokenGoogle);
        },
        error_callback: () => erro(new Error("cancelado"))
      });
      cliente.requestAccessToken();
    });
  }
  async function drive(url, opcoes = {}) {
    const r = await fetch(url, { ...opcoes, headers: { ...(opcoes.headers || {}), Authorization: `Bearer ${tokenGoogle}` } });
    if (!r.ok) {
      if (r.status === 401) tokenGoogle = null;
      throw new Error(`Drive ${r.status}: ${await r.text()}`);
    }
    return r.json();
  }
  const criarPasta = (nome, pai) => drive("https://www.googleapis.com/drive/v3/files?fields=id,webViewLink", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nome, mimeType: "application/vnd.google-apps.folder", ...(pai ? { parents: [pai] } : {}) })
  });
  function enviarArquivo(blob, nome, pai, quando) {
    const corpo = new FormData();
    const meta = { name: nome, parents: [pai], mimeType: "image/jpeg" };
    if (quando) meta.createdTime = quando;
    corpo.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" }));
    corpo.append("file", blob, nome);
    return drive("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", body: corpo });
  }

  async function exportarDrive(lista, nomeAlbum, porPessoa) {
    progresso(0, lista.length, "Aguardando autorização do Google…");
    await pegarToken();
    progresso(0, lista.length, "Criando o álbum no Drive…");
    const raiz = await criarPasta(nomeAlbum);
    const pastas = new Map();
    if (porPessoa) {
      for (const nome of [...new Set(lista.map(f => limpar(f.autor)))]) {
        pastas.set(nome, (await criarPasta(nome, raiz.id)).id);
      }
    }
    const nomes = nomesDeArquivo(lista, porPessoa);
    let feitas = 0; const falhas = [];
    await emParalelo(lista, 3, async f => {
      for (let t = 0; t < 3; t++) {
        try {
          const blob = await Store.baixarBlob(f);
          if (!tokenGoogle) await pegarToken();
          await enviarArquivo(blob, nomes.get(f.id), porPessoa ? pastas.get(limpar(f.autor)) : raiz.id, f.criado_em);
          feitas++;
          progresso(feitas, lista.length, `Enviando ao Drive… ${feitas} de ${lista.length}`);
          return;
        } catch (err) {
          console.warn(err);
          await new Promise(r => setTimeout(r, 1000 * (t + 1)));
        }
      }
      falhas.push(f);
    });
    progresso(1, 1, "");
    $("#exp-estado").innerHTML =
      `Pronto! ${feitas} ${feitas === 1 ? "foto enviada" : "fotos enviadas"}` +
      (falhas.length ? ` · ${falhas.length} falharam (tente de novo com elas)` : "") +
      ` · <a href="${raiz.webViewLink}" target="_blank" rel="noopener">Abrir no Google Drive</a>`;
  }

  /* ---------- QR Code ---------- */
  const urlConvidados = () => {
    if (C.urlPublica) return C.urlPublica;
    const u = new URL("index.html", location.href);
    u.search = ""; u.hash = "";
    return u.href.replace(/index\.html$/, "");
  };

  async function desenharCartao() {
    const url = urlConvidados();
    await Promise.all([
      document.fonts.load('italic 500 120px "Cormorant Garamond"'),
      document.fonts.load('600 26px "Manrope"'),
      document.fonts.load('500 26px "Manrope"')
    ]).catch(() => {});
    const W = 1240, H = 1754;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const ouro = "#a8813f", tinta = "#1a1712", suave = "#6f675a";

    const fundo = x.createRadialGradient(W / 2, 0, 100, W / 2, 0, H);
    fundo.addColorStop(0, "#fbf6ec"); fundo.addColorStop(1, "#efe6d4");
    x.fillStyle = fundo; x.fillRect(0, 0, W, H);
    x.strokeStyle = ouro; x.lineWidth = 3; x.strokeRect(48, 48, W - 96, H - 96);
    x.lineWidth = 1.2; x.strokeRect(64, 64, W - 128, H - 128);
    // cantos
    [[64, 64], [W - 64, 64], [64, H - 64], [W - 64, H - 64]].forEach(([cx, cy]) => {
      x.save(); x.translate(cx, cy); x.rotate(Math.PI / 4); x.fillStyle = ouro; x.fillRect(-7, -7, 14, 14); x.restore();
    });

    x.textAlign = "center"; x.textBaseline = "alphabetic";
    // capelo
    x.save(); x.translate(W / 2 - 40, 170); x.scale(80 / 48, 80 / 48);
    x.strokeStyle = ouro; x.lineWidth = 1.6; x.lineJoin = "round"; x.lineCap = "round";
    ["M4 18 24 9l20 9-20 9z", "M12 21.6V31c0 2.8 5.4 5 12 5s12-2.2 12-5v-9.4", "M44 18v10"].forEach(d => x.stroke(new Path2D(d)));
    x.fillStyle = ouro; x.beginPath(); x.arc(44, 30.5, 1.7, 0, Math.PI * 2); x.fill();
    x.restore();

    const espacado = (txt, y, tam, peso, cor, esp) => {
      x.font = `${peso} ${tam}px Manrope, sans-serif`; x.fillStyle = cor;
      if ("letterSpacing" in x) { x.letterSpacing = `${esp}px`; x.fillText(txt, W / 2 + esp / 2, y); x.letterSpacing = "0px"; }
      else x.fillText(txt.split("").join(" "), W / 2, y);
    };
    espacado("ÁLBUM DA FORMATURA", 330, 24, 600, ouro, 9);

    let tam = 150;
    x.font = `italic 500 ${tam}px "Cormorant Garamond", Georgia, serif`;
    while (x.measureText(ev.homenageadas).width > W - 260 && tam > 60) { tam -= 4; x.font = `italic 500 ${tam}px "Cormorant Garamond", Georgia, serif`; }
    x.fillStyle = tinta; x.fillText(ev.homenageadas, W / 2, 470);

    espacado([ev.subtitulo, ev.data].filter(Boolean).join("  ·  "), 540, 26, 500, suave, 1.5);

    // divisor
    x.strokeStyle = ouro; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(W / 2 - 170, 600); x.lineTo(W / 2 - 22, 600); x.moveTo(W / 2 + 22, 600); x.lineTo(W / 2 + 170, 600); x.stroke();
    x.save(); x.translate(W / 2, 600); x.rotate(Math.PI / 4); x.strokeRect(-6, -6, 12, 12); x.restore();

    // QR
    const qr = qrcode(0, "M"); qr.addData(url); qr.make();
    const n = qr.getModuleCount();
    const lado = 560, caixa = lado + 80, cx0 = (W - caixa) / 2, cy0 = 660;
    x.save();
    x.shadowColor = "rgba(60,45,20,.18)"; x.shadowBlur = 40; x.shadowOffsetY = 14;
    x.fillStyle = "#fff"; x.beginPath(); x.roundRect ? x.roundRect(cx0, cy0, caixa, caixa, 28) : x.rect(cx0, cy0, caixa, caixa); x.fill();
    x.restore();
    x.strokeStyle = "rgba(168,129,63,.45)"; x.lineWidth = 1.5; x.beginPath(); x.roundRect ? x.roundRect(cx0, cy0, caixa, caixa, 28) : x.rect(cx0, cy0, caixa, caixa); x.stroke();
    const cel = lado / n, ox = cx0 + 40, oy = cy0 + 40;
    x.fillStyle = tinta;
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      if (qr.isDark(r, q)) x.fillRect(Math.floor(ox + q * cel), Math.floor(oy + r * cel), Math.ceil(cel), Math.ceil(cel));
    }

    x.font = `italic 500 54px "Cormorant Garamond", Georgia, serif`; x.fillStyle = tinta;
    x.fillText("Estamos ansiosas para ver a festa", W / 2, 1388);
    x.fillText("através dos seus olhos!", W / 2, 1448);
    x.font = `500 28px Manrope, sans-serif`; x.fillStyle = suave;
    x.fillText("Compartilhe suas fotos com a gente!", W / 2, 1514);
    x.fillText("Cada clique vira uma lembrança.", W / 2, 1556);
    espacado("✦  OBRIGADA POR FAZER PARTE!  ✦", 1640, 20, 600, ouro, 6);
    return c.toDataURL("image/png");
  }

  let cartao = null;
  async function abrirQr() {
    $("#qr-url").value = urlConvidados();
    abrir("#veu-qr");
    cartao = await desenharCartao();
    $("#qr-img").src = cartao;
  }
  $("#b-qr").addEventListener("click", abrirQr);
  $("#vazio-qr").addEventListener("click", abrirQr);
  $("#qr-copiar").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#qr-url").value); toast("Link copiado."); }
    catch (_) { $("#qr-url").select(); toast("Selecione e copie o link."); }
  });
  $("#qr-png").addEventListener("click", async () => {
    const r = await fetch(cartao || (await desenharCartao()));
    salvarBlob(await r.blob(), `QR Code - ${limpar(nomeAlbumPadrao)}.png`);
  });
  $("#qr-imprimir").addEventListener("click", async () => {
    if (emMoldura) {
      toast("Na versão de teste, baixe o PNG e imprima.");
      $("#qr-png").click();
      return;
    }
    const img = $("#impressao-img");
    img.src = cartao || (await desenharCartao());
    await img.decode().catch(() => {});
    window.print();
  });

  if (Store.modo === "demo") $("#link-convidado").classList.remove("hidden");
  iniciar();
})();
