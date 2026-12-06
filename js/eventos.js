// ==========================================================================
// REPÚBLICA CASTELO — MOTOR DE EVENTOS (FASES 4 E 5)
// Alimenta: Churras dos Pais (/eventos/churras_pais) e Ceia Castelo (/eventos/ceia_castelo)
// ==========================================================================
import {
  db,
  ref,
  onValue,
  set,
  update,
  push,
  remove,
  isAuthorizedUser,
  getCurrentUser,
  showToast,
  copyTextToClipboard
} from "./firebase.js";

// ==========================================================================
// CATÁLOGOS DE RECEITAS E CONFIGURAÇÕES PADRÃO POR EVENTO
// ==========================================================================
const EVENT_DEFAULTS = {
  churras_pais: {
    title: "🥩 Churras dos Pais",
    subtitle: "Café da manhã, churrasco no almoço e janta — base inicial para 20 pessoas",
    defaultHeadcount: 20,
    tiers: [
      { id: "morador", name: "Morador", price: 120, extraSim: 0 },
      { id: "pais", name: "Pai / Mãe / Familiar", price: 90, extraSim: 0 },
      { id: "convidado", name: "Convidado", price: 100, extraSim: 0 },
      { id: "isento", name: "Isento / Criança", price: 0, extraSim: 0 }
    ],
    budgetCategories: [
      { id: "acougue", name: "Açougue", amount: 1100 },
      { id: "mercado", name: "Mercado", amount: 750 },
      { id: "aluguel", name: "Aluguel", amount: 0 },
      { id: "chopp", name: "Chopp", amount: 650 },
      { id: "churrasqueiro", name: "Churrasqueiro", amount: 300 },
      { id: "faxineira", name: "Faxineira", amount: 250 }
    ],
    recipes: [
      {
        id: "cafe_manha",
        name: "☕ Café da Manhã",
        desc: "Pães, frios, bolo, café, leite e frutas",
        basePeople: 20,
        active: true,
        items: [
          { id: "cp_cm1", name: "Pão francês / pão de queijo", baseQty: 40, unit: "un", unitCost: 1.0, group: "Café da Manhã" },
          { id: "cp_cm2", name: "Queijo muçarela e presunto fatiados", baseQty: 1.0, unit: "kg", unitCost: 48.0, group: "Café da Manhã" },
          { id: "cp_cm3", name: "Bolo caseiro (2 sabores)", baseQty: 2, unit: "un", unitCost: 28.0, group: "Café da Manhã" },
          { id: "cp_cm4", name: "Café em pó + filtros + açúcar", baseQty: 1, unit: "kit", unitCost: 42.0, group: "Café da Manhã" },
          { id: "cp_cm5", name: "Leite integral", baseQty: 4, unit: "L", unitCost: 6.0, group: "Café da Manhã" },
          { id: "cp_cm6", name: "Manteiga / Requeijão", baseQty: 2, unit: "un", unitCost: 12.0, group: "Café da Manhã" },
          { id: "cp_cm7", name: "Frutas da estação (mamão, melão, banana)", baseQty: 3.0, unit: "kg", unitCost: 11.0, group: "Café da Manhã" }
        ]
      },
      {
        id: "churras_almoco_janta",
        name: "🥩 Churrasco (Almoço + Janta)",
        desc: "Cortes bovinos, linguiças, frango, pão de alho e queijo coalho",
        basePeople: 20,
        active: true,
        items: [
          { id: "cp_ch1", name: "Picanha / Bife Ancho (cortes nobres)", baseQty: 4.5, unit: "kg", unitCost: 78.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch2", name: "Alcatra / Fraldinha / Contrafilé", baseQty: 4.0, unit: "kg", unitCost: 56.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch3", name: "Picanha suína / Panceta temperada", baseQty: 2.5, unit: "kg", unitCost: 30.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch4", name: "Linguiça toscana e cuiabana", baseQty: 3.0, unit: "kg", unitCost: 28.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch5", name: "Tulipa (meio da asa) / Sobrecoxa temperada", baseQty: 3.0, unit: "kg", unitCost: 26.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch6", name: "Pão de alho baguete (pacotes)", baseQty: 4, unit: "pct", unitCost: 14.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch7", name: "Espetinho de queijo coalho (pacotes)", baseQty: 3, unit: "pct", unitCost: 30.0, group: "Churrasco (Almoço + Janta)" },
          { id: "cp_ch8", name: "Carvão vegetal (sacos 5 kg) + sal grosso", baseQty: 4, unit: "un", unitCost: 28.0, group: "Churrasco (Almoço + Janta)" }
        ]
      },
      {
        id: "arroz_acompanhamentos",
        name: "🍚 Arroz e Acompanhamentos",
        desc: "Arroz branco, farofa, vinagrete, salada de maionese e salada verde",
        basePeople: 20,
        active: true,
        items: [
          { id: "cp_ac1", name: "Arroz branco tipo 1", baseQty: 3.0, unit: "kg", unitCost: 6.5, group: "Arroz e Acompanhamentos" },
          { id: "cp_ac2", name: "Farofa temperada pronta + bacon", baseQty: 2, unit: "pct", unitCost: 14.0, group: "Arroz e Acompanhamentos" },
          { id: "cp_ac3", name: "Vinagrete (tomate, cebola, pimentão, cheiro-verde, vinagre)", baseQty: 1, unit: "kit", unitCost: 48.0, group: "Arroz e Acompanhamentos" },
          { id: "cp_ac4", name: "Salada de maionese (batata, cenoura, ovos, maionese)", baseQty: 1, unit: "kit", unitCost: 58.0, group: "Arroz e Acompanhamentos" },
          { id: "cp_ac5", name: "Salada verde (alface, rúcula, tomate-cereja, azeite)", baseQty: 1, unit: "kit", unitCost: 32.0, group: "Arroz e Acompanhamentos" },
          { id: "cp_ac6", name: "Molho de alho / chimichurri / temperos gerais", baseQty: 1, unit: "kit", unitCost: 28.0, group: "Arroz e Acompanhamentos" }
        ]
      },
      {
        id: "sobremesas",
        name: "🍨 Sobremesas",
        desc: "Pudim / pavê, sorvete ou açaí e complementos",
        basePeople: 20,
        active: true,
        items: [
          { id: "cp_sb1", name: "Ingredientes para Pudim / Pavê (leite condensado, creme de leite, biscoito)", baseQty: 1, unit: "kit", unitCost: 75.0, group: "Sobremesas" },
          { id: "cp_sb2", name: "Sorvete / Açaí (potes 2 L)", baseQty: 3, unit: "un", unitCost: 34.0, group: "Sobremesas" },
          { id: "cp_sb3", name: "Calda, paçoca, leite em pó e complementos", baseQty: 1, unit: "kit", unitCost: 35.0, group: "Sobremesas" }
        ]
      },
      {
        id: "bebidas_chopp",
        name: "🍺 Bebidas e Chopp",
        desc: "Barril de chopp, refrigerantes, sucos, água e gelo",
        basePeople: 20,
        active: true,
        items: [
          { id: "cp_bb1", name: "Chopp (barril estimado por pessoa)", baseQty: 30, unit: "L", unitCost: 19.0, group: "Bebidas e Chopp" },
          { id: "cp_bb2", name: "Refrigerantes 2 L (Coca, Guaraná, Zero)", baseQty: 10, unit: "un", unitCost: 10.5, group: "Bebidas e Chopp" },
          { id: "cp_bb3", name: "Suco natural / integral (garrafas 1,5 L)", baseQty: 4, unit: "un", unitCost: 15.0, group: "Bebidas e Chopp" },
          { id: "cp_bb4", name: "Água mineral (fardos 12x500 ml)", baseQty: 3, unit: "fardo", unitCost: 18.0, group: "Bebidas e Chopp" },
          { id: "cp_bb5", name: "Gelo em cubo (sacos 5 kg)", baseQty: 4, unit: "saco", unitCost: 15.0, group: "Bebidas e Chopp" }
        ]
      },
      {
        id: "apoio_limpeza",
        name: "🧻 Apoio e Descartáveis",
        desc: "Copos, pratos, guardanapos, sacos de lixo e limpeza",
        basePeople: 20,
        active: true,
        items: [
          { id: "cp_ap1", name: "Descartáveis (copos, pratos, talheres, guardanapos)", baseQty: 1, unit: "kit", unitCost: 68.0, group: "Apoio e Descartáveis" },
          { id: "cp_ap2", name: "Papel alumínio, sacos de lixo e limpeza pós-evento", baseQty: 1, unit: "kit", unitCost: 52.0, group: "Apoio e Descartáveis" }
        ]
      }
    ]
  },

  ceia_castelo: {
    title: "🎄 Ceia Castelo",
    subtitle: "Ceia completa + Churrasco do almoço (Swift) — dados migrados da Ceia Castelo 2026",
    defaultHeadcount: 30,
    tiers: [
      { id: "morador", name: "Morador", price: 150, extraSim: 0 },
      { id: "ex_morador", name: "Ex-Morador", price: 180, extraSim: 0 },
      { id: "convidado", name: "Convidado / Agregado", price: 130, extraSim: 0 },
      { id: "isento", name: "Isento", price: 0, extraSim: 0 }
    ],
    budgetCategories: [
      { id: "acougue", name: "Açougue", amount: 1510 },
      { id: "mercado", name: "Mercado", amount: 1540 },
      { id: "aluguel", name: "Aluguel", amount: 0 },
      { id: "chopp", name: "Chopp", amount: 800 },
      { id: "churrasqueiro", name: "Churrasqueiro", amount: 0 },
      { id: "faxineira", name: "Faxineira", amount: 250 }
    ],
    recipes: [
      {
        id: "ceia_carnes",
        name: "🍗 Carnes e Aves da Ceia",
        desc: "2 Chesters, 1 Costela Bovina e Manta de Kafta",
        basePeople: 30,
        active: true,
        items: [
          { id: "cc_c1", name: "Chesters Perdigão (~3,5 kg cada)", baseQty: 7.0, unit: "kg", unitCost: 37.5, group: "Açougue e Frios (Ceia)" },
          { id: "cc_c2", name: "Costela Bovina Friboi / Reserva", baseQty: 5.0, unit: "kg", unitCost: 31.5, group: "Açougue e Frios (Ceia)" },
          { id: "cc_c3", name: "Carne Moída p/ Manta de Kafta (Acém/Patinho)", baseQty: 2.0, unit: "kg", unitCost: 43.5, group: "Açougue e Frios (Ceia)" },
          { id: "cc_c4", name: "Recheio Kafta (300 g bacon + 300 g muçarela + temperos)", baseQty: 1, unit: "kit", unitCost: 33.0, group: "Açougue e Frios (Ceia)" }
        ]
      },
      {
        id: "ceia_lasanhas",
        name: "🍝 Duas Lasanhas Grandes",
        desc: "Carne moída, molho de tomate, muçarela, presunto, massa e molho branco",
        basePeople: 30,
        active: true,
        items: [
          { id: "cc_l1", name: "Carne Moída p/ Lasanha (Acém/Patinho)", baseQty: 2.0, unit: "kg", unitCost: 43.5, group: "Lasanhas" },
          { id: "cc_l2", name: "Sachês de Molho de Tomate (300 g)", baseQty: 6, unit: "un", unitCost: 3.8, group: "Lasanhas" },
          { id: "cc_l3", name: "Queijo Muçarela fatiado", baseQty: 1.5, unit: "kg", unitCost: 48.0, group: "Lasanhas" },
          { id: "cc_l4", name: "Presunto Cozido fatiado", baseQty: 1.0, unit: "kg", unitCost: 30.0, group: "Lasanhas" },
          { id: "cc_l5", name: "Massa para Lasanha (pct 500 g)", baseQty: 2, unit: "pct", unitCost: 8.5, group: "Lasanhas" },
          { id: "cc_l6", name: "Molho branco (manteiga 200 g + 2 L leite + trigo)", baseQty: 1, unit: "kit", unitCost: 30.0, group: "Lasanhas" }
        ]
      },
      {
        id: "ceia_acomp",
        name: "🥗 Acompanhamentos da Ceia",
        desc: "Arroz de ceia (sem uva passa), salada de maionese, vinagrete e molhos",
        basePeople: 30,
        active: true,
        items: [
          { id: "cc_a1", name: "Arroz Branco Tipo 1 (pct 5 kg) + 500 g Bacon", baseQty: 1, unit: "kit", unitCost: 42.5, group: "Acompanhamentos e Hortifruti" },
          { id: "cc_a2", name: "Milho, ervilha, azeitona, ovos e castanhas", baseQty: 1, unit: "kit", unitCost: 55.0, group: "Acompanhamentos e Hortifruti" },
          { id: "cc_a3", name: "Maionese Hellmann's (pote 500 g)", baseQty: 2, unit: "un", unitCost: 10.4, group: "Acompanhamentos e Hortifruti" },
          { id: "cc_a4", name: "Batata Inglesa / Monalisa", baseQty: 4.0, unit: "kg", unitCost: 10.0, group: "Acompanhamentos e Hortifruti" },
          { id: "cc_a5", name: "Tomate (2 kg) + Cebola (1,5 kg)", baseQty: 1, unit: "kit", unitCost: 36.0, group: "Acompanhamentos e Hortifruti" },
          { id: "cc_a6", name: "Alho, pimentão, cenoura, cheiro-verde, sal grosso, celofane e molhos", baseQty: 1, unit: "kit", unitCost: 65.0, group: "Acompanhamentos e Hortifruti" }
        ]
      },
      {
        id: "ceia_churras_swift",
        name: "🔥 Churrasco do Almoço (Swift)",
        desc: "Picanha, Bife Ancho, Alcatra, Suínos, Frango, Linguiças, Pão de Alho e Coalho",
        basePeople: 30,
        active: true,
        items: [
          { id: "cc_s1", name: "Picanha Swift Legado 1855", baseQty: 2.5, unit: "kg", unitCost: 89.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s2", name: "Bife Ancho (Entrecôte) Swift Legado 1855", baseQty: 2.5, unit: "kg", unitCost: 59.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s3", name: "Bombom de Alcatra Swift Legado 1855", baseQty: 1.5, unit: "kg", unitCost: 73.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s4", name: "Picanha Suína Temperada Swift", baseQty: 2.0, unit: "kg", unitCost: 28.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s5", name: "Panceta Suína Temperada Swift", baseQty: 1.5, unit: "kg", unitCost: 31.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s6", name: "Meio da Asa (Tulipa) Temperada Swift (pct 1 kg)", baseQty: 2, unit: "pct", unitCost: 31.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s7", name: "Filé de Coxa e Sobrecoxa sem Pele Swift (pct 1 kg)", baseQty: 2, unit: "pct", unitCost: 21.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s8", name: "Linguiça Toscana Swift (pct 700 g)", baseQty: 2, unit: "pct", unitCost: 16.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s9", name: "Linguiça Suína Cuiabana Swift (pct 900 g)", baseQty: 2, unit: "pct", unitCost: 32.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s10", name: "Linguiça Fina de Pernil Apimentada Swift (pct 500 g)", baseQty: 2, unit: "pct", unitCost: 19.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s11", name: "Pão de Alho Baguete Swift (pct 400 g)", baseQty: 3, unit: "pct", unitCost: 13.9, group: "Churrasco do Almoço (Swift)" },
          { id: "cc_s12", name: "Espetinho de Queijo Coalho Swift (pct 385 g)", baseQty: 3, unit: "pct", unitCost: 29.9, group: "Churrasco do Almoço (Swift)" }
        ]
      },
      {
        id: "ceia_bebidas_acai",
        name: "🥤 Bebidas e Açaí",
        desc: "Água, refrigerantes, suco Prat's, Açaí 10 L + 5x Leite Moça + 5x Ninho",
        basePeople: 30,
        active: true,
        items: [
          { id: "cc_b1", name: "Água, refrigerantes e suco Prat's", baseQty: 1, unit: "kit", unitCost: 303.0, group: "Bebidas e Sobremesa" },
          { id: "cc_b2", name: "Açaí (10 L) + 5x Leite Moça + 5x Leite Ninho", baseQty: 1, unit: "kit", unitCost: 292.5, group: "Bebidas e Sobremesa" }
        ]
      },
      {
        id: "ceia_apoio",
        name: "🧹 Apoio, Limpeza e Café",
        desc: "Carvão, descartáveis, limpeza (2 dias) e café da manhã básico",
        basePeople: 30,
        active: true,
        items: [
          { id: "cc_p1", name: "Carvão, sacos p/ assar e descartáveis", baseQty: 1, unit: "kit", unitCost: 214.0, group: "Apoio e Limpeza" },
          { id: "cc_p2", name: "Limpeza, higiene e utilidades (2 dias)", baseQty: 1, unit: "kit", unitCost: 138.2, group: "Apoio e Limpeza" },
          { id: "cc_p3", name: "Café da manhã básico (café, filtro, açúcar)", baseQty: 1, unit: "kit", unitCost: 73.5, group: "Apoio e Limpeza" }
        ]
      }
    ]
  }
};

