/* ============================================================
   ALDHRUN — PAINEL DE MESTRE
   Vanilla JS · localStorage · schema v1.1
   ============================================================ */

const STORAGE_KEY = 'aldhrun_painel_v11';
const SCHEMA = 'aldhrun.painel.v1.1';

/* ---------- ESTADO GLOBAL ---------- */
let estado = {
  schema: SCHEMA,
  versao: '1.1',
  fichas: [],
  npcs: [],
  bestiario: [],
  combate: { ativos: [], rodada: 0, log: [] },
  diario: [],
  inventario: { itens: [], almas: 0 },
  ascii: '',
  logAlteracoes: [],
  config: { tema: 'escuro' }
};

/* ---------- PERSISTÊNCIA ---------- */
function salvar() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(estado)); } catch (e) { console.warn('Falha ao salvar', e); }
}
function carregar() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const dados = JSON.parse(raw);
      if (dados.schema === SCHEMA || dados.versao) {
        estado = Object.assign(estado, dados);
      }
    }
  } catch (e) { console.warn('Falha ao carregar', e); }
  if (!estado.bestiario.length) estado.bestiario = BESTIARIO_PADRAO();
}
function registrarLog(quem, oque) {
  estado.logAlteracoes.unshift({ quando: new Date().toISOString(), quem, oque });
  if (estado.logAlteracoes.length > 200) estado.logAlteracoes.length = 200;
  salvar();
  renderDashboard();
}

/* ---------- UTILITÁRIOS ---------- */
const $ = id => document.getElementById(id);
const uid = () => 'id_' + Math.random().toString(36).slice(2, 9);
const mod = v => Math.floor((v - 10) / 2);
const profPorNivel = n => n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n === 9 ? 5 : 6;
const xpPorNivel = n => [0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000][n] || 0;
const nivelPorXP = xp => { for (let n = 1; n <= 10; n++) if (xp < xpPorNivel(n + 1)) return n; return 10; };
const chamaMax = n => 3 + n; // regra sugerida: 4 no nível 1, +1 por nível

/* ---------- NAVEGAÇÃO ---------- */
function irPara(aba) {
  document.querySelectorAll('.aba').forEach(s => s.classList.toggle('on', s.id === 'aba-' + aba));
  document.querySelectorAll('#abas button').forEach(b => b.classList.toggle('on', b.dataset.aba === aba));
}
document.querySelectorAll('#abas button').forEach(b => b.onclick = () => irPara(b.dataset.aba));

/* ---------- DASHBOARD ---------- */
function renderDashboard() {
  $('dash-sessao').textContent = estado.diario.length ? estado.diario[0].titulo : 'Nenhuma sessão';
  $('dash-jogadores').textContent = estado.fichas.length;
  $('dash-ganchos').textContent = estado.diario.reduce((a, s) => a + (s.ganchos ? s.ganchos.split('\n').filter(Boolean).length : 0), 0);
  const corr = estado.fichas.map(f => f.corrupcao || 0);
  $('dash-corrupcao').textContent = corr.length ? (corr.reduce((a, b) => a + b, 0) / corr.length).toFixed(1) : '0';
  $('dash-log').innerHTML = estado.logAlteracoes.slice(0, 8).map(l => `<li><small>${new Date(l.quando).toLocaleString('pt-BR')}</small> — <b>${l.quem}</b>: ${l.oque}</li>`).join('') || '<li>Sem alterações.</li>';
}

