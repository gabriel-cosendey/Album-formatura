(() => {
  const C = window.APP_CONFIG;
  const $ = s => document.querySelector(s);

  /* ---------- Ícones e textos do evento ---------- */
  document.querySelectorAll("[data-i]").forEach(el => el.insertAdjacentHTML("afterbegin", ICONES[el.dataset.i]));
  const ev = C.evento;
  $("#ev-nomes").innerHTML = esc(ev.homenageadas).replace(/\s*&amp;\s*/, ' <span class="amp">&amp;</span><br>');
  $("#ev-sub").innerHTML = [ev.subtitulo, ev.data].filter(Boolean).map(esc).join(" · ");
  $("#ev-convite").textContent = "Vai direto pro álbum das formandas";
  document.title = `${ev.rotulo} ${ev.homenageadas} · Álbum`;
  if (Store.modo === "demo") $("#banner-demo").classList.remove("hidden");

  function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  /* ---------- Estado ---------- */
  const LS = { nome: "album.nome", disp: "album.dispositivo", enviadas: "album.enviadas" };
  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} }
  };
  let dispositivo = ls.get(LS.disp);
  if (!dispositivo) { dispositivo = Math.random().toString(36).slice(2, 10); ls.set(LS.disp, dispositivo); }
  let nome = ls.get(LS.nome) || "";
  let fotos = []; // { id, blob, url, sel }
  let acaoDepoisDoNome = null;

  /* ---------- Telas ---------- */
  function mostrar(id) {
    document.querySelectorAll(".tela").forEach(t => t.classList.toggle("on", t.id === id));
    window.scrollTo(0, 0);
    if (Store.modo === "demo") $("#banner-demo").classList.toggle("hidden", id !== "t-inicio");
    if (id === "t-inicio") atualizarInicio();
  }

  function atualizarInicio() {
    $("#btn-trocar-nome").classList.toggle("hidden", !nome);
    $("#quem-nome").textContent = nome;
    const n = +(ls.get(LS.enviadas) || 0);
    $("#n-enviadas").textContent = n;
    $("#rot-enviadas").textContent = n === 1 ? "foto sua no álbum" : "fotos suas no álbum";
    const p = $("#btn-pendentes");
    p.classList.toggle("hidden", !fotos.length);
    if (fotos.length) {
      $("#pend-img").src = fotos[fotos.length - 1].url;
      $("#pend-txt").innerHTML = `<b>${fotos.length} ${fotos.length === 1 ? "foto não enviada" : "fotos não enviadas"}</b>Toque para revisar e colar no álbum`;
    }
  }

  let toastT;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("on"), 3200);
  }

  /* ---------- Nome ---------- */
  function exigirNome(acao) {
    if (nome) return acao();
    acaoDepoisDoNome = acao;
    abrirNome();
  }
  function abrirNome() {
    $("#campo-nome").value = nome;
    $("#veu-nome").classList.add("on");
    setTimeout(() => $("#campo-nome").focus(), 300);
  }
  $("#veu-nome").addEventListener("click", e => { if (e.target.id === "veu-nome") $("#veu-nome").classList.remove("on"); });
  $("#form-nome").addEventListener("submit", e => {
    e.preventDefault();
    const v = $("#campo-nome").value.trim().replace(/\s+/g, " ");
    if (!v) return;
    nome = v.slice(0, 40);
    ls.set(LS.nome, nome);
    $("#veu-nome").classList.remove("on");
    atualizarInicio();
    const a = acaoDepoisDoNome; acaoDepoisDoNome = null;
    if (a) setTimeout(a, 250);
  });
  $("#btn-trocar-nome").addEventListener("click", abrirNome);

  /* ---------- Câmera ---------- */
  const video = $("#video");
  let fluxo = null;
  let frente = false;
  let emMoldura = false;
  try { emMoldura = window.self !== window.top; } catch (_) { emMoldura = true; }
  const temCameraAoVivo = !emMoldura && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext;

  async function abrirCamera() {
    if (!temCameraAoVivo) return $("#in-camera").click();
    try {
      await ligarFluxo();
      mostrar("t-camera");
      atualizarCamera();
    } catch (err) {
      console.warn(err);
      pararFluxo();
      toast("Vamos abrir a câmera do seu celular.");
      $("#in-camera").click();
    }
  }
  async function ligarFluxo() {
    pararFluxo();
    fluxo = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: frente ? "user" : "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } }
    });
    video.srcObject = fluxo;
    video.classList.toggle("espelho", frente);
    await video.play().catch(() => {});
  }
  function pararFluxo() {
    if (fluxo) fluxo.getTracks().forEach(t => t.stop());
    fluxo = null;
    video.srcObject = null;
  }
  function fecharCamera(destino) {
    pararFluxo();
    mostrar(destino || (fotos.length ? "t-revisao" : "t-inicio"));
    if (destino !== "t-inicio" && fotos.length) renderRevisao();
  }

  function atualizarCamera() {
    const n = fotos.length;
    $("#cam-cont").innerHTML = n ? `<b>${n}</b> ${n === 1 ? "foto" : "fotos"}` : "Toque para fotografar";
    const u = $("#cam-ultima");
    u.innerHTML = n ? `<img src="${fotos[n - 1].url}" alt="">` : "";
    $("#cam-ok").disabled = !n;
  }

  $("#disparador").addEventListener("click", () => {
    if (!video.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    const ctx = c.getContext("2d");
    if (frente) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0);
    const f = $("#flash");
    f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
    if (navigator.vibrate) navigator.vibrate(12);
    c.toBlob(blob => {
      adicionar([blob]);
      atualizarCamera();
      const u = $("#cam-ultima");
      u.classList.remove("pulo"); void u.offsetWidth; u.classList.add("pulo");
    }, "image/jpeg", 0.93);
  });
  $("#cam-virar").addEventListener("click", async () => {
    frente = !frente;
    try { await ligarFluxo(); } catch (_) { frente = !frente; toast("Não foi possível trocar de câmera."); await ligarFluxo().catch(() => {}); }
  });
  $("#cam-fechar").addEventListener("click", () => fecharCamera());
  $("#cam-ok").addEventListener("click", () => fecharCamera("t-revisao"));
  $("#cam-ultima").addEventListener("click", () => { if (fotos.length) fecharCamera("t-revisao"); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && fluxo) pararFluxo();
    else if (!document.hidden && $("#t-camera").classList.contains("on")) ligarFluxo().catch(() => fecharCamera());
  });

  /* ---------- Entrada por arquivo (câmera nativa e galeria) ---------- */
  $("#in-camera").addEventListener("change", e => {
    const arq = [...e.target.files];
    e.target.value = "";
    if (!arq.length) return;
    adicionar(arq);
    mostrar("t-revisao");
    renderRevisao();
  });
  $("#in-galeria").addEventListener("change", e => {
    const arq = [...e.target.files].filter(f => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    e.target.value = "";
    if (!arq.length) return;
    adicionar(arq);
    mostrar("t-revisao");
    renderRevisao();
  });

  function adicionar(blobs) {
    blobs.forEach(b => fotos.push({ id: Math.random().toString(36).slice(2), blob: b, url: URL.createObjectURL(b), sel: true }));
  }

  /* ---------- Revisão ---------- */
  function renderRevisao() {
    const g = $("#grade-rev");
    g.innerHTML = fotos.map(f => `
      <button class="miniatura ${f.sel ? "sel" : ""}" data-id="${f.id}" aria-pressed="${f.sel}">
        <span class="corpo"><img src="${f.url}" alt="" loading="lazy"></span>
        <span class="marca">${ICONES.check}</span>
      </button>`).join("") + `
      <button class="add-tile" id="rev-mais-cam">${ICONES.camera}Tirar mais</button>
      <button class="add-tile" id="rev-mais-gal">${ICONES.galeria}Da galeria</button>`;
    atualizarBarra();
  }
  function atualizarBarra() {
    const n = fotos.filter(f => f.sel).length;
    const b = $("#btn-enviar");
    b.disabled = !n;
    b.textContent = n ? `Enviar ${n} ${n === 1 ? "foto" : "fotos"} para o álbum` : "Escolha ao menos uma foto";
    $("#rev-tudo").textContent = n === fotos.length && n ? "Desmarcar" : "Marcar todas";
  }
  $("#grade-rev").addEventListener("click", e => {
    if (e.target.closest("#rev-mais-cam")) return abrirCamera();
    if (e.target.closest("#rev-mais-gal")) return $("#in-galeria").click();
    const el = e.target.closest(".miniatura");
    if (!el) return;
    const f = fotos.find(x => x.id === el.dataset.id);
    f.sel = !f.sel;
    el.classList.toggle("sel", f.sel);
    el.setAttribute("aria-pressed", f.sel);
    atualizarBarra();
  });
  $("#rev-tudo").addEventListener("click", () => {
    const todas = fotos.every(f => f.sel);
    fotos.forEach(f => (f.sel = !todas));
    renderRevisao();
  });
  $("#rev-voltar").addEventListener("click", () => mostrar("t-inicio"));
  $("#btn-pendentes").addEventListener("click", () => { mostrar("t-revisao"); renderRevisao(); });

  /* ---------- Envio ---------- */
  $("#btn-enviar").addEventListener("click", () => exigirNome(enviar));

  async function enviar() {
    const fila = fotos.filter(f => f.sel);
    if (!fila.length) return;
    mostrar("t-envio");
    let feitas = 0;
    const falhas = [];
    const pintar = () => {
      $("#anel-num").innerHTML = `${feitas}<small>/${fila.length}</small>`;
      $("#barra-prog").style.width = `${(feitas / fila.length) * 100}%`;
    };
    pintar();

    let i = 0;
    const trabalhador = async () => {
      while (i < fila.length) {
        const f = fila[i++];
        let ok = false;
        for (let t = 0; t < 3 && !ok; t++) {
          try {
            await Store.enviarFoto(f.blob, { autor: nome, dispositivo });
            ok = true;
          } catch (err) {
            console.warn("Falha ao enviar", err);
            await new Promise(r => setTimeout(r, 800 * (t + 1)));
          }
        }
        if (ok) { feitas++; f.enviada = true; pintar(); } else falhas.push(f);
      }
    };
    await Promise.all([trabalhador(), trabalhador()]);

    const ultimaEnviada = fila.filter(f => f.enviada).pop();
    if (ultimaEnviada) {
      const velha = $("#fim-img").src;
      if (velha && velha.startsWith("blob:")) URL.revokeObjectURL(velha);
      $("#fim-img").src = ultimaEnviada.url;
    }
    fotos.filter(f => f.enviada && f !== ultimaEnviada).forEach(f => URL.revokeObjectURL(f.url));
    fotos = fotos.filter(f => !f.enviada);
    ls.set(LS.enviadas, (+(ls.get(LS.enviadas) || 0)) + feitas);

    if (!feitas) {
      toast("Não conseguimos enviar agora. Confira sua internet e tente de novo.");
      mostrar("t-revisao"); renderRevisao();
      return;
    }
    const primeiro = nome.split(" ")[0];
    $("#fim-titulo").textContent = `Valeu, ${primeiro}!`;
    $("#fim-texto").textContent = feitas === 1
      ? "Sua foto já está colada no álbum da formatura."
      : `Suas ${feitas} fotos já estão coladas no álbum da formatura.`;
    if (falhas.length) $("#fim-texto").textContent += ` ${falhas.length} não ${falhas.length === 1 ? "foi enviada" : "foram enviadas"} — ${falhas.length === 1 ? "ela continua" : "elas continuam"} aqui para tentar de novo.`;
    mostrar("t-fim");
    confete();
  }
  $("#fim-mais").addEventListener("click", () => { mostrar("t-inicio"); abrirCamera(); });
  $("#fim-inicio").addEventListener("click", () => mostrar("t-inicio"));

  window.addEventListener("beforeunload", e => {
    if (fotos.length) { e.preventDefault(); e.returnValue = ""; }
  });

  /* ---------- Botões do início ---------- */
  $("#btn-camera").addEventListener("click", () => exigirNome(abrirCamera));
  $("#btn-galeria").addEventListener("click", () => exigirNome(() => $("#in-galeria").click()));

  /* ---------- Confete dourado ---------- */
  function confete() {
    const cv = $("#confete");
    const ctx = cv.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const cores = ["#c9a253", "#a8813f", "#1a1712", "#e6cf98"];
    const ps = Array.from({ length: 110 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 60, y: innerHeight * 0.34,
      vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 12 - 4,
      r: Math.random() * 6 + 3, a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
      c: cores[(Math.random() * cores.length) | 0], forma: Math.random() < 0.5
    }));
    let t0 = performance.now();
    (function quadro(t) {
      const dt = Math.min(2, (t - t0) / 16.7); t0 = t;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let vivos = 0;
      ps.forEach(p => {
        p.vy += 0.32 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y < innerHeight + 20) vivos++;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
        if (p.forma) ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        else { ctx.beginPath(); ctx.moveTo(0, -p.r / 2); ctx.lineTo(p.r / 2, 0); ctx.lineTo(0, p.r / 2); ctx.lineTo(-p.r / 2, 0); ctx.fill(); }
        ctx.restore();
      });
      if (vivos) requestAnimationFrame(quadro); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(t0);
  }

  /* ---------- PWA ---------- */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  /* ---------- Álbum dos convidados (só ver) ---------- */
  let albumFotos = [];
  let albumFiltro = "todas";
  let albumTimer = null;
  let lbIdx = 0;
  const fmtHora = iso => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const visiveisAlbum = () => albumFiltro === "minhas" ? albumFotos.filter(f => f.dispositivo === dispositivo) : albumFotos;

  function abrirAlbum(filtro) {
    if (filtro) albumFiltro = filtro;
    mostrar("t-album");
    if (!albumFotos.length) {
      $("#album-grade").innerHTML = [220, 160, 260, 190, 240, 170].map(h => `<div class="esqueleto" style="height:${h}px"></div>`).join("");
    }
    carregarAlbum(true);
    clearInterval(albumTimer);
    albumTimer = setInterval(() => {
      if (!document.hidden && $("#t-album").classList.contains("on") && !$("#lb").classList.contains("on")) carregarAlbum(false);
    }, 30000);
  }

  async function carregarAlbum(primeira) {
    try {
      const novas = await Store.listar();
      const antigas = new Map(albumFotos.map(f => [f.id, f]));
      novas.forEach(f => { const a = antigas.get(f.id); if (a) { f.mini = a.mini; f.completa = a.completa; } });
      const mudou = primeira || novas.length !== albumFotos.length || novas.some((f, i) => !albumFotos[i] || albumFotos[i].id !== f.id);
      albumFotos = novas;
      if (mudou) renderAlbum();
    } catch (err) {
      console.warn(err);
      if (primeira) {
        $("#album-grade").innerHTML = "";
        $("#album-resumo").textContent = "Não foi possível carregar agora.";
        toast("Não conseguimos abrir o álbum. Confira sua internet.");
      }
    }
  }

  function renderAlbum() {
    const pessoas = new Set(albumFotos.map(f => (f.autor || "").trim().toLowerCase())).size;
    const minhas = albumFotos.filter(f => f.dispositivo === dispositivo).length;
    $("#album-resumo").textContent = albumFotos.length
      ? `${albumFotos.length} ${albumFotos.length === 1 ? "foto" : "fotos"} de ${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"}`
      : "Nenhuma foto ainda";
    $("#seg-todas").textContent = albumFotos.length;
    $("#seg-minhas").textContent = minhas;
    document.querySelectorAll("#album-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === albumFiltro));

    const lista = visiveisAlbum();
    $("#album-vazio").classList.toggle("hidden", lista.length > 0);
    if (!lista.length) {
      const minhasVazio = albumFiltro === "minhas";
      $("#album-vazio-titulo").textContent = minhasVazio ? "Você ainda não enviou fotos" : "O álbum está esperando";
      $("#album-vazio-texto").textContent = minhasVazio
        ? "Tire uma foto e ela aparece aqui."
        : "Seja a primeira pessoa a registrar um momento da festa.";
    }
    $("#album-grade").innerHTML = lista.map((f, i) => `
      <button class="figurinha foto ${f.dispositivo === dispositivo ? "minha" : ""}" data-id="${esc(f.id)}" style="animation-delay:${Math.min(i, 20) * 25}ms">
        <span class="corpo">
          <img src="${esc(f.mini)}" alt="Foto de ${esc(f.autor)}" loading="lazy" draggable="false" ${f.largura ? `width="${+f.largura}" height="${+f.altura}"` : ""}>
          <span class="info"><b>${esc(f.autor)}</b><span>${fmtHora(f.criado_em)}</span></span>
        </span>
      </button>`).join("");
  }

  $("#album-seg").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    albumFiltro = b.dataset.v;
    renderAlbum();
    window.scrollTo(0, 0);
  });
  $("#album-grade").addEventListener("click", e => {
    const el = e.target.closest(".foto");
    if (el) abrirLightbox(visiveisAlbum().findIndex(f => f.id === el.dataset.id));
  });
  $("#album-voltar").addEventListener("click", () => { clearInterval(albumTimer); mostrar("t-inicio"); });
  $("#album-tirar").addEventListener("click", () => exigirNome(abrirCamera));
  $("#btn-album").addEventListener("click", () => abrirAlbum("todas"));
  $("#fim-album").addEventListener("click", () => abrirAlbum("minhas"));

  // Visualizador sem baixar/excluir
  function abrirLightbox(i) { $("#lb").classList.add("on"); mostrarNoLightbox(i); }
  function fecharLightbox() { $("#lb").classList.remove("on"); $("#lb-img").removeAttribute("src"); }
  async function mostrarNoLightbox(i) {
    const vis = visiveisAlbum();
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
      const pre = new Image();
      pre.onload = () => { if (visiveisAlbum()[lbIdx] === f) img.src = url; };
      pre.src = url;
    } catch (_) {}
  }
  $("#lb-fechar").addEventListener("click", fecharLightbox);
  $("#lb-ant").addEventListener("click", () => mostrarNoLightbox(lbIdx - 1));
  $("#lb-prox").addEventListener("click", () => mostrarNoLightbox(lbIdx + 1));
  document.addEventListener("keydown", e => {
    if (!$("#lb").classList.contains("on")) return;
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
  // sem menu "salvar imagem" nas fotos do álbum
  ["#album-grade", "#lb"].forEach(s => $(s).addEventListener("contextmenu", e => e.preventDefault()));

  if (Store.modo === "demo") $("#link-admin").classList.remove("hidden");
  atualizarInicio();
})();