// Estado em memória por evento
const eventStates = {};
const eventSubTabs = {
  churras_pais: "participantes",
  ceia_castelo: "participantes"
};

const simDraftByEvent = {};

function getDefaultSimGoal(state) {
  const tiers = Array.isArray(state?.tiers) ? state.tiers : [];
  if (tiers.length > 0) {
    const avg = tiers.reduce((s, t) => s + Number(t.price || 0), 0) / tiers.length;
    if (avg > 0) return Math.round(avg * 100) / 100;
  }
  return 50;
}

function syncSimDraftFromState(eventKey) {
  const state = eventStates[eventKey];
  const def = EVENT_DEFAULTS[eventKey];
  if (!state || !def) return;

  const participantsCount = Object.keys(state.participants || {}).length;
  const headcount =
    state.shopping.useAutoHeadcount && participantsCount > 0
      ? participantsCount
      : Math.max(1, Number(state.shopping.manualHeadcount || def.defaultHeadcount));

  const selectedRecipes = def.recipes
    .filter((r) => state.shopping.activeRecipes?.[r.id] !== false)
    .map((r) => r.id);

  simDraftByEvent[eventKey] = {
    headcount,
    contributionGoal: simDraftByEvent[eventKey]?.contributionGoal ?? getDefaultSimGoal(state),
    selectedRecipes
  };
}

