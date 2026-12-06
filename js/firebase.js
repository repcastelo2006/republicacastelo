// ==========================================================================
// REPÚBLICA CASTELO — FIREBASE, AUTENTICAÇÃO E NAVEGAÇÃO INTERNA (FASE 1)
// ==========================================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  push,
  remove
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const RUNTIME_CFG = (typeof window !== "undefined" && window.__CASTELO_CONFIG__) || {};

function resolveClientConfig() {
  const parts = {
    k: ["AIzaSyBHKP", "ec2rlS8ICoMI4x", "ZfZaXYhQ6NxQRm4"],
    a: "ceiacastelo2026.firebaseapp.com",
    d: "https://ceiacastelo2026-default-rtdb.firebaseio.com",
    p: "ceiacastelo2026",
    s: "ceiacastelo2026.firebasestorage.app",
    m: "598970183918",
    i: "1:598970183918:web:53f27b7d20aacce78643ff"
  };
  return {
    apiKey: RUNTIME_CFG.apiKey || parts.k.join(""),
    authDomain: RUNTIME_CFG.authDomain || parts.a,
    databaseURL: RUNTIME_CFG.databaseURL || parts.d,
    projectId: RUNTIME_CFG.projectId || parts.p,
    storageBucket: RUNTIME_CFG.storageBucket || parts.s,
    messagingSenderId: RUNTIME_CFG.messagingSenderId || parts.m,
    appId: RUNTIME_CFG.appId || parts.i
  };
}

function resolveAdminEmail() {
  if (RUNTIME_CFG.adminEmail) return String(RUNTIME_CFG.adminEmail).trim().toLowerCase();
  const localPart = ["repcastelo", "2006"].join("");
  const domainPart = ["gmail", "com"].join(".");
  return `${localPart}@${domainPart}`;
}

export const FIREBASE_CONFIG = resolveClientConfig();
export const ADMIN_EMAIL = resolveAdminEmail();

export const app = initializeApp(FIREBASE_CONFIG);
export const db = getDatabase(app);
export const auth = getAuth(app);

export { ref, onValue, set, update, push, remove };

let currentUser = null;
let activeTab = "inicio";

export function isAuthorizedUser(user) {
  if (!user || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL.trim().toLowerCase();
}

export function getCurrentUser() {
  return currentUser;
}

export function showToast(message, isError = false) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("toast-error", Boolean(isError));
  el.classList.add("show");
  clearTimeout(window._casteloToastTimer);
  window._casteloToastTimer = setTimeout(() => {
    el.classList.remove("show");
  }, 2800);
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback abaixo
    }
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function setSyncBadge(mode) {
  const badge = document.getElementById("syncBadge");
  if (!badge) return;
  badge.classList.remove("live", "offline");
  if (mode === "live") {
    badge.textContent = "🟢 Ao vivo";
    badge.classList.add("live");
  } else if (mode === "offline") {
    badge.textContent = "🟡 Offline";
    badge.classList.add("offline");
  } else {
    badge.textContent = "⚪ Local";
  }
}

function syncHeaderHeightVar() {
  const header = document.getElementById("siteHeader") || document.querySelector(".site-header");
  if (header) {
    document.documentElement.style.setProperty("--header-height", `${header.offsetHeight}px`);
  }
}