/* ---------- FICHAS ---------- */
function novaFicha() {
  const f = {
    id: uid(), nome: 'Novo Personagem', classe: 'Clérigo', nivel: 1, xp: 0,
    atributos: { FOR: 10, DES: 10, VIG: 10, INT: 10, VON: 10, FE: 10 },
    pericias: [], pvMax: 10, pvAtual: 10, chamaMax: 4, chamaAtual: 4,
    ca: 10, iniciativa: 0, corrupcao: 0, sanidade: 10, humanidade: 10,
    inventario: [], habilidades: [], historia: ''
  };
  estado.fichas.push(f);
  registrarLog('Mestre', 'Criou ficha ' + f.nome);
  renderFichas();
}
function renderFichas() {
  const busca = ($('busca-fichas')?.value || '').toLowerCase();
  const lista = estado.fichas.filter(f => !busca || f.nome.toLowerCase().includes(busca) || f.classe.toLowerCase().includes(busca));
  $('lista-fichas').innerHTML = lista.map(f => `
    <div class="item">
      <div class="info">
        <strong>${f.nome}</strong> <small>${f.classe} · Nível ${f.nivel} · XP ${f.xp}</small>
        <small>PV ${f.pvAtual}/${f.pvMax} · Chama ${f.chamaAtual}/${f.chamaMax} · CA ${calcularCA(f)} · Inic ${mod(f.atributos.DES)}</small>
        <small>Corrupção ${f.corrupcao} · Sanidade ${f.sanidade} · Humanidade ${f.humanidade}</small>
      </div>
      <div class="acoes">
        <button onclick="editarFicha('${f.id}')">Editar</button>
        <button onclick="excluirFicha('${f.id}')">Excluir</button>
      </div>
    </div>`).join('') || '<p>Nenhuma ficha.</p>';
}
function calcularCA(f) {
  const base = f.armadura === 'pesada' ? 16 : f.armadura === 'media' ? 13 : 11;
  const des = f.armadura === 'pesada' ? 0 : Math.min(mod(f.atributos.DES), f.armadura === 'media' ? 2 : 99);
  return base + des + (f.escudo ? 2 : 0);
}
function editarFicha(id) {
  const f = estado.fichas.find(x => x.id === id);
  if (!f) return;
  const nome = prompt('Nome:', f.nome); if (nome === null) return;
  const classe = prompt('Classe:', f.classe); if (classe === null) return;
  const nivel = parseInt(prompt('Nível (1-10):', f.nivel)); if (isNaN(nivel)) return;
  const xp = parseInt(prompt('XP:', f.xp)) || 0;
  f.nome = nome; f.classe = classe; f.nivel = nivel; f.xp = xp;
  f.pvMax = parseInt(prompt('PV máx:', f.pvMax)) || f.pvMax;
  f.pvAtual = parseInt(prompt('PV atual:', f.pvAtual)) || f.pvAtual;
  f.chamaMax = chamaMax(nivel);
  f.chamaAtual = Math.min(f.chamaAtual, f.chamaMax);
  f.corrupcao = parseInt(prompt('Corrupção (0-10):', f.corrupcao)) || 0;
  f.sanidade = parseInt(prompt('Sanidade (0-10):', f.sanidade)) || 10;
  f.humanidade = parseInt(prompt('Humanidade (0-10):', f.humanidade)) || 10;
  registrarLog('Mestre', 'Editou ficha ' + f.nome);
  renderFichas();
}
function excluirFicha(id) {
  if (!confirm('Excluir esta ficha?')) return;
  const f = estado.fichas.find(x => x.id === id);
  estado.fichas = estado.fichas.filter(x => x.id !== id);
  registrarLog('Mestre', 'Excluiu ficha ' + (f?.nome || id));
  renderFichas();
}