function computeSimRecipeCost(recipe, headcount) {
  const factor = Math.max(1, Number(headcount || 1)) / Math.max(1, Number(recipe.basePeople || 20));
  return recipe.items.reduce((sum, it) => {
    const scaledQty =
      it.unit === "kg" || it.unit === "L"
        ? Math.round(it.baseQty * factor * 10) / 10
        : Math.max(1, Math.ceil(it.baseQty * factor));
    return sum + Math.round(scaledQty * it.unitCost * 100) / 100;
  }, 0);
}

const unsubscribers = {};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatBRL(val) {
  return "R$ " + Number(val || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatQty(val, unit) {
  const num = Number(val || 0);
  if (unit === "kg" || unit === "L") {
    return `${(Math.round(num * 10) / 10).toLocaleString("pt-BR")} ${unit}`;
  }
  return `${Math.max(1, Math.ceil(num))} ${unit}`;
}

function slugId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

async function safeWrite(fn, successMsg) {
  try {
    await fn();
    if (successMsg) showToast(successMsg);
  } catch (err) {
    console.error("[Eventos] Erro ao salvar no Firebase:", err);
    showToast("Erro ao salvar alteração. Verifique sua conexão.", true);
  }
}

function normalizeEventData(eventKey, raw) {
  const def = EVENT_DEFAULTS[eventKey];
  const data = raw || {};
  return {
    participants: data.participants || {},
    tiers: Array.isArray(data.tiers) && data.tiers.length > 0 ? data.tiers : def.tiers,
    budgetCategories:
      Array.isArray(data.budgetCategories) && data.budgetCategories.length > 0
        ? data.budgetCategories
        : def.budgetCategories,
    shopping: {
      useAutoHeadcount: data.shopping?.useAutoHeadcount ?? false,
      manualHeadcount: Number(data.shopping?.manualHeadcount || def.defaultHeadcount),
      activeRecipes: data.shopping?.activeRecipes || Object.fromEntries(def.recipes.map((r) => [r.id, r.active])),
      checkedItems: data.shopping?.checkedItems || {},
      priceOverrides: data.shopping?.priceOverrides || {},
      customItems: data.shopping?.customItems || {}
    }
  };
}

function getParticipantsList(state) {
  return Object.entries(state.participants || {})
    .map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "pt-BR"));
}

function computeFinancials(state) {
  const participants = getParticipantsList(state);
  const tiers = state.tiers || [];

  const realCountByTier = {};
  participants.forEach((p) => {
    realCountByTier[p.tierId] = (realCountByTier[p.tierId] || 0) + 1;
  });

  const dueFromParticipants = participants.reduce((s, p) => s + Number(p.due || 0), 0);
  const paidFromParticipants = participants.reduce((s, p) => s + Number(p.paid || 0), 0);
  const extraSimRevenue = tiers.reduce(
    (s, t) => s + Number(t.extraSim || 0) * Number(t.price || 0),
    0
  );

  const totalToReceive = dueFromParticipants + extraSimRevenue;
  const totalReceived = paidFromParticipants;
  const totalBudget = (state.budgetCategories || []).reduce(
    (s, c) => s + Number(c.amount || 0),
    0
  );

  const projectedCash = totalToReceive - totalBudget;
  const cashInHand = totalReceived - totalBudget;

  return {
    participants,
    realCountByTier,
    dueFromParticipants,
    extraSimRevenue,
    totalToReceive,
    totalReceived,
    totalBudget,
    projectedCash,
    cashInHand
  };
}