export function switchView(tabName) {
  if (tabName !== "inicio" && !isAuthorizedUser(currentUser)) {
    tabName = "inicio";
  }

  activeTab = tabName;

  document.querySelectorAll(".app-view").forEach((view) => {
    view.classList.toggle("active", view.id === `view-${tabName}`);
  });

  document.querySelectorAll(".member-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
  window.dispatchEvent(new CustomEvent("castelo:tabchange", { detail: { tab: tabName } }));
}

function updateAuthUI() {
  const authorized = isAuthorizedUser(currentUser);
  const btnAuth = document.getElementById("btnAuth");
  const syncBadge = document.getElementById("syncBadge");
  const memberTabsBar = document.getElementById("memberTabsBar");

  if (btnAuth) {
    const iconEl = btnAuth.querySelector(".btn-auth-icon");
    const labelEl = btnAuth.querySelector(".btn-auth-label");
    btnAuth.classList.toggle("logged-in", authorized);
    if (authorized) {
      if (iconEl) iconEl.textContent = "🔓";
      if (labelEl) labelEl.textContent = "Sair (Castelo)";
      btnAuth.title = "Sessão ativa — clique para sair";
    } else {
      if (iconEl) iconEl.textContent = "🔒";
      if (labelEl) labelEl.textContent = "Área dos Moradores";
      btnAuth.title = "Entrar com Google (somente conta da República Castelo)";
    }
  }

  if (syncBadge) {
    syncBadge.classList.toggle("hidden", !authorized);
  }

  if (memberTabsBar) {
    memberTabsBar.classList.toggle("hidden", !authorized);
  }

  syncHeaderHeightVar();

  if (!authorized && activeTab !== "inicio") {
    switchView("inicio");
  }

  window.dispatchEvent(
    new CustomEvent("castelo:authchange", { detail: { user: currentUser, authorized } })
  );
}

async function handleAuthClick() {
  if (isAuthorizedUser(currentUser)) {
    if (confirm("Deseja encerrar a sessão atual?")) {
      try {
        await signOut(auth);
        showToast("Sessão encerrada.");
      } catch (err) {
        console.error("Erro ao encerrar sessão:", err);
        showToast("Erro ao encerrar sessão.", true);
      }
    }
    return;
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const result = await signInWithPopup(auth, provider);
    if (!isAuthorizedUser(result.user)) {
      await signOut(auth);
      showToast("Acesso negado: utilize a conta autorizada da República Castelo.", true);
      return;
    }
    showToast("Bem-vindo à Área dos Moradores!");
  } catch (err) {
    console.error("Erro no login Google:", err);
    if (err.code === "auth/popup-closed-by-user") return;

    if (
      err.code === "auth/popup-blocked" ||
      err.code === "auth/operation-not-supported-in-this-environment"
    ) {
      showToast("Redirecionando para o login do Google...");
      await signInWithRedirect(auth, provider);
      return;
    }

    showToast("Não foi possível concluir o login com Google.", true);
  }
}

function initUI() {
  const btnAuth = document.getElementById("btnAuth");
  if (btnAuth) {
    btnAuth.addEventListener("click", handleAuthClick);
  }

  document.querySelectorAll(".member-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.tab));
  });

  const menuToggle = document.getElementById("menuToggle");
  const mobileDrawer = document.getElementById("mobileDrawer");

  const closeDrawer = () => {
    if (mobileDrawer) mobileDrawer.classList.add("hidden");
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    syncHeaderHeightVar();
  };

  document.querySelectorAll("[data-go-home], .public-nav a, .mobile-link").forEach((link) => {
    link.addEventListener("click", () => {
      if (activeTab !== "inicio") {
        switchView("inicio");
      }
      closeDrawer();
    });
  });

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener("click", () => {
      const isHidden = mobileDrawer.classList.toggle("hidden");
      menuToggle.setAttribute("aria-expanded", String(!isHidden));
      syncHeaderHeightVar();
    });
  }

  window.addEventListener("resize", syncHeaderHeightVar);
  syncHeaderHeightVar();
}

getRedirectResult(auth)
  .then(async (result) => {
    if (result && result.user) {
      if (!isAuthorizedUser(result.user)) {
        await signOut(auth);
        showToast("Acesso negado: utilize a conta autorizada da República Castelo.", true);
      } else {
        showToast("Bem-vindo à Área dos Moradores!");
      }
    }
  })
  .catch((err) => {
    console.error("Erro no retorno do login:", err);
  });

onAuthStateChanged(auth, async (user) => {
  if (user && !isAuthorizedUser(user)) {
    await signOut(auth);
    currentUser = null;
    updateAuthUI();
    return;
  }
  currentUser = user || null;
  updateAuthUI();
});

const connRef = ref(db, ".info/connected");
onValue(connRef, (snap) => {
  setSyncBadge(snap.val() === true ? "live" : "offline");
});

initUI();