/* ---------- NPCs ---------- */
function novoNPC() {
  const n = { id: uid(), nome: 'Novo NPC', papel: '', personalidade: '', motivacao: '', segredo: '', gancho: '', atitude: 'neutro' };
  estado.npcs.push(n);
  registrarLog('Mestre', 'Criou NPC ' + n.nome);
  renderNPCs();
}
function renderNPCs() {
  const busca = ($('busca-npcs')?.value || '').toLowerCase();
  const lista = estado.npcs.filter(n => !busca || n.nome.toLowerCase().includes(busca));
  $('lista-npcs').innerHTML = lista.map(n => `
    <div class="item">
      <div class="info"><strong>${n.nome}</strong> <small>${n.papel} · atitude: ${n.atitude}</small>
        <small>${n.personalidade}</small><small>Segredo: ${n.segredo}</small></div>
      <div class="acoes"><button onclick="editarNPC('${n.id}')">Editar</button><button onclick="excluirNPC('${n.id}')">Excluir</button></div>
    </div>`).join('') || '<p>Nenhum NPC.</p>';
}
function editarNPC(id) {
  const n = estado.npcs.find(x => x.id === id); if (!n) return;
  n.nome = prompt('Nome:', n.nome) ?? n.nome;
  n.papel = prompt('Papel:', n.papel) ?? n.papel;
  n.personalidade = prompt('Personalidade:', n.personalidade) ?? n.personalidade;
  n.motivacao = prompt('Motivação:', n.motivacao) ?? n.motivacao;
  n.segredo = prompt('Segredo:', n.segredo) ?? n.segredo;
  n.gancho = prompt('Gancho:', n.gancho) ?? n.gancho;
  n.atitude = prompt('Atitude (aliado/neutro/hostil):', n.atitude) ?? n.atitude;
  registrarLog('Mestre', 'Editou NPC ' + n.nome);
  renderNPCs();
}
function excluirNPC(id) { if (!confirm('Excluir NPC?')) return; estado.npcs = estado.npcs.filter(x => x.id !== id); renderNPCs(); }

