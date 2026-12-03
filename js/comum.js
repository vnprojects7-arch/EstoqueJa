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
// E-mails que são administradores (não depende de mexer no banco)
const ADMIN_EMAILS = ["admin@habib.com"];

function isAdmin(user = getCurrentUser()) {
  if (!user) return false;

  const email = String(user.email || "")
    .trim()
    .toLowerCase();
  const perfil = String(user.perfil || "")
    .trim()
    .toLowerCase();

  return ADMIN_EMAILS.includes(email) || perfil === "admin";
}

// Exibe o nome e o perfil do usuário logado no topo do sistema
// Exibe o nome e o perfil no topo (ou botão de login para visitante)
function applyLoggedUserHeader(user) {
  const nameEl = document.querySelector(".user-pill span");
  const avatarEl = document.querySelector(".user-avatar");
  const loginLink = document.getElementById("topbar-login-button");
  const userPill = document.querySelector(".user-pill");

  if (!user) {
    if (userPill) userPill.classList.add("hidden");
    if (loginLink) loginLink.classList.remove("hidden");
    return;
  }

  if (userPill) userPill.classList.remove("hidden");
  if (loginLink) loginLink.classList.add("hidden");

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
  });

  document.querySelectorAll("[data-client-only]").forEach((el) => {
    el.classList.toggle("hidden", admin);
  });

  document.querySelectorAll("[data-logged-client-only]").forEach((el) => {
    el.classList.toggle("hidden", !loggedIn || admin);
  });

  document.querySelectorAll("[data-logged-only]").forEach((el) => {
    el.classList.toggle("hidden", !loggedIn);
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

/* =========================
   PERFIS (admin x cliente)
   - data-admin-only  : aparece só para administrador
   - data-client-only : aparece só para cliente
   - data-client-text : troca o texto do elemento para o cliente
   Obs.: isto controla a TELA. A proteção real dos dados
   precisa ser feita no banco (veja as observações da entrega).
========================= */

function applyRoleUI(user = getCurrentUser()) {
  const admin = isAdmin(user);

  document.querySelectorAll("[data-admin-only]").forEach((el) => {
    el.classList.toggle("hidden", !admin);
  });

  document.querySelectorAll("[data-client-only]").forEach((el) => {
    el.classList.toggle("hidden", admin);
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
// Retorna true se pode continuar; senão redireciona.
function requireAdmin() {
  const user = getCurrentUser();

  if (!user) {
    window.location.replace("login.html");
    return false;
  }

  if (!isAdmin(user)) {
    // esconde a página para não piscar o conteúdo antes de redirecionar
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
   SAIR DO SISTEMA
========================= */

const logoutButton = document.getElementById("logout-button");

if (logoutButton) {
  logoutButton.addEventListener("click", () => {
    clearCurrentUser();
    // o carrinho é do navegador: não deixa para o próximo usuário
    localStorage.removeItem("estoqueja_cart");
    window.location.href = "login.html";
  });
}

// Aplica as regras de perfil assim que a página carrega
applyRoleUI();
