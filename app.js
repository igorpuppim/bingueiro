"use strict";

// Bingo de 90 pedras em cartela 5x5:
// B: 1–18, I: 19–36, N: 37–54, G: 55–72, O: 73–90.
// Cada coluna recebe 5 números distintos da sua faixa; a coluna N recebe 4,
// pois o centro é livre. Total: 24 números por cartela.
const TOTAL_PEDRAS = 90;
const TAMANHO = 5;
const CENTRO = 12; // índice da casa central numa grade 5x5 (linha 2, coluna 2)

const CHAVE_CARTELAS = "bingueiro:cartelas";
const CHAVE_NOME = "bingueiro:nome";
const CHAVE_FALTANDO = "bingueiro:pedras-faltando";
const POR_COLUNA = TOTAL_PEDRAS / TAMANHO; // 18

// ---------- Armazenamento ----------

function carregarCartelas() {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE_CARTELAS));
    return Array.isArray(dados) ? dados : [];
  } catch {
    return [];
  }
}

function salvarCartelas(cartelas) {
  localStorage.setItem(CHAVE_CARTELAS, JSON.stringify(cartelas));
}

function buscarCartela(id) {
  return carregarCartelas().find((c) => c.id === id);
}

function carregarFaltando() {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE_FALTANDO));
    return Array.isArray(dados) ? dados : [];
  } catch {
    return [];
  }
}

function salvarFaltando(pedras) {
  localStorage.setItem(CHAVE_FALTANDO, JSON.stringify([...pedras].sort((a, b) => a - b)));
}

function atualizarCartela(cartela) {
  const cartelas = carregarCartelas().map((c) => (c.id === cartela.id ? cartela : c));
  salvarCartelas(cartelas);
}

// ---------- Geração ----------