/* ---------- BESTIÁRIO ---------- */
function BESTIARIO_PADRAO() {
  return [
    { id:'rato_cinereo', nome:'Rato Cinéreo', tipo:'besta', nd:0.25, pv:5, ca:11, xp:25, almas:5, ataques:['Mordida +3 (1d4)'], habilidade:'Farejo de Sangue', descricao:'Chiar fino, cheiro de ferrugem.' },
    { id:'servo_cinza_menor', nome:'Servo de Cinza Menor', tipo:'oco', nd:0.5, pv:11, ca:12, xp:50, almas:10, ataques:['Garras +3 (1d6+1)'], habilidade:'Poeira nos Olhos', descricao:'Pele como papel molhado.' },
    { id:'cao_pantano', nome:'Cão Sarnento do Pântano', tipo:'besta', nd:0.5, pv:13, ca:12, xp:50, almas:8, ataques:['Dilacerar +4 (1d6+2)'], habilidade:'Nadador Nativo', descricao:'Pelo cai em tufos, pele pulsa.' },
    { id:'arqueiro_vigilia', nome:'Arqueiro da Vigília', tipo:'humanoide', nd:1, pv:16, ca:14, xp:100, almas:15, ataques:['Arco +4 (1d6+2)'], habilidade:'Tiro de Cobertura', descricao:'Olhos de quem viu a floresta devorar amigos.' },
    { id:'escaravelho_ossos', nome:'Escaravelho de Ossos', tipo:'besta', nd:1, pv:14, ca:15, xp:100, almas:12, ataques:['Mandíbula +4 (1d6+2)'], habilidade:'Carapaça Ossária', descricao:'Cada segmento é um osso humano.' },
    { id:'cavaleiro_oco', nome:'Cavaleiro Oco', tipo:'morto-vivo', nd:2, pv:30, ca:16, xp:150, almas:40, ataques:['Espada Longa +5 (1d8+3)'], habilidade:'Sela Vazia', descricao:'Viseira sem rosto, cavalo de fumaça.' },
    { id:'bruxa_charco', nome:'Bruxa do Charco', tipo:'aberração', nd:3, pv:28, ca:13, xp:250, almas:50, ataques:['Garras +4 (1d6+2)'], habilidade:'Névoa Enganosa', descricao:'Fala com a voz de quem você amou.' },
    { id:'golem_escoria', nome:'Golem de Escória', tipo:'construto', nd:3, pv:40, ca:17, xp:250, almas:60, ataques:['Punho +6 (1d10+3)'], habilidade:'Núcleo Instável', descricao:'Anda como sino rachado.' },
    { id:'monge_oco', nome:'Monge Oco de Ossária', tipo:'oco', nd:3, pv:32, ca:14, xp:250, almas:45, ataques:['Cajado +5 (1d6+2)'], habilidade:'Canto Fúnebre', descricao:'Reza sem mexer a boca.' },
    { id:'espectro_aethmorn', nome:'Espectro de Aeth-Morn', tipo:'morto-vivo', nd:4, pv:36, ca:13, xp:400, almas:70, ataques:['Toque +5 (2d6)'], habilidade:'Incorpóreo', descricao:'Sussurra seu nome com pronúncia errada.' },
    { id:'oco_devorador', nome:'Oco Devorador', tipo:'oco', nd:5, pv:60, ca:15, xp:700, almas:150, ataques:['Mandíbula +7 (2d6+4)'], habilidade:'Fome Sem Fim', descricao:'Barriga é boca extra.' },
    { id:'cavaleiro_sino', nome:'Cavaleiro do Sino', tipo:'morto-vivo', nd:6, pv:75, ca:17, xp:1000, almas:220, ataques:['Montante +8 (2d6+4)'], habilidade:'Sinos Gêmeos', descricao:'Armadura é um sino.' },
    { id:'rei_oco', nome:'O Rei Oco', tipo:'oco', nd:12, pv:220, ca:19, xp:10000, almas:2000, ataques:['Cetro +13 (2d8+6)'], habilidade:'Trono Vazio', descricao:'Coroa grande demais.' }
  ];
}
function renderBestiario() {
  const busca = ($('busca-best')?.value || '').toLowerCase();
  const fnd = $('filtro-nd')?.value || '';
  const ftipo = $('filtro-tipo')?.value || '';
  const lista = estado.bestiario.filter(b =>
    (!busca || b.nome.toLowerCase().includes(busca)) &&
    (!fnd || String(b.nd) === fnd) &&
    (!ftipo || b.tipo === ftipo));
  $('lista-best').innerHTML = lista.map(b => `
    <div class="item">
      <div class="info"><strong>${b.nome}</strong> <small>ND ${b.nd} · ${b.tipo} · PV ${b.pv} · CA ${b.ca} · ${b.xp} XP · ${b.almas} Almas</small>
        <small>${b.ataques.join(' | ')}</small><small>${b.habilidade}</small><small><i>${b.descricao}</i></small></div>
      <div class="acoes"><button onclick="addCombate('${b.id}')">+ Combate</button></div>
    </div>`).join('') || '<p>Nenhuma criatura.</p>';
}
function popularFiltros() {
  const nds = [...new Set(estado.bestiario.map(b => b.nd))].sort((a, b) => a - b);
  $('filtro-nd').innerHTML = '<option value="">Todo ND</option>' + nds.map(n => `<option value="${n}">ND ${n}</option>`).join('');
  const tipos = [...new Set(estado.bestiario.map(b => b.tipo))].sort();
  $('filtro-tipo').innerHTML = '<option value="">Todo tipo</option>' + tipos.map(t => `<option value="${t}">${t}</option>`).join('');
}

