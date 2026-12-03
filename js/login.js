/* =========================
   LOGIN
   Depende do comum.js (TABELA_USUARIOS, setCurrentUser)
========================= */

const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");

/* =========================
   LOGIN (tabela usuario)
========================= */

async function login(email, password) {
  const { data, error } = await _supabase
    .from(TABELA_USUARIOS)
    .select("id, nome, email, perfil")
    .eq("email", email)
    .eq("senha", password)
    .maybeSingle();

  if (error) {
    console.error("Erro no login:", error);
    if (loginError) {
      loginError.textContent = "Erro ao acessar o banco: " + error.message;
    }
    return;
  }

  if (!data) {
    if (loginError) loginError.textContent = "E-mail ou senha incorretos.";
    return;
  }

  if (loginError) loginError.textContent = "";

  setCurrentUser({
    id: data.id,
    name: data.nome,
    email: data.email,
    perfil: data.perfil,
  });

  const redirect = new URLSearchParams(window.location.search).get("redirect");
  window.location.href =
    redirect === "checkout" ? "produtos.html?openCart=1" : "produtos.html";
}

if (loginForm) {
  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();

    login(
      document.getElementById("username").value.trim().toLowerCase(),
      document.getElementById("password").value,
    );
  });
}

/* =========================
   E-MAIL VINDO DO CADASTRO
========================= */

const emailDoCadastro = new URLSearchParams(window.location.search).get("email");

if (emailDoCadastro) {
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");

  if (usernameInput) {
    usernameInput.value = emailDoCadastro;
  }
  if (passwordInput) {
    passwordInput.focus();
  }
}