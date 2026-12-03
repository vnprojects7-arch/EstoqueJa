/* =========================
   COMUM
   Funções usadas por várias páginas
========================= */

const TABELA_USUARIOS = "usuario";
const SESSION_KEY = "estoqueja_current_user";

function formatMoney(value) {
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/* =========================
   SESSÃO
========================= */

function getCurrentUser() {
  return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
}

function setCurrentUser(userData) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(userData));
}

function clearCurrentUser() {
  localStorage.removeItem(SESSION_KEY);
}

// Verifica se o usuário é administrador
const ADMIN_EMAILS = ["admin@habib.com"];

function isAdmin(user = getCurrentUser()) {
  if (!user) return false;

  const email = String(user.email || "")
    .trim()
    .toLowerCase();
  const perfil = String(user.perfil || user.role || user.cargo || "")
    .trim()
    .toLowerCase();

  return (
    ADMIN_EMAILS.includes(email) ||
    perfil === "admin" ||
    perfil === "administrador"
  );
}

// Exibe o nome e o perfil no topo (ou botão de login para visitante)
function applyLoggedUserHeader(user) {
  const nameEl = document.querySelector(".user-pill span");
  const avatarEl = document.querySelector(".user-avatar");
  const loginLink = document.getElementById("topbar-login-button");
  const userPill = document.querySelector(".user-pill");

  if (!user) {
    if (userPill) {
      userPill.classList.add("hidden");
      userPill.hidden = true;
    }
    if (loginLink) {
      loginLink.classList.remove("hidden");
      loginLink.hidden = false;
    }
    return;
  }

  if (userPill) {
    userPill.classList.remove("hidden");
    userPill.hidden = false;
  }
  if (loginLink) {
    loginLink.classList.add("hidden");
    loginLink.hidden = true;
  }

  if (!nameEl || !avatarEl) return;

  const name = user.name || user.email || "Usuário";
  const role = isAdmin(user) ? "Administrador" : "Cliente";

  nameEl.textContent = `${name} (${role})`;
  avatarEl.textContent = name.charAt(0).toUpperCase();
}

/* =========================
   PERFIS (visitante x cliente x admin)
========================= */

function applyRoleUI(user = getCurrentUser()) {
  const admin = isAdmin(user);
  const loggedIn = Boolean(user);

  document.querySelectorAll("[data-admin-only]").forEach((el) => {
    el.classList.toggle("hidden", !admin);
    el.hidden = !admin;
  });

  document.querySelectorAll("[data-client-only]").forEach((el) => {
    el.classList.toggle("hidden", admin);
    el.hidden = admin;
  });

  document.querySelectorAll("[data-logged-client-only]").forEach((el) => {
    const show = loggedIn && !admin;
    el.classList.toggle("hidden", !show);
    el.hidden = !show;
  });

  document.querySelectorAll("[data-logged-only]").forEach((el) => {
    el.classList.toggle("hidden", !loggedIn);
    el.hidden = !loggedIn;
  });

  if (!admin) {
    document.querySelectorAll("[data-client-text]").forEach((el) => {
      el.textContent = el.dataset.clientText;
    });

    document.querySelectorAll("[data-client-placeholder]").forEach((el) => {
      el.placeholder = el.dataset.clientPlaceholder;
    });
  }
}

// Páginas exclusivas do administrador (fornecedores, vendas).
function requireAdmin() {
  const user = getCurrentUser();

  if (!user) {
    window.location.replace("login.html");
    return false;
  }

  if (!isAdmin(user)) {
    document.documentElement.style.display = "none";
    window.location.replace("produtos.html");
    return false;
  }

  return true;
}

/* =========================
   PROTEÇÃO HTML
========================= */

function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

/* =========================
   SAIR DO SISTEMA E INICIALIZAÇÃO
========================= */

function initCommon() {
  const user = getCurrentUser();
  applyLoggedUserHeader(user);
  applyRoleUI(user);

  const logoutButton = document.getElementById("logout-button");
  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      clearCurrentUser();
      localStorage.removeItem("estoqueja_cart");
      window.location.href = "produtos.html";
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCommon);
} else {
  initCommon();
}