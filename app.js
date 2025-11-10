"use strict";

import { Keychain } from "./password-manager.js";

let activeKeychain = null;
const VAULT_KEY = "myEncryptedVault";
const HASH_KEY = "myEncryptedVaultHash";

// Elements
const setupView = document.getElementById("setup-view");
const unlockView = document.getElementById("unlock-view");
const vaultView = document.getElementById("vault-view");

const setupPasswordInput = document.getElementById("setup-password");
const createBtn = document.getElementById("create-vault-btn");
const toggleSetup = document.getElementById("toggle-setup");

const unlockPasswordInput = document.getElementById("unlock-password");
const unlockBtn = document.getElementById("unlock-vault-btn");
const unlockError = document.getElementById("unlock-error");
const toggleUnlock = document.getElementById("toggle-unlock");

const addSiteInput = document.getElementById("add-site");
const addUsernameInput = document.getElementById("add-username");
const addPasswordInput = document.getElementById("add-password");
const addBtn = document.getElementById("add-password-btn");
const addSuccess = document.getElementById("add-success");
const toggleAdd = document.getElementById("toggle-add");

const getSiteInput = document.getElementById("get-site");
const getBtn = document.getElementById("get-password-btn");
const getResult = document.getElementById("get-result");
const lockBtn = document.getElementById("lock-vault-btn");

// Helper: show one view and hide others
function showView(view) {
  setupView.style.display = view === "setup" ? "block" : "none";
  unlockView.style.display = view === "unlock" ? "block" : "none";
  vaultView.style.display = view === "vault" ? "block" : "none";

  unlockError.textContent = "";
  addSuccess.textContent = "";
  getResult.textContent = "...";
}

// Save vault to localStorage
async function saveVault() {
  if (!activeKeychain) return;
  const [json, hash] = await activeKeychain.dump();
  localStorage.setItem(VAULT_KEY, json);
  localStorage.setItem(HASH_KEY, hash);
}

// Toggle password visibility
function toggleVisibility(input) {
  input.type = input.type === "password" ? "text" : "password";
}

// Event listeners for toggle visibility
toggleSetup.addEventListener("click", () => toggleVisibility(setupPasswordInput));
toggleUnlock.addEventListener("click", () => toggleVisibility(unlockPasswordInput));
toggleAdd.addEventListener("click", () => toggleVisibility(addPasswordInput));

// Create Vault
createBtn.addEventListener("click", async () => {
  const password = setupPasswordInput.value.trim();
  if (password.length < 8) {
    alert("Password must be at least 8 characters long.");
    return;
  }

  activeKeychain = await Keychain.init(password);
  await saveVault();

  setupPasswordInput.value = "";

  // Immediately show unlocked vault after creation
  showView("vault");
});

// Unlock Vault
unlockBtn.addEventListener("click", async () => {
  const password = unlockPasswordInput.value.trim();
  const encrypted = localStorage.getItem(VAULT_KEY);
  const hash = localStorage.getItem(HASH_KEY);

  if (!encrypted) {
    unlockError.textContent = "❌ No vault found! Create one first.";
    return;
  }

  try {
    activeKeychain = await Keychain.load(password, encrypted, hash);
    unlockError.textContent = "";
    unlockPasswordInput.value = "";
    showView("vault");
  } catch (err) {
    unlockError.textContent = `❌ ${err.message}`;
  }
});

// Add Password
addBtn.addEventListener("click", async () => {
  if (!activeKeychain) {
    alert("Vault locked. Unlock first.");
    return;
  }

  const site = addSiteInput.value.trim();
  const username = addUsernameInput.value.trim();
  const password = addPasswordInput.value.trim();

  if (!site || !password) {
    alert("Please enter both a site and password.");
    return;
  }

  await activeKeychain.set(site, JSON.stringify({ username, password }));
  await saveVault();

  addSuccess.textContent = `✅ Saved "${site}" successfully!`;
  addSiteInput.value = "";
  addUsernameInput.value = "";
  addPasswordInput.value = "";
  setTimeout(() => (addSuccess.textContent = ""), 3000);
});

// Get Password
getBtn.addEventListener("click", async () => {
  if (!activeKeychain) {
    getResult.textContent = "Vault locked. Unlock first.";
    return;
  }

  const site = getSiteInput.value.trim();
  try {
    const entry = await activeKeychain.get(site);
    if (!entry) {
      getResult.textContent = "Not Found";
      return;
    }

    const { username, password } = JSON.parse(entry);
    getResult.innerHTML = `
      <strong>Username:</strong> ${username || "(none)"}<br>
      <strong>Password:</strong> <span id="vault-pass">••••••••</span>
      <span id="view-pass">Show</span>
    `;

    const viewPassBtn = document.getElementById("view-pass");
    const vaultPassElem = document.getElementById("vault-pass");
    viewPassBtn.addEventListener("click", () => {
      vaultPassElem.textContent = vaultPassElem.textContent.includes("•") ? password : "••••••••";
    });
  } catch (err) {
    getResult.textContent = `Error: ${err.message}`;
  }
});

// Lock Vault
lockBtn.addEventListener("click", () => {
  activeKeychain = null;
  getResult.textContent = "...";
  showView("unlock");
});

// Init UI on page load
const vaultExists = localStorage.getItem(VAULT_KEY) && localStorage.getItem(HASH_KEY);

if (vaultExists) {
  showView("unlock");  // Vault exists, ask user to unlock
} else {
  showView("setup");   // No vault yet, show create vault
}

// Init UI on page load
const vaultJson = localStorage.getItem(VAULT_KEY);
const vaultHash = localStorage.getItem(HASH_KEY);

// If either vault data or hash is missing, show setup; otherwise, show unlock
if (vaultJson && vaultHash) {
  showView("unlock");  // Vault exists, ask user to unlock
} else {
  showView("setup");   // No vault yet, show create vault
}