/* ---------- COMBATE ---------- */
function novoCombate() {
  estado.combate = { ativos: [], rodada: 1, log: [] };
  registrarLog('Mestre', 'Iniciou novo combate');
  renderCombate();
}
function addCombate(id) {
  const b = estado.bestiario.find(x => x.id === id); if (!b) return;
  estado.combate.ativos.push({ id: uid(), nome: b.nome, pvMax: b.pv, pvAtual: b.pv, ca: b.ca, iniciativa: Math.floor(Math.random() * 20) + 1, condicoes: [] });
  estado.combate.ativos.sort((a, b) => b.iniciativa - a.iniciativa);
  registrarLog('Mestre', 'Adicionou ' + b.nome + ' ao combate');
  renderCombate();
}
function renderCombate() {
  $('combate-rodada').textContent = 'Rodada: ' + estado.combate.rodada;
  $('lista-combate').innerHTML = estado.combate.ativos.map((a, i) => `
    <div class="item">
      <div class="info"><strong>${i + 1}. ${a.nome}</strong> <small>Inic ${a.iniciativa} · PV ${a.pvAtual}/${a.pvMax} · CA ${a.ca}</small>
        <small>Condições: ${a.condicoes.join(', ') || '—'}</small></div>
      <div class="acoes">
        <button onclick="danoCombate('${a.id}')">Dano</button>
        <button onclick="curaCombate('${a.id}')">Cura</button>
        <button onclick="condCombate('${a.id}')">Condição</button>
        <button onclick="removerCombate('${a.id}')">Remover</button>
      </div>
    </div>`).join('') || '<p>Nenhum combatente.</p>';
  $('log-combate').innerHTML = estado.combate.log.slice(0, 20).map(l => `<li>${l}</li>`).join('');
}
function danoCombate(id) {
  const a = estado.combate.ativos.find(x => x.id === id); if (!a) return;
  const d = parseInt(prompt('Dano:', '0')) || 0;
  a.pvAtual = Math.max(0, a.pvAtual - d);
  estado.combate.log.unshift(`${a.nome} sofreu ${d} de dano (PV ${a.pvAtual}/${a.pvMax})`);
  renderCombate(); salvar();
}
function curaCombate(id) {
  const a = estado.combate.ativos.find(x => x.id === id); if (!a) return;
  const c = parseInt(prompt('Cura:', '0')) || 0;
  a.pvAtual = Math.min(a.pvMax, a.pvAtual + c);
  estado.combate.log.unshift(`${a.nome} curou ${c} (PV ${a.pvAtual}/${a.pvMax})`);
  renderCombate(); salvar();
}
function condCombate(id) {
  const a = estado.combate.ativos.find(x => x.id === id); if (!a) return;
  const c = prompt('Condição (Sangramento, Veneno, Medo...):'); if (!c) return;
  a.condicoes.push(c);
  estado.combate.log.unshift(`${a.nome} recebeu condição: ${c}`);
  renderCombate(); salvar();
}
function removerCombate(id) {
  estado.combate.ativos = estado.combate.ativos.filter(x => x.id !== id);
  renderCombate(); salvar();
}
function proximoTurno() {
  estado.combate.rodada++;
  estado.combate.log.unshift(`— Rodada ${estado.combate.rodada} —`);
  renderCombate(); salvar();
}

/* ---------- DADOS ---------- */
function renderDados() {
  const dados = [4, 6, 8, 10, 12, 20, 100];
  $('dados-botoes').innerHTML = dados.map(d => `<button onclick="rolar(${d})">d${d}</button>`).join('');
}
function rolar(lados) {
  const modv = parseInt($('dado-mod').value) || 0;
  const vant = $('dado-vant').checked;
  const desv = $('dado-desv').checked;
  let r1 = Math.floor(Math.random() * lados) + 1;
  let r2 = Math.floor(Math.random() * lados) + 1;
  let base = r1;
  if (vant && !desv) base = Math.max(r1, r2);
  if (desv && !vant) base = Math.min(r1, r2);
  const total = base + modv;
  const nat = lados === 20 ? (base === 20 ? ' 🎯 CRÍTICO' : base === 1 ? ' 💀 FALHA CRÍTICA' : '') : '';
  const txt = `d${lados}: [${r1}${(vant || desv) ? ', ' + r2 : ''}] ${modv >= 0 ? '+' : ''}${modv} = ${total}${nat}`;
  estado.combate.log.unshift(txt);
  $('log-dados').insertAdjacentHTML('afterbegin', `<li>${txt}</li>`);
  salvar();
}

