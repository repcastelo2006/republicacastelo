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
    subtitle: "Café da manhã, Churrasco no almoço e Ceia Natalina - base inicial para 30 pessoas",
    defaultHeadcount: 30,
    tiers: [
      { id: "morador", name: "Morador", price: 150, extraSim: 0 },
      { id: "ex_morador", name: "Ex-Morador", price: 180, extraSim: 0 },
      { id: "convidado", name: "Convidado / Agregado", price: 130, extraSim: 0 },
      { id: "isento", name: "Isento", price: 0, extraSim: 0 }
    ],
    budgetCategories: [
      { id: "acougue", name: "Açougue Swift", amount: 969.4 },
      { id: "mercado", name: "Mercado (Ceia + Café + Bebidas)", amount: 2647.2 },
      { id: "aluguel", name: "Aluguel", amount: 0 },
      { id: "chopp", name: "Chopp", amount: 800 },
      { id: "churrasqueiro", name: "Churrasqueiro", amount: 0 },
      { id: "faxineira", name: "Faxineira", amount: 250 }
    ],
    recipes: [
          {
                "id": "ceia_acougue_frios",
                "name": "🍗 Mercado — Açougue e Frios (Ceia)",
                "desc": "Chesters, Costela Bovina, Carne Moída, Bacon, Muçarela e Presunto",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m1",
                            "name": "2 Chesters",
                            "qtyLabel": "~7 kg total",
                            "note": "Perdigão (~R$ 37,50/kg)",
                            "basePrice": 262.5,
                            "group": "Mercado — Açougue e Frios (Ceia)"
                      },
                      {
                            "id": "cc_m2",
                            "name": "1 Costela Bovina (janela ou ripa)",
                            "qtyLabel": "~5 kg",
                            "note": "Friboi / Reserva (~R$ 31,50/kg)",
                            "basePrice": 157.5,
                            "group": "Mercado — Açougue e Frios (Ceia)"
                      },
                      {
                            "id": "cc_m3",
                            "name": "Carne Moída (Kafta + Lasanha)",
                            "qtyLabel": "4 kg (2 kg + 2 kg)",
                            "note": "Acém ou Patinho (~R$ 43,50/kg)",
                            "basePrice": 174.0,
                            "group": "Mercado — Açougue e Frios (Ceia)"
                      },
                      {
                            "id": "cc_m4",
                            "name": "Bacon (Arroz + Kafta)",
                            "qtyLabel": "800 g (500 g + 300 g)",
                            "note": "Sadia / Perdigão",
                            "basePrice": 26.0,
                            "group": "Mercado — Açougue e Frios (Ceia)"
                      },
                      {
                            "id": "cc_m5",
                            "name": "Queijo Muçarela (Lasanha + Kafta)",
                            "qtyLabel": "1,8 kg (1,5 kg + 300 g)",
                            "note": "Président / Piracanjuba / Aurora",
                            "basePrice": 86.5,
                            "group": "Mercado — Açougue e Frios (Ceia)"
                      },
                      {
                            "id": "cc_m6",
                            "name": "Presunto Cozido (Lasanha)",
                            "qtyLabel": "1 kg",
                            "note": "Sadia / Seara / Perdigão",
                            "basePrice": 30.0,
                            "group": "Mercado — Açougue e Frios (Ceia)"
                      }
                ]
          },
          {
                "id": "ceia_padaria_cafe",
                "name": "🥖 Mercado — Padaria e Café da Manhã",
                "desc": "Pães, frios extras, requeijão, manteiga, leite, café, filtros e açúcar",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m7",
                            "name": "Pão francês",
                            "qtyLabel": "50 a 60 un.",
                            "note": "Para churrasco + 2 cafés da manhã (29 pessoas)",
                            "basePrice": 55.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m8",
                            "name": "Pão de forma",
                            "qtyLabel": "3 pacotes",
                            "note": "Wickbold / Pullman / Seven Boys",
                            "basePrice": 27.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m9",
                            "name": "Queijo Muçarela ou Prato (fatiado)",
                            "qtyLabel": "1 kg",
                            "note": "Frios extras para café da manhã",
                            "basePrice": 48.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m10",
                            "name": "Presunto Cozido (fatiado)",
                            "qtyLabel": "1 kg",
                            "note": "Frios extras para café da manhã",
                            "basePrice": 30.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m11",
                            "name": "Requeijão cremoso",
                            "qtyLabel": "3 potes (200 g)",
                            "note": "Vigor / Poços de Caldas / Danone",
                            "basePrice": 27.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m12",
                            "name": "Manteiga (café da manhã)",
                            "qtyLabel": "2 potes (200 g)",
                            "note": "Aviação / Itambé / Président",
                            "basePrice": 27.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m13",
                            "name": "Leite integral/desnatado (café da manhã)",
                            "qtyLabel": "6 litros",
                            "note": "Piracanjuba / Italac / Parmalat",
                            "basePrice": 33.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m14",
                            "name": "Achocolatado em pó",
                            "qtyLabel": "1 lata/pct (400 g)",
                            "note": "Nescau / Toddy",
                            "basePrice": 11.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m15",
                            "name": "Café em pó",
                            "qtyLabel": "2 pcts (500 g cada)",
                            "note": "Pilão / Melitta / 3 Corações",
                            "basePrice": 56.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m16",
                            "name": "Filtro de café nº 103",
                            "qtyLabel": "1 caixa (30 un.)",
                            "note": "Melitta / 3 Corações",
                            "basePrice": 5.5,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m17",
                            "name": "Açúcar refinado",
                            "qtyLabel": "2 pcts (1 kg cada)",
                            "note": "União / Caravelas (1 kg café + 1 kg caipirinhas)",
                            "basePrice": 11.0,
                            "group": "Mercado — Padaria e Café da Manhã"
                      },
                      {
                            "id": "cc_m18",
                            "name": "Adoçante líquido",
                            "qtyLabel": "1 frasco (100 ml)",
                            "note": "Zero-Cal / Adocyl",
                            "basePrice": 6.5,
                            "group": "Mercado — Padaria e Café da Manhã"
                      }
                ]
          },
          {
                "id": "ceia_hortifruti",
                "name": "🥬 Mercado — Hortifruti",
                "desc": "Batata, tomate, cebola, limão, cenoura, pimentões, alho e temperos frescos",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m19",
                            "name": "Batata Inglesa / Monalisa",
                            "qtyLabel": "4 kg",
                            "note": "Salada de maionese (~R$ 10/kg)",
                            "basePrice": 40.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m20",
                            "name": "Tomate (Italiano / Carmem)",
                            "qtyLabel": "2 kg",
                            "note": "Vinagrete (~R$ 12/kg)",
                            "basePrice": 24.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m21",
                            "name": "Cebola",
                            "qtyLabel": "1,5 kg",
                            "note": "Vinagrete e temperos (~R$ 8/kg)",
                            "basePrice": 12.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m22",
                            "name": "Limão Taiti",
                            "qtyLabel": "4 kg",
                            "note": "Temperar carnes/saladas + bastante caipirinha",
                            "basePrice": 32.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m23",
                            "name": "Cenoura",
                            "qtyLabel": "1,5 kg",
                            "note": "Salada de maionese (1 kg) + arroz (500 g)",
                            "basePrice": 10.5,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m24",
                            "name": "Pimentões (verde/vermelho/amarelo)",
                            "qtyLabel": "500 g (3 un.)",
                            "note": "Vinagrete",
                            "basePrice": 8.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m25",
                            "name": "Alho in natura",
                            "qtyLabel": "300 g (~5 cabeças)",
                            "note": "Molhos de alho, arroz, carnes e temperos",
                            "basePrice": 12.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m26",
                            "name": "Cheiro-verde (salsinha e cebolinha)",
                            "qtyLabel": "3 maços",
                            "note": "Vinagrete, maionese, arroz e molho de alho",
                            "basePrice": 9.0,
                            "group": "Mercado — Hortifruti"
                      },
                      {
                            "id": "cc_m27",
                            "name": "Hortelã fresca",
                            "qtyLabel": "1 maço",
                            "note": "Tempero da manta de kafta",
                            "basePrice": 4.0,
                            "group": "Mercado — Hortifruti"
                      }
                ]
          },
          {
                "id": "ceia_mercearia",
                "name": "🛒 Mercado — Mercearia e Laticínios",
                "desc": "Lasanha, molhos, arroz, farofa, maionese, conservas, castanhas e azeite",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m28",
                            "name": "Massa para Lasanha",
                            "qtyLabel": "2 pcts (500 g cada)",
                            "note": "Renata / Adria",
                            "basePrice": 17.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m29",
                            "name": "Molho de Tomate",
                            "qtyLabel": "6 sachês (300 g)",
                            "note": "Pomarola / Heinz / Quero",
                            "basePrice": 22.8,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m30",
                            "name": "Manteiga (molho branco e chester)",
                            "qtyLabel": "1 pote (200 g)",
                            "note": "Aviação / Itambé",
                            "basePrice": 13.5,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m31",
                            "name": "Leite integral (molho branco)",
                            "qtyLabel": "2 litros",
                            "note": "Piracanjuba / Italac",
                            "basePrice": 11.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m32",
                            "name": "Farinha de trigo (molho branco)",
                            "qtyLabel": "1 pct (1 kg)",
                            "note": "Dona Benta / Renata",
                            "basePrice": 5.5,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m33",
                            "name": "Arroz Branco Tipo 1",
                            "qtyLabel": "1 pct (5 kg)",
                            "note": "Tio João / Camil (usa ~2,5 kg)",
                            "basePrice": 26.5,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m34",
                            "name": "Farofa pronta temperada",
                            "qtyLabel": "3 pcts (500 g cada)",
                            "note": "Yoki / Hikari (churrasco + ceia)",
                            "basePrice": 27.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m35",
                            "name": "Maionese Tradicional",
                            "qtyLabel": "3 potes (500 g cada)",
                            "note": "Hellmann's (2 salada + 1 molho de alho)",
                            "basePrice": 31.2,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m36",
                            "name": "Creme de leite (molhos de alho)",
                            "qtyLabel": "2 caixas (200 g)",
                            "note": "Nestlé / Piracanjuba / Itambé",
                            "basePrice": 9.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m37",
                            "name": "Milho verde em conserva",
                            "qtyLabel": "3 latas",
                            "note": "Quero / Bonduelle (arroz + maionese)",
                            "basePrice": 12.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m38",
                            "name": "Ervilha em conserva",
                            "qtyLabel": "2 latas",
                            "note": "Quero / Fugini (arroz de ceia)",
                            "basePrice": 8.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m39",
                            "name": "Azeitona verde fatiada",
                            "qtyLabel": "1 sachê/vidro (200 g)",
                            "note": "Vale Fértil / Rivoli (maionese)",
                            "basePrice": 9.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m40",
                            "name": "Ovos brancos/vermelhos",
                            "qtyLabel": "1 dúzia",
                            "note": "Salada de maionese",
                            "basePrice": 12.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m41",
                            "name": "Castanhas, nozes ou amêndoas",
                            "qtyLabel": "200 g",
                            "note": "Arroz de ceia (sem uva passa)",
                            "basePrice": 32.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m42",
                            "name": "Sal grosso",
                            "qtyLabel": "1 pct (1 kg)",
                            "note": "Cisne / Lebre (costela e churrasco)",
                            "basePrice": 5.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m43",
                            "name": "Vinagre de álcool ou maçã",
                            "qtyLabel": "1 frasco (750 ml)",
                            "note": "Castelo (vinagrete)",
                            "basePrice": 5.5,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m44",
                            "name": "Azeite de oliva ou óleo",
                            "qtyLabel": "1 frasco (500 ml)",
                            "note": "Gallo / Andorinha (vinagrete e molho de alho)",
                            "basePrice": 38.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      },
                      {
                            "id": "cc_m45",
                            "name": "Creme de cebola + pimenta síria",
                            "qtyLabel": "1 pct + 1 sachê",
                            "note": "Maggi / Kitano (tempero da kafta)",
                            "basePrice": 12.0,
                            "group": "Mercado — Mercearia e Laticínios"
                      }
                ]
          },
          {
                "id": "ceia_bebidas_gelo",
                "name": "🥤 Mercado — Bebidas e Gelo",
                "desc": "Água com e sem gás, refrigerantes, suco integral Prat's e gelo (40 kg)",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m46",
                            "name": "Água mineral sem gás",
                            "qtyLabel": "4 fardos (6 x 1,5 L)",
                            "note": "Crystal / Minalba / Bonafont (36 L)",
                            "basePrice": 64.0,
                            "group": "Mercado — Bebidas e Gelo"
                      },
                      {
                            "id": "cc_m47",
                            "name": "Água mineral com gás",
                            "qtyLabel": "1 fardo (12 x 500 ml)",
                            "note": "Crystal / Minalba",
                            "basePrice": 22.0,
                            "group": "Mercado — Bebidas e Gelo"
                      },
                      {
                            "id": "cc_m48",
                            "name": "Coca-Cola 2 L",
                            "qtyLabel": "8 garrafas",
                            "note": "Sugestão: 6 tradicional + 2 sem açúcar",
                            "basePrice": 88.0,
                            "group": "Mercado — Bebidas e Gelo"
                      },
                      {
                            "id": "cc_m49",
                            "name": "Guaraná Antarctica 2 L",
                            "qtyLabel": "6 garrafas",
                            "note": "Sugestão: 4 tradicional + 2 zero",
                            "basePrice": 57.0,
                            "group": "Mercado — Bebidas e Gelo"
                      },
                      {
                            "id": "cc_m50",
                            "name": "Suco de Laranja Integral Prat's",
                            "qtyLabel": "6 garrafas (900 ml)",
                            "note": "Prat's",
                            "basePrice": 72.0,
                            "group": "Mercado — Bebidas e Gelo"
                      },
                      {
                            "id": "cc_m51",
                            "name": "Gelo filtrado (para bebidas/caipirinha)",
                            "qtyLabel": "4 sacos (5 kg cada)",
                            "note": "20 kg total — consumo nos copos",
                            "basePrice": 60.0,
                            "group": "Mercado — Bebidas e Gelo"
                      },
                      {
                            "id": "cc_m52",
                            "name": "Gelo em cubo/escama (para coolers)",
                            "qtyLabel": "4 sacos (5 kg cada)",
                            "note": "20 kg total — manter bebidas geladas na praia",
                            "basePrice": 48.0,
                            "group": "Mercado — Bebidas e Gelo"
                      }
                ]
          },
          {
                "id": "ceia_sobremesa_acai",
                "name": "🍨 Mercado — Sobremesa (Açaí)",
                "desc": "Açaí 10 L, 5x Leite Condensado Moça e 5x Leite em Pó Ninho",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m53",
                            "name": "Açaí (caixa)",
                            "qtyLabel": "1 caixa (10 L)",
                            "note": "Frooty / Polpa Norte / Atacarejo",
                            "basePrice": 155.0,
                            "group": "Mercado — Sobremesa (Açaí)"
                      },
                      {
                            "id": "cc_m54",
                            "name": "Leite Condensado Leite Moça",
                            "qtyLabel": "5 caixas (395 g)",
                            "note": "Nestlé",
                            "basePrice": 42.5,
                            "group": "Mercado — Sobremesa (Açaí)"
                      },
                      {
                            "id": "cc_m55",
                            "name": "Leite em Pó Leite Ninho",
                            "qtyLabel": "5 latas (380 g)",
                            "note": "Nestlé",
                            "basePrice": 95.0,
                            "group": "Mercado — Sobremesa (Açaí)"
                      }
                ]
          },
          {
                "id": "ceia_churrasco_desc",
                "name": "🔥 Mercado — Churrasco e Descartáveis",
                "desc": "Carvão vegetal, sacos para assar, copos, pratos, cumbucas e talheres",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m56",
                            "name": "Carvão vegetal",
                            "qtyLabel": "3 sacos (5 kg cada)",
                            "note": "15 kg total — São José / Ipê",
                            "basePrice": 84.0,
                            "group": "Mercado — Churrasco e Descartáveis"
                      },
                      {
                            "id": "cc_m57",
                            "name": "Sacos para assar carne",
                            "qtyLabel": "2 caixas",
                            "note": "Assa Fácil / Wyda (costela e chester)",
                            "basePrice": 18.0,
                            "group": "Mercado — Churrasco e Descartáveis"
                      },
                      {
                            "id": "cc_m58",
                            "name": "Copos descartáveis (200 ml / 300 ml)",
                            "qtyLabel": "3 pacotes (100 un. cada)",
                            "note": "Copobras / Totalplast (300 un. para 2 dias)",
                            "basePrice": 27.0,
                            "group": "Mercado — Churrasco e Descartáveis"
                      },
                      {
                            "id": "cc_m59",
                            "name": "Pratos descartáveis rasos reforçados",
                            "qtyLabel": "70 un. (7 pcts)",
                            "note": "Copobras / Prafesta",
                            "basePrice": 42.0,
                            "group": "Mercado — Churrasco e Descartáveis"
                      },
                      {
                            "id": "cc_m60",
                            "name": "Pratos/cumbucas de sobremesa (p/ açaí)",
                            "qtyLabel": "50 un. (5 pcts)",
                            "note": "Copobras / Prafesta",
                            "basePrice": 25.0,
                            "group": "Mercado — Churrasco e Descartáveis"
                      },
                      {
                            "id": "cc_m61",
                            "name": "Talheres descartáveis reforçados",
                            "qtyLabel": "100 garfos, 100 facas, 50 colheres",
                            "note": "Copobras / Prafesta",
                            "basePrice": 45.0,
                            "group": "Mercado — Churrasco e Descartáveis"
                      },
                      {
                            "id": "cc_m62",
                            "name": "Palitos de dente",
                            "qtyLabel": "1 caixinha",
                            "note": "Gina / Fiat Lux",
                            "basePrice": 3.5,
                            "group": "Mercado — Churrasco e Descartáveis"
                      }
                ]
          },
          {
                "id": "ceia_limpeza",
                "name": "🧹 Mercado — Limpeza e Utilidades",
                "desc": "Sacos de lixo, detergente, esponjas, papel higiênico, guardanapos e alumínio",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_m63",
                            "name": "Saco de lixo 100 L reforçado",
                            "qtyLabel": "2 rolos (10–20 un. cada)",
                            "note": "Dover Roll / Embalixo (churrasco e cozinha)",
                            "basePrice": 30.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m64",
                            "name": "Saco de lixo 30 L ou 50 L",
                            "qtyLabel": "1 rolo (30 un.)",
                            "note": "Dover Roll / Embalixo (pias e banheiros)",
                            "basePrice": 10.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m65",
                            "name": "Detergente líquido (500 ml)",
                            "qtyLabel": "2 unidades",
                            "note": "Ypê / Limpol",
                            "basePrice": 5.2,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m66",
                            "name": "Bucha / esponja multiuso",
                            "qtyLabel": "1 pct (3–4 un.)",
                            "note": "Scotch-Brite / Assolan",
                            "basePrice": 6.5,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m67",
                            "name": "Lã de aço (assadeiras/grelha)",
                            "qtyLabel": "1 pct (8 un.)",
                            "note": "Bombril / Assolan",
                            "basePrice": 3.5,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m68",
                            "name": "Desinfetante (1 L)",
                            "qtyLabel": "1 unidade",
                            "note": "Pinho Sol / Ypê / Kalipto",
                            "basePrice": 8.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m69",
                            "name": "Limpador multiuso (500 ml)",
                            "qtyLabel": "1 unidade",
                            "note": "Veja",
                            "basePrice": 7.5,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m70",
                            "name": "Pano multiuso descartável",
                            "qtyLabel": "1 pct (5 un.)",
                            "note": "Perfex / Scott Duramax",
                            "basePrice": 9.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m71",
                            "name": "Papel higiênico folha dupla",
                            "qtyLabel": "1 pct (12 rolos)",
                            "note": "Neve / Personal / Dualette",
                            "basePrice": 22.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m72",
                            "name": "Sabonete líquido para mãos",
                            "qtyLabel": "2 frascos (250 ml)",
                            "note": "Protex / Lux",
                            "basePrice": 16.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m73",
                            "name": "Papel toalha",
                            "qtyLabel": "2 pcts (4 rolos total)",
                            "note": "Snob / Kitchen / Scott",
                            "basePrice": 15.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m74",
                            "name": "Guardanapo de papel",
                            "qtyLabel": "5 pcts (50 un. cada)",
                            "note": "Snob / Mili / Kitchen",
                            "basePrice": 20.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m75",
                            "name": "Filme PVC (plástico filme)",
                            "qtyLabel": "1 rolo",
                            "note": "Wyda / Alpfilm (cobrir travessas)",
                            "basePrice": 8.5,
                            "group": "Mercado — Limpeza e Utilidades"
                      },
                      {
                            "id": "cc_m76",
                            "name": "Papel alumínio largo (45 cm)",
                            "qtyLabel": "1 rolo",
                            "note": "Wyda / Boreda (costela, chester e manter quente)",
                            "basePrice": 16.0,
                            "group": "Mercado — Limpeza e Utilidades"
                      }
                ]
          },
          {
                "id": "ceia_churras_swift",
                "name": "🥩 Açougue Swift — Churrasco do Almoço",
                "desc": "Bovinos Nobres, Suínos, Aves, Linguiças, Pão de Alho e Queijo Coalho",
                "basePeople": 30,
                "active": true,
                "items": [
                      {
                            "id": "cc_s1",
                            "name": "Picanha Swift Legado 1855",
                            "qtyLabel": "~2,5 kg (2 peças)",
                            "note": "R$ 89,90/kg (desc. 2+ un.)",
                            "basePrice": 224.75,
                            "group": "Açougue Swift — Bovinos Nobres"
                      },
                      {
                            "id": "cc_s2",
                            "name": "Bife Ancho (Entrecôte) Swift Legado 1855",
                            "qtyLabel": "~2,5 kg (2 peças)",
                            "note": "R$ 59,90/kg (desc. 2+ un.)",
                            "basePrice": 149.75,
                            "group": "Açougue Swift — Bovinos Nobres"
                      },
                      {
                            "id": "cc_s3",
                            "name": "Bombom de Alcatra Swift Legado 1855",
                            "qtyLabel": "~1,5 kg (1 peça)",
                            "note": "R$ 73,90/kg",
                            "basePrice": 110.85,
                            "group": "Açougue Swift — Bovinos Nobres"
                      },
                      {
                            "id": "cc_s4",
                            "name": "Picanha Suína Temperada Swift",
                            "qtyLabel": "~2 kg (2 peças)",
                            "note": "R$ 28,90/kg (desc. 2+ un.)",
                            "basePrice": 57.8,
                            "group": "Açougue Swift — Suínos"
                      },
                      {
                            "id": "cc_s5",
                            "name": "Panceta Suína Temperada Swift",
                            "qtyLabel": "~1,5 kg",
                            "note": "R$ 31,90/kg",
                            "basePrice": 47.85,
                            "group": "Açougue Swift — Suínos"
                      },
                      {
                            "id": "cc_s6",
                            "name": "Meio da Asa (Tulipa) Temperada Swift",
                            "qtyLabel": "2 pcts (1 kg cada)",
                            "note": "R$ 31,90/un (desc. 2+ un.)",
                            "basePrice": 63.8,
                            "group": "Açougue Swift — Aves"
                      },
                      {
                            "id": "cc_s7",
                            "name": "Filé de Coxa e Sobrecoxa s/ Pele Swift",
                            "qtyLabel": "2 pcts (1 kg cada)",
                            "note": "R$ 21,90/kg",
                            "basePrice": 43.8,
                            "group": "Açougue Swift — Aves"
                      },
                      {
                            "id": "cc_s8",
                            "name": "Linguiça Toscana Swift",
                            "qtyLabel": "2 pcts (700 g cada)",
                            "note": "R$ 16,90/un (desc. 2+ un.)",
                            "basePrice": 33.8,
                            "group": "Açougue Swift — Linguiças"
                      },
                      {
                            "id": "cc_s9",
                            "name": "Linguiça Suína tipo Cuiabana Swift",
                            "qtyLabel": "2 pcts (900 g cada)",
                            "note": "R$ 32,90/un",
                            "basePrice": 65.8,
                            "group": "Açougue Swift — Linguiças"
                      },
                      {
                            "id": "cc_s10",
                            "name": "Linguiça Fina de Pernil Apimentada Swift",
                            "qtyLabel": "2 pcts (500 g cada)",
                            "note": "R$ 19,90/un",
                            "basePrice": 39.8,
                            "group": "Açougue Swift — Linguiças"
                      },
                      {
                            "id": "cc_s11",
                            "name": "Pão de Alho Baguete Tradicional Swift",
                            "qtyLabel": "3 pcts (400 g / 15 un.)",
                            "note": "R$ 13,90/un (desc. 2+ un.)",
                            "basePrice": 41.7,
                            "group": "Açougue Swift — Na Brasa"
                      },
                      {
                            "id": "cc_s12",
                            "name": "Espetinho de Queijo Coalho Swift",
                            "qtyLabel": "3 pcts (385 g)",
                            "note": "R$ 29,90/un",
                            "basePrice": 89.7,
                            "group": "Açougue Swift — Na Brasa"
                      }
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
const eventParticipantFilters = {
  churras_pais: { search: "", status: "all", tierId: "all" },
  ceia_castelo: { search: "", status: "all", tierId: "all" }
};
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
      let qtyText = "";
      let defaultEstCost = 0;

      if (it.qtyLabel !== undefined && it.basePrice !== undefined) {
        const isBase = Math.abs(factor - 1) < 0.001;
        qtyText = isBase ? it.qtyLabel : `${it.qtyLabel} (×${factor.toFixed(2)})`;
        defaultEstCost = Math.round(Number(it.basePrice || 0) * factor * 100) / 100;
      } else {
        const scaledQty =
          it.unit === "kg" || it.unit === "L"
            ? Math.round(it.baseQty * factor * 10) / 10
            : Math.max(1, Math.ceil(it.baseQty * factor));
        qtyText = formatQty(scaledQty, it.unit);
        defaultEstCost = Math.round(scaledQty * it.unitCost * 100) / 100;
      }

      const override = state.shopping.priceOverrides?.[it.id];
      const finalCost = override !== undefined && override !== "" ? Number(override) : defaultEstCost;

      items.push({
        id: it.id,
        name: it.name,
        note: it.note || "",
        group: it.group,
        qtyText,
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
function filterParticipantsList(participants, filterObj) {
  const f = filterObj || { search: "", status: "all", tierId: "all" };
  const q = String(f.search || "").trim().toLowerCase();
  return participants.filter((p) => {
    if (q && !String(p.name || "").toLowerCase().includes(q)) return false;
    if (f.tierId && f.tierId !== "all" && p.tierId !== f.tierId) return false;
    if (f.status === "paid" && !p.isPaid) return false;
    if (f.status === "pending" && p.isPaid) return false;
    return true;
  });
}

function renderParticipantsRowsHTML(state, filteredParticipants, totalCount) {
  if (totalCount === 0) {
    return `<tr><td colspan="6" class="empty-msg">Nenhum participante cadastrado ainda.</td></tr>`;
  }
  if (filteredParticipants.length === 0) {
    return `<tr><td colspan="6" class="empty-msg">Nenhum participante encontrado com os filtros aplicados.</td></tr>`;
  }
  return filteredParticipants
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
    .join("");
}

function bindParticipantRowHandlers(root, state, basePath) {
  bindParticipantRowHandlers(root, state, basePath);
}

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
  const pFilter = eventParticipantFilters[eventKey] || { search: "", status: "all", tierId: "all" };
  const filteredParticipants = filterParticipantsList(fin.participants, pFilter);
  const hasActivePFilter = Boolean(pFilter.search.trim() || pFilter.status !== "all" || pFilter.tierId !== "all");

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
          <span class="badge-cat js-p-count-badge">
            ${hasActivePFilter ? `Exibindo ${filteredParticipants.length} de ${fin.participants.length}` : `Confirmados: ${fin.participants.length}`} | Pagos: ${fin.participants.filter((p) => p.isPaid).length}
          </span>
        </div>

        <div class="participants-filter-bar">
          <input
            type="search"
            class="input-field input-sm js-p-filter-search"
            placeholder="🔍 Buscar participante por nome..."
            value="${escapeHtml(pFilter.search)}"
          />
          <select class="input-field input-sm js-p-filter-status" aria-label="Filtrar por status de pagamento">
            <option value="all" ${pFilter.status === "all" ? "selected" : ""}>Todos os status</option>
            <option value="paid" ${pFilter.status === "paid" ? "selected" : ""}>✅ Pagos / Quitados</option>
            <option value="pending" ${pFilter.status === "pending" ? "selected" : ""}>⏳ Pendentes</option>
          </select>
          <select class="input-field input-sm js-p-filter-tier" aria-label="Filtrar por categoria">
            <option value="all" ${pFilter.tierId === "all" ? "selected" : ""}>Todas as categorias</option>
            ${state.tiers
              .map(
                (t) =>
                  `<option value="${escapeHtml(t.id)}" ${pFilter.tierId === t.id ? "selected" : ""}>${escapeHtml(t.name)}</option>`
              )
              .join("")}
          </select>
          ${
            hasActivePFilter
              ? `<button type="button" class="btn btn-secondary btn-sm js-p-filter-clear">✕ Limpar</button>`
              : ""
          }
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
            <tbody class="js-participants-tbody">
              ${renderParticipantsRowsHTML(state, filteredParticipants, fin.participants.length)}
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

  const applyParticipantsFilterInPlace = () => {
    const finNow = computeFinancials(state);
    const f = eventParticipantFilters[eventKey];
    const filtered = filterParticipantsList(finNow.participants, f);
    const hasFilter = Boolean(f.search.trim() || f.status !== "all" || f.tierId !== "all");
    const tbody = root.querySelector(".js-participants-tbody");
    if (tbody) {
      tbody.innerHTML = renderParticipantsRowsHTML(state, filtered, finNow.participants.length);
      bindParticipantRowHandlers(root, state, basePath);
    }
    const badge = root.querySelector(".js-p-count-badge");
    if (badge) {
      badge.textContent = `${hasFilter ? `Exibindo ${filtered.length} de ${finNow.participants.length}` : `Confirmados: ${finNow.participants.length}`} | Pagos: ${finNow.participants.filter((p) => p.isPaid).length}`;
    }
  };

  root.querySelector(".js-p-filter-search")?.addEventListener("input", (e) => {
    eventParticipantFilters[eventKey].search = e.target.value;
    applyParticipantsFilterInPlace();
  });

  root.querySelector(".js-p-filter-status")?.addEventListener("change", (e) => {
    eventParticipantFilters[eventKey].status = e.target.value;
    renderEvent(eventKey);
  });

  root.querySelector(".js-p-filter-tier")?.addEventListener("change", (e) => {
    eventParticipantFilters[eventKey].tierId = e.target.value;
    renderEvent(eventKey);
  });

  root.querySelector(".js-p-filter-clear")?.addEventListener("click", () => {
    eventParticipantFilters[eventKey] = { search: "", status: "all", tierId: "all" };
    renderEvent(eventKey);
  });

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
