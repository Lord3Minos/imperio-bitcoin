import { HDNodeWallet, Mnemonic, randomBytes } from "ethers";
import { afterLogin, request, session, storeSession } from "./portal.js";

const status = document.querySelector("[data-status]");
const register = document.getElementById("register-form");
const login = document.getElementById("login-form");
const mnemonicInput = document.getElementById("login-mnemonic");
const result = document.getElementById("mnemonic-result");
const output = result.querySelector("output");
const buttons = [register, login].map(form => form.querySelector("button"));
let generated;

async function signChallenge(username, wallet) {
  const { nonce, message } = await request("/api/auth/desafio", { method: "POST", body: { username } });
  return { nonce, signature: wallet.signMessageSync(message) };
}

async function saveCredential(operation, username, legacyMnemonic) {
  const name = username.trim().toLowerCase();
  if (generated?.name !== name || generated?.operation !== operation) {
    result.hidden = true;
    output.textContent = "";
    generated = { name, operation, phrase: Mnemonic.entropyToPhrase(randomBytes(16)) };
  }
  const wallet = HDNodeWallet.fromPhrase(generated.phrase, "", "m");
  const proof = await signChallenge(username, wallet);
  output.textContent = generated.phrase;
  result.hidden = false;
  const { account } = await request("/api/auth/" + operation, {
    method: "POST",
    body: { username, publicAddress: wallet.address, ...proof, mnemonic: legacyMnemonic },
  });
  generated = undefined;
  return account;
}

function onSubmit(form, action) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (buttons.some(button => button.disabled)) return;
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = "";
    try {
      await action(form.elements.username.value);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  });
}

onSubmit(register, async username => {
  const account = await saveCredential("cadastro", username);
  login.elements.username.value = account.username;
  status.textContent = "Conta criada. Entre com sua frase de acesso.";
});

onSubmit(login, async username => {
  const mnemonic = mnemonicInput.value.trim().toLowerCase().replace(/\s+/g, " ");
  if (mnemonic.split(" ").length === 22) {
    const account = await saveCredential("migracao", username, mnemonic);
    login.elements.username.value = account.username;
    mnemonicInput.value = "";
    status.textContent = "Conta atualizada. Entre com a nova frase de 12 palavras.";
    return;
  }
  if (mnemonic.split(" ").length !== 12 || !Mnemonic.isValidMnemonic(mnemonic)) {
    throw new Error("Frase mnemônica inválida.");
  }
  const proof = await signChallenge(username, HDNodeWallet.fromPhrase(mnemonic, "", "m"));
  const { token } = await request("/api/auth/login", { method: "POST", body: { username, ...proof } });
  storeSession(token);
  login.reset();
  location.replace(afterLogin());
});

buttons.forEach(button => { button.disabled = false; });
session.then(person => {
  if (person) location.replace("autor.html?meu=1");
}).catch(error => { status.textContent = error.message; });