/* ---------- DIÁRIO ---------- */
function novaSessao() {
  const titulo = prompt('Título da sessão:'); if (!titulo) return;
  const resumo = prompt('Resumo:') || '';
  const ganchos = prompt('Ganchos (um por linha):') || '';
  estado.diario.unshift({ id: uid(), data: new Date().toISOString(), titulo, resumo, ganchos, xp: 0, corrupcao: 0 });
  registrarLog('Mestre', 'Nova sessão: ' + titulo);
  renderDiario(); renderDashboard();
}
function renderDiario() {
  $('lista-diario').innerHTML = estado.diario.map(s => `
    <div class="item"><div class="info"><strong>${s.titulo}</strong> <small>${new Date(s.data).toLocaleDateString('pt-BR')}</small>
      <small>${s.resumo}</small><small>Ganchos: ${s.ganchos.split('\n').filter(Boolean).join(' · ') || '—'}</small></div>
      <div class="acoes"><button onclick="excluirSessao('${s.id}')">Excluir</button></div></div>`).join('') || '<p>Nenhuma sessão.</p>';
}
function excluirSessao(id) { estado.diario = estado.diario.filter(x => x.id !== id); renderDiario(); renderDashboard(); }

/* ---------- MAPAS ---------- */
function abrirMapa(qual) {
  const url = qual === 'mundial' ? 'Aldhrun — Mapa do Mundo.html' : 'mapas_locais.html';
  $('mapa-embed').innerHTML = `<iframe src="${url}" title="${qual}"></iframe>`;
}
function salvarASCII() {
  estado.ascii = $('ascii-map').value;
  registrarLog('Mestre', 'Salvou rascunho ASCII');
}

/* ---------- INVENTÁRIO ---------- */
function addItemGrupo() {
  const nome = prompt('Item:'); if (!nome) return;
  const qtd = parseInt(prompt('Quantidade:', '1')) || 1;
  estado.inventario.itens.push({ id: uid(), nome, qtd });
  registrarLog('Mestre', 'Adicionou item ' + nome);
  renderInventario();
}
function renderInventario() {
  $('almas-grupo').value = estado.inventario.almas;
  $('lista-inventario').innerHTML = estado.inventario.itens.map(i => `
    <div class="item"><div class="info"><strong>${i.nome}</strong> <small>Qtd: ${i.qtd}</small></div>
      <div class="acoes"><button onclick="excluirItem('${i.id}')">Excluir</button></div></div>`).join('') || '<p>Inventário vazio.</p>';
}
function excluirItem(id) { estado.inventario.itens = estado.inventario.itens.filter(x => x.id !== id); renderInventario(); }
$('almas-grupo').addEventListener('input', e => { estado.inventario.almas = parseInt(e.target.value) || 0; salvar(); });

/* ---------- CONFIG ---------- */
function exportarJSON() {
  const blob = new Blob([JSON.stringify(estado, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `aldhrun_painel_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  $('config-msg').textContent = 'JSON exportado.';
}
function importarJSON(ev) {
  const file = ev.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const dados = JSON.parse(e.target.result);
      if (!dados.schema && !dados.versao) throw new Error('Schema inválido');
      estado = Object.assign(estado, dados);
      salvar(); renderTudo();
      $('config-msg').textContent = 'JSON importado com sucesso.';
    } catch (err) { $('config-msg').textContent = 'Erro: ' + err.message; }
  };
  reader.readAsText(file);
}
function limparDados() {
  if (!confirm('Apagar TODOS os dados?')) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}
function toggleTema() {
  const atual = document.documentElement.getAttribute('data-tema') || 'escuro';
  const novo = atual === 'escuro' ? 'claro' : 'escuro';
  document.documentElement.setAttribute('data-tema', novo);
  estado.config.tema = novo; salvar();
}

/* ---------- RENDER GERAL ---------- */
function renderTudo() {
  renderDashboard(); renderFichas(); renderNPCs(); renderBestiario(); renderCombate();
  renderDados(); renderDiario(); renderInventario(); popularFiltros();
  $('ascii-map').value = estado.ascii || '';
}
document.addEventListener('DOMContentLoaded', () => {
  carregar();
  if (estado.config.tema === 'claro') document.documentElement.setAttribute('data-tema', 'claro');
  renderTudo();
  $('busca-fichas').oninput = renderFichas;
  $('busca-npcs').oninput = renderNPCs;
  $('busca-best').oninput = renderBestiario;
  $('filtro-nd').onchange = renderBestiario;
  $('filtro-tipo').onchange = renderBestiario;
  registrarLog('Sistema', 'Painel carregado');
});