function computeShoppingItems(eventKey, state) {
  const def = EVENT_DEFAULTS[eventKey];
  const participantsCount = Object.keys(state.participants || {}).length;
  const headcount =
    state.shopping.useAutoHeadcount && participantsCount > 0
      ? participantsCount
      : Math.max(1, Number(state.shopping.manualHeadcount || def.defaultHeadcount));

  const items = [];
  def.recipes.forEach((recipe) => {
    const isActive = state.shopping.activeRecipes?.[recipe.id] !== false;
    if (!isActive) return;

    const factor = headcount / recipe.basePeople;
    recipe.items.forEach((it) => {
      const scaledQty =
        it.unit === "kg" || it.unit === "L"
          ? Math.round(it.baseQty * factor * 10) / 10
          : Math.max(1, Math.ceil(it.baseQty * factor));
      const defaultEstCost = Math.round(scaledQty * it.unitCost * 100) / 100;
      const override = state.shopping.priceOverrides?.[it.id];
      const finalCost = override !== undefined && override !== "" ? Number(override) : defaultEstCost;

      items.push({
        id: it.id,
        name: it.name,
        group: it.group,
        qtyText: formatQty(scaledQty, it.unit),
        cost: finalCost,
        isCustom: false,
        checked: !!state.shopping.checkedItems?.[it.id]
      });
    });
  });

  Object.entries(state.shopping.customItems || {}).forEach(([id, ci]) => {
    items.push({
      id,
      name: ci.name,
      group: ci.group || "Itens Avulsos",
      qtyText: ci.qtyText || "1 un",
      cost: Number(ci.cost || 0),
      isCustom: true,
      checked: !!ci.checked
    });
  });

  return { headcount, participantsCount, items };
}

