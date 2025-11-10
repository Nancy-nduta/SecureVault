// server.js
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(__dirname)); // serve static files like HTML, CSS, JS

const USERS_FILE = path.join(__dirname, "users.json");

// Helper to read and write users
function readUsers() {
  if (!fs.existsSync(USERS_FILE)) return {};
  return JSON.parse(fs.readFileSync(USERS_FILE));
}

function writeUsers(data) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2));
}

// === Register route ===
app.post("/api/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Missing fields" });

  const users = readUsers();
  if (users[username]) return res.status(400).json({ error: "Username already exists" });

  users[username] = { password, vault: null };
  writeUsers(users);
  res.json({ message: "Registration successful" });
});

// === Login route ===
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const users = readUsers();

  if (!users[username] || users[username].password !== password) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  res.json({ message: "Login successful", user: username });
});

// === Save vault (password manager data) ===
app.post("/api/saveVault", (req, res) => {
  const { username, vaultData } = req.body;
  const users = readUsers();

  if (!users[username]) return res.status(404).json({ error: "User not found" });

  users[username].vault = vaultData;
  writeUsers(users);
  res.json({ message: "Vault saved successfully" });
});

// === Load vault ===
app.post("/api/loadVault", (req, res) => {
  const { username } = req.body;
  const users = readUsers();

  if (!users[username]) return res.status(404).json({ error: "User not found" });

  res.json({ vault: users[username].vault });
});

// === Start server ===
app.listen(3000, () => {
  console.log("✅ Server running on http://localhost:3000");
});