function inteiroAleatorio(max) {
  // Inteiro uniforme em [0, max) usando crypto quando disponível.
  if (window.crypto?.getRandomValues) {
    const limite = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limite);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function sortearDistintos(min, max, quantidade, excluir = new Set()) {
  // Fisher–Yates parcial sobre a faixa [min, max], ignorando os excluídos.
  const faixa = [];
  for (let n = min; n <= max; n++) if (!excluir.has(n)) faixa.push(n);
  if (faixa.length < quantidade) throw new Error("Pedras insuficientes na faixa");
  for (let i = 0; i < quantidade; i++) {
    const j = i + inteiroAleatorio(faixa.length - i);
    [faixa[i], faixa[j]] = [faixa[j], faixa[i]];
  }
  return faixa.slice(0, quantidade);
}

function faixaDaColuna(col) {
  return [col * POR_COLUNA + 1, (col + 1) * POR_COLUNA];
}

function colunaDoNumero(n) {
  return Math.floor((n - 1) / POR_COLUNA);
}

function gerarNumeros(faltando = new Set(carregarFaltando())) {
  const colunas = [];
  for (let col = 0; col < TAMANHO; col++) {
    const [min, max] = faixaDaColuna(col);
    const qtd = col === 2 ? TAMANHO - 1 : TAMANHO;
    const nums = sortearDistintos(min, max, qtd, faltando).sort((a, b) => a - b);
    if (col === 2) nums.splice(2, 0, null); // casa livre no centro
    colunas.push(nums);
  }
  // Grade em ordem de linhas: índice = linha * 5 + coluna.
  const grade = [];
  for (let lin = 0; lin < TAMANHO; lin++) {
    for (let col = 0; col < TAMANHO; col++) grade.push(colunas[col][lin]);
  }
  return grade;
}

function novoId() {
  if (window.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function criarCartela(nome) {
  const cartelas = carregarCartelas();
  const cartela = {
    id: novoId(),
    nome,
    numero: cartelas.reduce((m, c) => Math.max(m, c.numero || 0), 0) + 1,
    criadaEm: new Date().toISOString(),
    numeros: gerarNumeros(),
    marcados: [],
    finalizada: false,
  };
  cartelas.unshift(cartela);
  salvarCartelas(cartelas);
  return cartela;
}

// Registra uma pedra faltando e a troca, em todas as cartelas, por outro
// número da mesma coluna que ainda não esteja na cartela nem falte.
// Retorna quantas cartelas foram alteradas.
function informarPedraFaltando(pedra) {
  const faltando = new Set(carregarFaltando());
  if (faltando.has(pedra)) throw new Error(`A pedra ${pedra} já foi informada como faltando.`);
  faltando.add(pedra);

  const col = colunaDoNumero(pedra);
  const [min, max] = faixaDaColuna(col);
  const cartelas = carregarCartelas();
  let alteradas = 0;

  for (const c of cartelas) {
    const idx = c.numeros.indexOf(pedra);
    if (idx === -1) continue;
    const naColuna = new Set(c.numeros.filter((n, i) => n !== null && i % TAMANHO === col));
    const excluir = new Set([...faltando, ...naColuna]);
    let novo;
    try {
      [novo] = sortearDistintos(min, max, 1, excluir);
    } catch {
      throw new Error(`Não há números disponíveis na coluna ${"BINGO"[col]} para substituir a pedra ${pedra}.`);
    }
    c.numeros[idx] = novo;
    c.marcados = c.marcados.filter((m) => m !== idx); // pedra que falta nunca foi sorteada
    alteradas++;
  }

  // Só grava depois de todas as trocas darem certo.
  salvarCartelas(cartelas);
  salvarFaltando(faltando);
  return alteradas;
}

// ---------- Interface ----------

const $ = (sel) => document.querySelector(sel);

const telaInicio = $("#tela-inicio");
const telaCartela = $("#tela-cartela");
const inputNome = $("#nome");
const dialogo = $("#dialogo");

function confirmar(texto) {
  return new Promise((resolve) => {
    $("#dialogo-texto").textContent = texto;
    dialogo.returnValue = "";
    dialogo.addEventListener("close", () => resolve(dialogo.returnValue === "sim"), { once: true });
    dialogo.showModal();
  });
}

function formatarData(iso) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function renderInicio() {
  telaCartela.hidden = true;
  telaInicio.hidden = false;

  inputNome.value = localStorage.getItem(CHAVE_NOME) || "";

  const faltando = carregarFaltando();
  $("#faltando-lista").textContent = faltando.length
    ? `Pedras faltando: ${faltando.join(", ")}`
    : "Nenhuma pedra faltando.";

  const cartelas = carregarCartelas();
  const lista = $("#lista-cartelas");
  lista.replaceChildren();
  $("#lista-vazia").hidden = cartelas.length > 0;

  for (const c of cartelas) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `#/cartela/${encodeURIComponent(c.id)}`;

    const info = document.createElement("span");
    info.className = "info";
    const titulo = document.createElement("strong");
    titulo.textContent = `Cartela #${c.numero} — ${c.nome}`;
    const sub = document.createElement("small");
    sub.textContent = `${formatarData(c.criadaEm)} · ${c.marcados.length}/24 marcados`;
    info.append(titulo, sub);

    const selo = document.createElement("span");
    selo.className = "selo" + (c.finalizada ? " finalizada" : "");
    selo.textContent = c.finalizada ? "Finalizada" : "Em jogo";

    a.append(info, selo);
    li.append(a);
    lista.append(li);
  }
}

function renderCartela(id) {
  const cartela = buscarCartela(id);
  if (!cartela) {
    location.hash = "";
    return;
  }

  telaInicio.hidden = true;
  telaCartela.hidden = false;

  $("#dono").textContent = `Cartela #${cartela.numero} — ${cartela.nome}`;
  const selo = $("#status");
  selo.className = "selo" + (cartela.finalizada ? " finalizada" : "");
  selo.textContent = cartela.finalizada ? "Finalizada" : "Em jogo";
  telaCartela.classList.toggle("finalizada-grade", cartela.finalizada);

  const btnFinalizar = $("#finalizar");
  btnFinalizar.disabled = cartela.finalizada;
  btnFinalizar.textContent = cartela.finalizada ? "Cartela finalizada" : "Marcar cartela como finalizada";

  const marcados = new Set(cartela.marcados);
  const tbody = $("#grade");
  tbody.replaceChildren();

  for (let lin = 0; lin < TAMANHO; lin++) {
    const tr = document.createElement("tr");
    for (let col = 0; col < TAMANHO; col++) {
      const idx = lin * TAMANHO + col;
      const td = document.createElement("td");
      if (idx === CENTRO) {
        const livre = document.createElement("div");
        livre.className = "livre";
        livre.textContent = "LIVRE";
        td.append(livre);
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.indice = idx;
        btn.textContent = cartela.numeros[idx];
        btn.setAttribute("aria-pressed", marcados.has(idx) ? "true" : "false");
        btn.disabled = cartela.finalizada;
        td.append(btn);
      }
      tr.append(td);
    }
    tbody.append(tr);
  }

  $("#contagem").textContent = `${marcados.size} de 24 números marcados`;
  telaCartela.dataset.id = cartela.id;
}

async function aoClicarNumero(evento) {
  const btn = evento.target.closest("button[data-indice]");
  if (!btn || btn.disabled) return;

  const cartela = buscarCartela(telaCartela.dataset.id);
  if (!cartela || cartela.finalizada) return;

  const idx = Number(btn.dataset.indice);
  const marcados = new Set(cartela.marcados);

  if (marcados.has(idx)) {
    if (!(await confirmar("Deseja mesmo desmarcar?"))) return;
    marcados.delete(idx);
  } else {
    marcados.add(idx);
  }

  cartela.marcados = [...marcados].sort((a, b) => a - b);
  atualizarCartela(cartela);
  renderCartela(cartela.id);
}

async function aoFinalizar() {
  const cartela = buscarCartela(telaCartela.dataset.id);
  if (!cartela || cartela.finalizada) return;
  const ok = await confirmar("Finalizar esta cartela? Depois disso ela não poderá mais ser marcada.");
  if (!ok) return;
  cartela.finalizada = true;
  atualizarCartela(cartela);
  renderCartela(cartela.id);
}

function aoGerar(evento) {
  evento.preventDefault();
  const nome = inputNome.value.trim();
  if (!nome) {
    inputNome.focus();
    return;
  }
  localStorage.setItem(CHAVE_NOME, nome);
  const cartela = criarCartela(nome);
  location.hash = `#/cartela/${encodeURIComponent(cartela.id)}`;
}

async function aoInformarFaltando(evento) {
  evento.preventDefault();
  const input = $("#pedra-faltando");
  const msg = $("#faltando-msg");
  const pedra = Number(input.value);
  msg.textContent = "";

  if (!Number.isInteger(pedra) || pedra < 1 || pedra > TOTAL_PEDRAS) {
    msg.textContent = `Informe um número de 1 a ${TOTAL_PEDRAS}.`;
    return;
  }
  const ok = await confirmar(`A pedra ${pedra} será substituída por outro número em todas as cartelas. Continuar?`);
  if (!ok) return;

  try {
    const n = informarPedraFaltando(pedra);
    input.value = "";
    renderInicio();
    msg.textContent = n === 0
      ? `Pedra ${pedra} registrada. Nenhuma cartela tinha esse número.`
      : `Pedra ${pedra} substituída em ${n} cartela${n > 1 ? "s" : ""}.`;
  } catch (e) {
    msg.textContent = e.message;
  }
}

// ---------- Rotas (hash, compatível com GitHub Pages) ----------

function rotear() {
  const m = location.hash.match(/^#\/cartela\/(.+)$/);
  if (m) renderCartela(decodeURIComponent(m[1]));
  else renderInicio();
}

$("#form-nova").addEventListener("submit", aoGerar);
$("#form-faltando").addEventListener("submit", aoInformarFaltando);
$("#grade").addEventListener("click", aoClicarNumero);
$("#finalizar").addEventListener("click", aoFinalizar);
$("#voltar").addEventListener("click", () => { location.hash = ""; });
window.addEventListener("hashchange", rotear);

rotear();