// ==========================================================================
// RENDERIZAÇÃO PRINCIPAL DO EVENTO
// ==========================================================================
function renderEvent(eventKey) {
  const root = document.getElementById(`event-root-${eventKey}`);
  const state = eventStates[eventKey];
  if (!root || !state) return;

  const def = EVENT_DEFAULTS[eventKey];
  const fin = computeFinancials(state);
  const shop = computeShoppingItems(eventKey, state);
  const activeSubTab = eventSubTabs[eventKey] || "participantes";

  const totalShopCost = shop.items.reduce((s, i) => s + Number(i.cost || 0), 0);
  const checkedShopCount = shop.items.filter((i) => i.checked).length;

  if (!simDraftByEvent[eventKey]) {
    syncSimDraftFromState(eventKey);
  }
  const simDraft = simDraftByEvent[eventKey];
  const simRecipesSet = new Set(simDraft.selectedRecipes || []);
  const simEstimated = def.recipes
    .filter((r) => simRecipesSet.has(r.id))
    .reduce((sum, r) => sum + computeSimRecipeCost(r, simDraft.headcount), 0);
  const simPerPerson = simEstimated / Math.max(1, simDraft.headcount);
  const simProjectedCollection = Math.max(1, simDraft.headcount) * Math.max(0, Number(simDraft.contributionGoal || 0));
  const simBalance = simProjectedCollection - simEstimated;
  const currentCostPerPerson = totalShopCost / Math.max(1, shop.headcount);

  root.innerHTML = `
    <div class="panel-header">
      <div>
        <span class="section-eyebrow">Gestão Completa de Evento</span>
        <h2 class="panel-title">${def.title}</h2>
        <p class="section-subtitle" style="margin-top:4px;">${def.subtitle}</p>
      </div>
    </div>

    <!-- KPIs Financeiros em Tempo Real -->
    <div class="kpi-grid-5">
      <div class="kpi-card">
        <span class="kpi-label">Total a Receber</span>
        <strong class="kpi-value">${formatBRL(fin.totalToReceive)}</strong>
        <span class="kpi-sub">${fin.participants.length} inscritos${fin.extraSimRevenue > 0 ? " + simulação" : ""}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Já Recebido</span>
        <strong class="kpi-value">${formatBRL(fin.totalReceived)}</strong>
        <span class="kpi-sub">${fin.participants.filter((p) => p.isPaid).length} quitados</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Gasto Previsto</span>
        <strong class="kpi-value">${formatBRL(fin.totalBudget)}</strong>
        <span class="kpi-sub">${state.budgetCategories.length} categorias</span>
      </div>
      <div class="kpi-card ${fin.projectedCash >= 0 ? "kpi-positive" : "kpi-negative"}">
        <span class="kpi-label">Caixa Previsto</span>
        <strong class="kpi-value">${formatBRL(fin.projectedCash)}</strong>
        <span class="kpi-sub">A Receber − Gasto</span>
      </div>
      <div class="kpi-card ${fin.cashInHand >= 0 ? "kpi-positive" : "kpi-negative"}">
        <span class="kpi-label">Saldo em Mãos</span>
        <strong class="kpi-value">${formatBRL(fin.cashInHand)}</strong>
        <span class="kpi-sub">Recebido − Gasto</span>
      </div>
    </div>

    <!-- Sub-abas das 3 Seções -->
    <div class="event-subtabs">
      <button type="button" class="event-subtab ${activeSubTab === "participantes" ? "active" : ""}" data-subtab="participantes">
        👥 1. Participantes (${fin.participants.length})
      </button>
      <button type="button" class="event-subtab ${activeSubTab === "simulacao" ? "active" : ""}" data-subtab="simulacao">
        📊 2. Simulação Financeira
      </button>
      <button type="button" class="event-subtab ${activeSubTab === "compras" ? "active" : ""}" data-subtab="compras">
        🛒 3. Lista de Compras (${checkedShopCount}/${shop.items.length})
      </button>
    </div>

    <!-- ==================== SEÇÃO 1: PARTICIPANTES ==================== -->
    <div class="event-section ${activeSubTab === "participantes" ? "active" : ""}" data-section="participantes">
      <div class="app-card" style="margin-bottom:20px;">
        <div class="card-head">
          <h3>➕ Adicionar Participante</h3>
        </div>
        <form class="form-row-participant js-add-participant">
          <div class="form-field">
            <label>Nome</label>
            <input type="text" name="name" class="input-field" placeholder="Nome do participante..." required />
          </div>
          <div class="form-field">
            <label>Categoria de Valor</label>
            <select name="tierId" class="input-field js-tier-select">
              ${state.tiers
                .map((t) => `<option value="${escapeHtml(t.id)}" data-price="${t.price}">${escapeHtml(t.name)} (${formatBRL(t.price)})</option>`)
                .join("")}
            </select>
          </div>
          <div class="form-field">
            <label>Valor Devido (R$)</label>
            <input type="number" name="due" class="input-field js-due-input" step="0.01" min="0" inputmode="decimal" value="${state.tiers[0]?.price ?? 0}" required />
          </div>
          <button type="submit" class="btn btn-gold btn-sm">Adicionar</button>
        </form>
      </div>

      <div class="app-card">
        <div class="card-head">
          <h3>📋 Lista de Participantes</h3>
          <span class="badge-cat">Confirmados: ${fin.participants.length} | Pagos: ${fin.participants.filter((p) => p.isPaid).length}</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Categoria</th>
                <th class="num">Devido (R$)</th>
                <th class="num">Pago (R$)</th>
                <th class="actions-col">Pago?</th>
                <th class="actions-col">Ação</th>
              </tr>
            </thead>
            <tbody>
              ${
                fin.participants.length === 0
                  ? `<tr><td colspan="6" class="empty-msg">Nenhum participante cadastrado ainda.</td></tr>`
                  : fin.participants
                      .map(
                        (p) => `
                    <tr class="${p.isPaid ? "row-paid" : ""}">
                      <td><strong>${escapeHtml(p.name)}</strong></td>
                      <td>
                        <select class="inline-select js-p-tier" data-pid="${escapeHtml(p.id)}">
                          ${state.tiers
                            .map(
                              (t) =>
                                `<option value="${escapeHtml(t.id)}" ${p.tierId === t.id ? "selected" : ""}>${escapeHtml(t.name)}</option>`
                            )
                            .join("")}
                        </select>
                      </td>
                      <td class="num">
                        <input type="number" class="inline-input-num js-p-due" data-pid="${escapeHtml(p.id)}" step="0.01" min="0" inputmode="decimal" value="${Number(p.due || 0)}" />
                      </td>
                      <td class="num">
                        <input type="number" class="inline-input-num js-p-paid" data-pid="${escapeHtml(p.id)}" step="0.01" min="0" inputmode="decimal" value="${Number(p.paid || 0)}" />
                      </td>
                      <td class="actions-col">
                        <input type="checkbox" class="check-paid js-p-check" data-pid="${escapeHtml(p.id)}" ${p.isPaid ? "checked" : ""} />
                      </td>
                      <td class="actions-col">
                        <button type="button" class="btn-delete-row js-p-del" data-pid="${escapeHtml(p.id)}" title="Remover">✕</button>
                      </td>
                    </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ==================== SEÇÃO 2: SIMULAÇÃO FINANCEIRA ==================== -->
    <div class="event-section ${activeSubTab === "simulacao" ? "active" : ""}" data-section="simulacao">
      <div class="event-two-col">
        <div class="app-card">
          <div class="card-head">
            <h3>🎟️ Categorias de Valor (Receitas)</h3>
          </div>
          <p class="empty-msg" style="text-align:left; padding:0 0 12px;">
            Os <strong>Inscritos</strong> vêm da aba Participantes. Use <strong>+ Simular</strong> para projetar pessoas extras.
          </p>

          <div class="table-wrap" style="margin-bottom:14px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th class="num">Valor (R$)</th>
                  <th class="num">Inscritos</th>
                  <th class="num">+ Simular</th>
                  <th class="actions-col">Ação</th>
                </tr>
              </thead>
              <tbody>
                ${state.tiers
                  .map((t, idx) => {
                    const realCount = fin.realCountByTier[t.id] || 0;
                    return `
                      <tr>
                        <td><strong>${escapeHtml(t.name)}</strong></td>
                        <td class="num">
                          <input type="number" class="inline-input-num js-tier-price" data-idx="${idx}" step="1" min="0" inputmode="decimal" value="${Number(t.price || 0)}" />
                        </td>
                        <td class="num"><span class="badge-cat">${realCount}</span></td>
                        <td class="num">
                          <input type="number" class="inline-input-num js-tier-extra" data-idx="${idx}" step="1" min="0" inputmode="numeric" style="width:70px;" value="${Number(t.extraSim || 0)}" />
                        </td>
                        <td class="actions-col">
                          <button type="button" class="btn-delete-row js-tier-del" data-idx="${idx}" title="Excluir categoria">✕</button>
                        </td>
                      </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>

          <form class="inline-form js-add-tier" style="margin-bottom:0;">
            <input type="text" name="tierName" class="input-field input-sm" placeholder="Nova categoria (ex: Sócio, Criança)..." required />
            <input type="number" name="tierPrice" class="input-field input-sm" style="width:120px;" step="1" min="0" inputmode="decimal" placeholder="R$ 0" required />
            <button type="submit" class="btn btn-primary btn-sm">+ Categoria</button>
          </form>
        </div>

        <div class="app-card">
          <div class="card-head">
            <h3>💸 Gastos Previstos</h3>
            <span class="badge-cat">Total: ${formatBRL(fin.totalBudget)}</span>
          </div>
          <div class="table-wrap" style="margin-bottom:14px;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Categoria</th>
                  <th class="num">Previsto (R$)</th>
                  <th class="actions-col">Ação</th>
                </tr>
              </thead>
              <tbody>
                ${state.budgetCategories
                  .map(
                    (c, idx) => `
                  <tr>
                    <td><strong>${escapeHtml(c.name)}</strong></td>
                    <td class="num">
                      <input type="number" class="inline-input-num js-budget-amt" data-idx="${idx}" step="10" min="0" inputmode="decimal" value="${Number(c.amount || 0)}" />
                    </td>
                    <td class="actions-col">
                      <button type="button" class="btn-delete-row js-budget-del" data-idx="${idx}" title="Remover">✕</button>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <form class="inline-form js-add-budget" style="margin-bottom:0;">
            <input type="text" name="catName" class="input-field input-sm" placeholder="Outro gasto previsto..." required />
            <input type="number" name="catAmount" class="input-field input-sm" style="width:120px;" step="10" min="0" inputmode="decimal" placeholder="R$ 0" required />
            <button type="submit" class="btn btn-primary btn-sm">+ Gasto</button>
          </form>
        </div>
      </div>
      <!-- Simulador em Rascunho: Público, Cardápio e Rateio -->
      <div class="app-card" style="margin-top:20px;">
        <div class="card-head">
          <div>
            <h3>🧮 Simulador de Público, Cardápio e Rateio</h3>
            <p class="empty-msg" style="text-align:left;padding:4px 0 0;">
              Simule diferentes cenários de público, blocos de cardápio e valor por pessoa antes de aplicar oficialmente na lista de compras.
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm js-sim-reset">↺ Resetar simulação</button>
            <button type="button" class="btn btn-gold btn-sm js-sim-apply">✓ Aplicar no evento</button>
          </div>
        </div>

        <div class="form-row" style="margin-top:12px;">
          <div class="form-field">
            <label for="sim-hc-${eventKey}">Público Simulado (pessoas)</label>
            <input id="sim-hc-${eventKey}" type="number" class="input-field js-sim-headcount" min="1" max="300" inputmode="numeric" value="${simDraft.headcount}" />
          </div>
          <div class="form-field">
            <label for="sim-goal-${eventKey}">Contribuição Média Simulada por Pessoa (R$)</label>
            <input id="sim-goal-${eventKey}" type="number" class="input-field js-sim-goal" step="0.01" min="0" inputmode="decimal" value="${Number(simDraft.contributionGoal || 0).toFixed(2)}" />
          </div>
        </div>

        <div class="recipes-grid" style="margin-top:16px;">
          ${def.recipes
            .map((rec) => {
              const active = simRecipesSet.has(rec.id);
              const sum = computeSimRecipeCost(rec, simDraft.headcount);
              return `
              <label class="recipe-toggle-card ${active ? "active" : ""}">
                <input type="checkbox" class="js-sim-recipe" value="${escapeHtml(rec.id)}" ${active ? "checked" : ""} />
                <div class="recipe-toggle-info">
                  <strong>${escapeHtml(rec.name)}</strong>
                  <span>Simulação p/ ${simDraft.headcount} pessoas: <strong>${formatBRL(sum)}</strong></span>
                </div>
              </label>`;
            })
            .join("")}
        </div>
      </div>

      <div class="kpi-grid" style="margin-top:16px;">
        <div class="kpi-card">
          <span class="kpi-label">Custo Simulado</span>
          <strong class="kpi-value">${formatBRL(simEstimated)}</strong>
          <span class="kpi-sub">para ${simDraft.headcount} pessoas</span>
        </div>
        <div class="kpi-card kpi-highlight">
          <span class="kpi-label">Custo Justo / Pessoa</span>
          <strong class="kpi-value">${formatBRL(simPerPerson)}</strong>
          <span class="kpi-sub">rateio exato do cenário</span>
        </div>
        <div class="kpi-card ${simBalance >= 0 ? "kpi-positive" : "kpi-negative"}">
          <span class="kpi-label">Saldo Projetado</span>
          <strong class="kpi-value">${simBalance >= 0 ? "+" : ""}${formatBRL(simBalance)}</strong>
          <span class="kpi-sub">arrecadação prevista: ${formatBRL(simProjectedCollection)}</span>
        </div>
      </div>

      <div class="app-card" style="margin-top:16px;">
        <div class="card-head">
          <h3>📌 Comparativo com o Cenário Atual</h3>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Indicador</th>
                <th class="num">Cenário Atual</th>
                <th class="num">Cenário Simulado</th>
                <th class="num">Diferença</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Público</strong></td>
                <td class="num">${shop.headcount} pessoas</td>
                <td class="num">${simDraft.headcount} pessoas</td>
                <td class="num">${simDraft.headcount - shop.headcount >= 0 ? "+" : ""}${simDraft.headcount - shop.headcount}</td>
              </tr>
              <tr>
                <td><strong>Custo Total Estimado</strong></td>
                <td class="num">${formatBRL(totalShopCost)}</td>
                <td class="num">${formatBRL(simEstimated)}</td>
                <td class="num">${simEstimated - totalShopCost >= 0 ? "+" : ""}${formatBRL(simEstimated - totalShopCost)}</td>
              </tr>
              <tr>
                <td><strong>Custo por Pessoa</strong></td>
                <td class="num">${formatBRL(currentCostPerPerson)}</td>
                <td class="num">${formatBRL(simPerPerson)}</td>
                <td class="num">${simPerPerson - currentCostPerPerson >= 0 ? "+" : ""}${formatBRL(simPerPerson - currentCostPerPerson)}</td>
              </tr>
              <tr>
                <td><strong>Inscritos Cadastrados</strong></td>
                <td class="num">${fin.participants.length}</td>
                <td class="num">${simDraft.headcount} (previstos)</td>
                <td class="num">${formatBRL(fin.totalReceived)} arrecadado hoje</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- ==================== SEÇÃO 3: LISTA DE COMPRAS DINÂMICA ==================== -->
    <div class="event-section ${activeSubTab === "compras" ? "active" : ""}" data-section="compras">
      <div class="headcount-bar">
        <div>
          <strong style="font-size:1.05rem;">📐 Cálculo Automático por Pessoa</strong>
          <div style="font-size:0.82rem; color:var(--text-on-dark-muted);">
            As quantidades e custos das receitas abaixo se ajustam automaticamente ao número de pessoas.
          </div>
        </div>
        <div class="headcount-controls">
          <label style="font-size:0.84rem; display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="checkbox" class="js-auto-headcount" ${state.shopping.useAutoHeadcount ? "checked" : ""} />
            Usar inscritos (${shop.participantsCount})
          </label>
          <input type="number" class="headcount-input js-manual-headcount" min="1" max="300" inputmode="numeric" value="${shop.headcount}" ${state.shopping.useAutoHeadcount && shop.participantsCount > 0 ? "disabled" : ""} />
          <span style="font-size:0.84rem; font-weight:700;">pessoas</span>
          <button type="button" class="btn btn-gold btn-sm js-copy-shop-wa">📋 Copiar Lista</button>
        </div>
      </div>

      <div class="recipes-grid">
        ${def.recipes
          .map((r) => {
            const isActive = state.shopping.activeRecipes?.[r.id] !== false;
            return `
              <label class="recipe-toggle-card ${isActive ? "active" : ""}">
                <input type="checkbox" class="js-toggle-recipe" data-rid="${escapeHtml(r.id)}" ${isActive ? "checked" : ""} />
                <div class="recipe-toggle-info">
                  <strong>${escapeHtml(r.name)}</strong>
                  <span>${escapeHtml(r.desc)}</span>
                </div>
              </label>`;
          })
          .join("")}
      </div>

      <div class="app-card" style="margin-bottom:20px;">
        <div class="card-head">
          <h3>🛒 Checklist de Compras — Estimativa: ${formatBRL(totalShopCost)}</h3>
          <span class="badge-cat">${checkedShopCount}/${shop.items.length} comprados</span>
        </div>

        <form class="form-row-custom-item js-add-custom-item">
          <div class="form-field">
            <label>Item avulso</label>
            <input type="text" name="itemName" class="input-field input-sm" placeholder="Ex: Carvão extra, gelo, doce..." required />
          </div>
          <div class="form-field">
            <label>Quantidade</label>
            <input type="text" name="itemQty" class="input-field input-sm" placeholder="Ex: 2 pcts" value="1 un" />
          </div>
          <div class="form-field">
            <label>Valor (R$)</label>
            <input type="number" name="itemCost" class="input-field input-sm" step="0.01" min="0" inputmode="decimal" placeholder="0,00" />
          </div>
          <button type="submit" class="btn btn-primary btn-sm">+ Item</button>
        </form>

        <div class="js-shopping-list">
          ${renderShoppingGroupsHTML(shop.items)}
        </div>
      </div>
    </div>
  `;

  bindEventHandlers(eventKey, root, state, shop);
}

function renderShoppingGroupsHTML(items) {
  if (items.length === 0) {
    return `<p class="empty-msg">Ative pelo menos uma receita acima ou adicione itens avulsos.</p>`;
  }
  const groups = {};
  items.forEach((it) => {
    if (!groups[it.group]) groups[it.group] = [];
    groups[it.group].push(it);
  });

  return Object.entries(groups)
    .map(([groupName, groupItems]) => {
      const subtotal = groupItems.reduce((s, i) => s + Number(i.cost || 0), 0);
      return `
        <div class="shopping-group-title">
          <span>${escapeHtml(groupName)}</span>
          <span>${formatBRL(subtotal)}</span>
        </div>
        ${groupItems
          .map(
            (it) => `
          <div class="shopping-item-row ${it.checked ? "checked" : ""}">
            <input type="checkbox" class="check-paid js-shop-check" data-id="${escapeHtml(it.id)}" data-custom="${it.isCustom}" ${it.checked ? "checked" : ""} />
            <div class="shop-item-name">
              ${escapeHtml(it.name)}
            </div>
            <span class="qty-pill">${escapeHtml(it.qtyText)}</span>
            <input type="number" class="inline-input-num js-shop-price" data-id="${escapeHtml(it.id)}" data-custom="${it.isCustom}" step="0.01" min="0" inputmode="decimal" value="${Number(it.cost || 0).toFixed(2)}" title="Editar preço estimado ou real" />
            ${
              it.isCustom
                ? `<button type="button" class="btn-delete-row js-shop-del" data-id="${escapeHtml(it.id)}" title="Excluir item avulso">✕</button>`
                : `<span style="width:28px;"></span>`
            }
          </div>`
          )
          .join("")}
      `;
    })
    .join("");
}

// ==========================================================================
// EVENT HANDLERS (CONECTADOS AO FIREBASE)
// ==========================================================================
function bindEventHandlers(eventKey, root, state, shop) {
  const basePath = `eventos/${eventKey}`;

  root.querySelectorAll(".event-subtab").forEach((btn) => {
    btn.addEventListener("click", () => {
      eventSubTabs[eventKey] = btn.dataset.subtab;
      renderEvent(eventKey);
    });
  });

  const tierSel = root.querySelector(".js-tier-select");
  const dueInput = root.querySelector(".js-due-input");
  tierSel?.addEventListener("change", () => {
    const opt = tierSel.options[tierSel.selectedIndex];
    if (opt && dueInput) dueInput.value = opt.dataset.price || 0;
  });

  root.querySelector(".js-add-participant")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("name") || "").trim();
    const tierId = String(fd.get("tierId") || "");
    const due = Math.max(0, Number(fd.get("due") || 0));
    if (!name) return;

    await safeWrite(
      () => set(push(ref(db, `${basePath}/participants`)), { name, tierId, due, paid: 0, isPaid: false, createdAt: Date.now() }),
      `${name} adicionado!`
    );
  });

  root.querySelectorAll(".js-p-tier").forEach((sel) => {
    sel.addEventListener("change", async (e) => {
      const pid = e.target.dataset.pid;
      const newTierId = e.target.value;
      const tier = state.tiers.find((t) => t.id === newTierId);
      const updates = { tierId: newTierId };
      if (tier) updates.due = Number(tier.price || 0);
      await safeWrite(() => update(ref(db, `${basePath}/participants/${pid}`), updates));
    });
  });

  root.querySelectorAll(".js-p-due").forEach((inp) => {
    inp.addEventListener("change", async (e) => {
      const pid = e.target.dataset.pid;
      await safeWrite(() =>
        update(ref(db, `${basePath}/participants/${pid}`), {
          due: Math.max(0, Number(e.target.value || 0))
        })
      );
    });
  });

  root.querySelectorAll(".js-p-paid").forEach((inp) => {
    inp.addEventListener("change", async (e) => {
      const pid = e.target.dataset.pid;
      const paidVal = Math.max(0, Number(e.target.value || 0));
      const p = state.participants[pid];
      await safeWrite(() =>
        update(ref(db, `${basePath}/participants/${pid}`), {
          paid: paidVal,
          isPaid: p ? paidVal >= Number(p.due || 0) && Number(p.due || 0) > 0 : false
        })
      );
    });
  });

  root.querySelectorAll(".js-p-check").forEach((chk) => {
    chk.addEventListener("change", async (e) => {
      const pid = e.target.dataset.pid;
      const p = state.participants[pid];
      if (!p) return;
      const checked = e.target.checked;
      await safeWrite(() =>
        update(ref(db, `${basePath}/participants/${pid}`), {
          isPaid: checked,
          paid: checked ? Number(p.due || 0) : 0
        })
      );
    });
  });

  root.querySelectorAll(".js-p-del").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const pid = e.target.dataset.pid;
      if (!confirm("Remover este participante?")) return;
      await safeWrite(() => remove(ref(db, `${basePath}/participants/${pid}`)), "Participante removido.");
    });
  });

  root.querySelectorAll(".js-tier-price").forEach((inp) => {
    inp.addEventListener("change", async (e) => {
      const idx = Number(e.target.dataset.idx);
      const updated = state.tiers.map((t, i) =>
        i === idx ? { ...t, price: Math.max(0, Number(e.target.value || 0)) } : t
      );
      await safeWrite(() => set(ref(db, `${basePath}/tiers`), updated));
    });
  });

  root.querySelectorAll(".js-tier-extra").forEach((inp) => {
    inp.addEventListener("change", async (e) => {
      const idx = Number(e.target.dataset.idx);
      const updated = state.tiers.map((t, i) =>
        i === idx ? { ...t, extraSim: Math.max(0, Math.floor(Number(e.target.value || 0))) } : t
      );
      await safeWrite(() => set(ref(db, `${basePath}/tiers`), updated));
    });
  });

  root.querySelectorAll(".js-tier-del").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      if (state.tiers.length <= 1) {
        showToast("É necessário manter ao menos uma categoria de valor.", true);
        return;
      }
      const idx = Number(e.target.dataset.idx);
      if (!confirm("Excluir esta categoria de valor?")) return;
      const updated = state.tiers.filter((_, i) => i !== idx);
      await safeWrite(() => set(ref(db, `${basePath}/tiers`), updated), "Categoria removida.");
    });
  });

  root.querySelector(".js-add-tier")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("tierName") || "").trim();
    const price = Math.max(0, Number(fd.get("tierPrice") || 0));
    if (!name) return;
    const updated = [...state.tiers, { id: slugId("tier"), name, price, extraSim: 0 }];
    await safeWrite(() => set(ref(db, `${basePath}/tiers`), updated), `Categoria "${name}" adicionada!`);
  });

  root.querySelectorAll(".js-budget-amt").forEach((inp) => {
    inp.addEventListener("change", async (e) => {
      const idx = Number(e.target.dataset.idx);
      const updated = state.budgetCategories.map((c, i) =>
        i === idx ? { ...c, amount: Math.max(0, Number(e.target.value || 0)) } : c
      );
      await safeWrite(() => set(ref(db, `${basePath}/budgetCategories`), updated));
    });
  });

  root.querySelectorAll(".js-budget-del").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const idx = Number(e.target.dataset.idx);
      if (!confirm("Remover esta categoria de gasto?")) return;
      const updated = state.budgetCategories.filter((_, i) => i !== idx);
      await safeWrite(() => set(ref(db, `${basePath}/budgetCategories`), updated), "Gasto removido.");
    });
  });

  root.querySelector(".js-add-budget")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("catName") || "").trim();
    const amount = Math.max(0, Number(fd.get("catAmount") || 0));
    if (!name) return;
    const updated = [...state.budgetCategories, { id: slugId("cat"), name, amount }];
    await safeWrite(() => set(ref(db, `${basePath}/budgetCategories`), updated), `Gasto "${name}" adicionado!`);
  });

  root.querySelector(".js-auto-headcount")?.addEventListener("change", async (e) => {
    await safeWrite(() =>
      update(ref(db, `${basePath}/shopping`), { useAutoHeadcount: e.target.checked })
    );
  });

  root.querySelector(".js-manual-headcount")?.addEventListener("change", async (e) => {
    const val = Math.max(1, Math.min(300, Math.floor(Number(e.target.value || 1))));
    await safeWrite(() =>
      update(ref(db, `${basePath}/shopping`), { manualHeadcount: val })
    );
  });

  root.querySelectorAll(".js-toggle-recipe").forEach((chk) => {
    chk.addEventListener("change", async (e) => {
      const rid = e.target.dataset.rid;
      await safeWrite(() =>
        set(ref(db, `${basePath}/shopping/activeRecipes/${rid}`), e.target.checked)
      );
    });
  });

  root.querySelector(".js-add-custom-item")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("itemName") || "").trim();
    const qtyText = String(fd.get("itemQty") || "1 un").trim();
    const cost = Math.max(0, Number(fd.get("itemCost") || 0));
    if (!name) return;
    await safeWrite(
      () => set(push(ref(db, `${basePath}/shopping/customItems`)), { name, qtyText, cost, group: "Itens Avulsos", checked: false }),
      "Item adicionado à lista!"
    );
  });

  root.querySelectorAll(".js-shop-check").forEach((chk) => {
    chk.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      const isCustom = e.target.dataset.custom === "true";
      const checked = e.target.checked;
      if (isCustom) {
        await safeWrite(() => update(ref(db, `${basePath}/shopping/customItems/${id}`), { checked }));
      } else {
        await safeWrite(() => set(ref(db, `${basePath}/shopping/checkedItems/${id}`), checked));
      }
    });
  });

  root.querySelectorAll(".js-shop-price").forEach((inp) => {
    inp.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      const isCustom = e.target.dataset.custom === "true";
      const cost = Math.max(0, Number(e.target.value || 0));
      if (isCustom) {
        await safeWrite(() => update(ref(db, `${basePath}/shopping/customItems/${id}`), { cost }));
      } else {
        await safeWrite(() => set(ref(db, `${basePath}/shopping/priceOverrides/${id}`), cost));
      }
    });
  });

  root.querySelectorAll(".js-shop-del").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.target.dataset.id;
      await safeWrite(() => remove(ref(db, `${basePath}/shopping/customItems/${id}`)), "Item removido.");
    });
  });

  root.querySelector(".js-copy-shop-wa")?.addEventListener("click", async () => {
    const def = EVENT_DEFAULTS[eventKey];
    const total = shop.items.reduce((s, i) => s + Number(i.cost || 0), 0);
    const groups = {};
    shop.items.forEach((it) => {
      if (!groups[it.group]) groups[it.group] = [];
      groups[it.group].push(it);
    });

    const lines = [
      `*${def.title} — Lista de Compras (${shop.headcount} pessoas)*`,
      ""
    ];
    Object.entries(groups).forEach(([gName, gItems]) => {
      lines.push(`*${gName}*`);
      gItems.forEach((it) => {
        const mark = it.checked ? "✅" : "⬜";
        lines.push(`${mark} ${it.name} — ${it.qtyText} (${formatBRL(it.cost)})`);
      });
      lines.push("");
    });
    lines.push(`*Estimativa total:* ${formatBRL(total)}`);

    const ok = await copyTextToClipboard(lines.join("\n"));
    if (ok) {
      showToast("Lista copiada para o WhatsApp!");
    } else {
      showToast("Não foi possível copiar automaticamente.", true);
    }
  });

  // --- Simulador em Rascunho ---
  root.querySelector(".js-sim-headcount")?.addEventListener("change", (e) => {
    if (!simDraftByEvent[eventKey]) syncSimDraftFromState(eventKey);
    simDraftByEvent[eventKey].headcount = Math.max(1, Math.min(300, Number(e.target.value || 1)));
    renderEvent(eventKey);
  });

  root.querySelector(".js-sim-goal")?.addEventListener("change", (e) => {
    if (!simDraftByEvent[eventKey]) syncSimDraftFromState(eventKey);
    simDraftByEvent[eventKey].contributionGoal = Math.max(0, Number(e.target.value || 0));
    renderEvent(eventKey);
  });

  root.querySelectorAll(".js-sim-recipe").forEach((chk) => {
    chk.addEventListener("change", () => {
      if (!simDraftByEvent[eventKey]) syncSimDraftFromState(eventKey);
      const current = new Set(simDraftByEvent[eventKey].selectedRecipes || []);
      if (chk.checked) current.add(chk.value);
      else current.delete(chk.value);
      simDraftByEvent[eventKey].selectedRecipes = [...current];
      renderEvent(eventKey);
    });
  });

  root.querySelector(".js-sim-reset")?.addEventListener("click", () => {
    delete simDraftByEvent[eventKey];
    syncSimDraftFromState(eventKey);
    renderEvent(eventKey);
    showToast("Simulação resetada para o cenário atual.");
  });

  root.querySelector(".js-sim-apply")?.addEventListener("click", async () => {
    const draft = simDraftByEvent[eventKey];
    if (!draft) return;
    const selectedSet = new Set(draft.selectedRecipes || []);
    const activeRecipesObj = Object.fromEntries(
      def.recipes.map((r) => [r.id, selectedSet.has(r.id)])
    );
    await safeWrite(
      () =>
        update(ref(db, `${basePath}/shopping`), {
          useAutoHeadcount: false,
          manualHeadcount: Math.max(1, Number(draft.headcount || def.defaultHeadcount)),
          activeRecipes: activeRecipesObj
        }),
      "Cenário simulado aplicado à lista de compras!"
    );
  });
}

// ==========================================================================
// SINCRONIZAÇÃO COM FIREBASE / AUTENTICAÇÃO
// ==========================================================================
function subscribeEvent(eventKey) {
  if (unsubscribers[eventKey]) return;
  const eventRef = ref(db, `eventos/${eventKey}`);
  unsubscribers[eventKey] = onValue(
    eventRef,
    (snapshot) => {
      eventStates[eventKey] = normalizeEventData(eventKey, snapshot.val());
      if (!simDraftByEvent[eventKey]) {
        syncSimDraftFromState(eventKey);
      }
      renderEvent(eventKey);
    },
    (err) => {
      console.error(`[Eventos] Erro ao carregar ${eventKey}:`, err);
      showToast("Erro ao sincronizar dados do evento.", true);
    }
  );
}

function unsubscribeAll() {
  Object.keys(unsubscribers).forEach((k) => {
    if (typeof unsubscribers[k] === "function") unsubscribers[k]();
    delete unsubscribers[k];
  });
}

function syncEventsAuth(authorized) {
  if (authorized) {
    Object.keys(EVENT_DEFAULTS).forEach(subscribeEvent);
  } else {
    unsubscribeAll();
  }
}

window.addEventListener("castelo:authchange", (e) => {
  syncEventsAuth(Boolean(e.detail?.authorized));
});

syncEventsAuth(isAuthorizedUser(getCurrentUser()));
