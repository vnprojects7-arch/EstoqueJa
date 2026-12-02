/* =========================
   CADASTRO - ESTOQUEJÁ
   ViaCEP + Supabase REST
========================= */

const registerForm = document.getElementById("register-form");
const registerError = document.getElementById("register-error");
const cepMessage = document.getElementById("cep-message");

// Campos
const nameInput = document.getElementById("register-name");
const cpfInput = document.getElementById("register-cpf");
const phoneInput = document.getElementById("register-phone");
const cepInput = document.getElementById("register-cep");
const addressInput = document.getElementById("register-address");
const neighborhoodInput = document.getElementById("register-neighborhood");
const numberInput = document.getElementById("register-number");
const cityInput = document.getElementById("register-city");
const emailInput = document.getElementById("register-email");
const passwordInput = document.getElementById("register-password");

/* =========================
   CONSULTA CEP - VIACEP
========================= */

async function consultarCEP(cep) {
  cepMessage.textContent = "";
  registerError.textContent = "";

  // Remove caracteres que não são números
  cep = cep.replace(/\D/g, "");

  // Verifica se possui 8 números
  if (cep.length !== 8) {
    cepMessage.textContent = "Digite um CEP com 8 números.";
    return;
  }

  cepMessage.textContent = "Consultando CEP...";

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);

    if (!response.ok) {
      throw new Error("Erro ao consultar o CEP.");
    }

    const dados = await response.json();

    // CEP não encontrado
    if (dados.erro) {
      cepMessage.textContent = "CEP não encontrado.";
      limparEndereco();
      return;
    }

    // Preenche os campos automaticamente
    addressInput.value = dados.logradouro || "";
    neighborhoodInput.value = dados.bairro || "";
    cityInput.value = dados.localidade || "";

    cepMessage.textContent = "Endereço encontrado!";
  } catch (error) {
    console.error("Erro na consulta do CEP:", error);

    cepMessage.textContent =
      "Não foi possível consultar o CEP. Verifique sua conexão.";
  }
}

// Consulta quando o usuário termina de digitar o CEP
cepInput.addEventListener("blur", () => {
  consultarCEP(cepInput.value);
});

// Também consulta automaticamente ao completar os 8 números
cepInput.addEventListener("input", () => {
  const cep = cepInput.value.replace(/\D/g, "");

  if (cep.length === 8) {
    consultarCEP(cep);
  }
});

// Limpa endereço quando o CEP é apagado ou alterado
function limparEndereco() {
  addressInput.value = "";
  neighborhoodInput.value = "";
  cityInput.value = "";
}

/* =========================
   CADASTRAR USUÁRIO
   Supabase REST
========================= */

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  registerError.textContent = "";
  cepMessage.textContent = "";

  const nome = nameInput.value.trim();
  const cpf = cpfInput.value.replace(/\D/g, "");
  const telefone = phoneInput.value.replace(/\D/g, "");
  const cep = cepInput.value.replace(/\D/g, "");
  const endereco = addressInput.value.trim();
  const bairro = neighborhoodInput.value.trim();
  const numero = numberInput.value.trim();
  const cidade = cityInput.value.trim();
  const email = emailInput.value.trim().toLowerCase();
  const senha = passwordInput.value;

  // Valida CPF pelo número de dígitos
  if (cpf.length !== 11) {
    registerError.textContent = "Digite um CPF com 11 números.";
    return;
  }

  // Valida telefone
  if (telefone.length < 10 || telefone.length > 11) {
    registerError.textContent = "Digite um telefone válido.";
    return;
  }

  // Valida CEP
  if (cep.length !== 8) {
    registerError.textContent = "Digite um CEP válido.";
    return;
  }

  // Verifica se o endereço foi consultado
  if (!cidade) {
    registerError.textContent = "Consulte o CEP antes de realizar o cadastro.";
    return;
  }

  // Valida senha
  if (senha.length < 6) {
    registerError.textContent = "A senha deve ter pelo menos 6 caracteres.";
    return;
  }

  // Desabilita o botão durante o cadastro
  const botao = registerForm.querySelector("button[type='submit']");
  botao.disabled = true;
  botao.textContent = "Cadastrando...";

  try {
    // Insere usuário no Supabase
    const { data, error } = await _supabase
      .from(TABELA_USUARIOS)
      .insert([
        {
          nome: nome,
          cpf: cpf,
          fone: telefone,
          cep: cep,
          endereco: endereco,
          bairro: bairro,
          numero: numero,
          cidade: cidade,
          email: email,
          login: email,
          senha: senha,
          perfil: "user",
        },
      ])
      .select();

    if (error) {
      console.error("Erro ao cadastrar:", error);

      registerError.textContent =
        error.message || "Não foi possível realizar o cadastro.";

      return;
    }

    alert("Cadastro realizado com sucesso!");

    registerForm.reset();
    limparEndereco();

    // Direciona para o login com e-mail preenchido
    window.location.href = "login.html?email=" + encodeURIComponent(email);
  } catch (error) {
    console.error("Erro inesperado:", error);

    registerError.textContent = "Não foi possível conectar ao banco de dados.";
  } finally {
    botao.disabled = false;
    botao.textContent = "Criar conta";
  }
});

/* =========================
   MÁSCARA CPF
========================= */

cpfInput.addEventListener("input", () => {
  let valor = cpfInput.value.replace(/\D/g, "").substring(0, 11);

  valor = valor.replace(/^(\d{3})(\d)/, "$1.$2");
  valor = valor.replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3");
  valor = valor.replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");

  cpfInput.value = valor;
});

/* =========================
   MÁSCARA TELEFONE
========================= */

phoneInput.addEventListener("input", () => {
  let valor = phoneInput.value.replace(/\D/g, "").substring(0, 11);

  if (valor.length <= 10) {
    valor = valor.replace(/^(\d{2})(\d)/, "($1) $2");
    valor = valor.replace(/(\d{4})(\d)/, "$1-$2");
  } else {
    valor = valor.replace(/^(\d{2})(\d)/, "($1) $2");
    valor = valor.replace(/(\d{5})(\d)/, "$1-$2");
  }

  phoneInput.value = valor;
});

/* =========================
   MÁSCARA CEP
========================= */

cepInput.addEventListener("input", () => {
  let valor = cepInput.value.replace(/\D/g, "").substring(0, 8);

  if (valor.length > 5) {
    valor = valor.replace(/^(\d{5})(\d)/, "$1-$2");
  }

  cepInput.value = valor;
});
