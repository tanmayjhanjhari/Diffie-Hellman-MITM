# 🔐 Diffie-Hellman Secure Chat & MITM Attack Simulation

![Status](https://img.shields.io/badge/status-active-brightgreen)
![Security](https://img.shields.io/badge/focus-cryptography-blue)
![Attack](https://img.shields.io/badge/simulation-MITM-red)
![License](https://img.shields.io/badge/license-MIT-yellow)

---

## 📌 Overview

This project demonstrates the working of the Diffie-Hellman Key Exchange in a secure chat environment, along with a real-time simulation of a Man-in-the-Middle (MITM) attack.

It shows how two users can securely establish a shared secret over an insecure channel, and how an attacker can exploit the lack of authentication to intercept and manipulate communication.

Additionally, a Digital Signature mechanism is implemented to detect tampering and demonstrate a practical mitigation against MITM attacks.

---

## 🚀 Features

### 🔑 Secure Key Exchange

* Implements Diffie-Hellman key exchange between two users
* Generates shared secret keys without directly transmitting them
* Visual representation of public and private key generation

### 💬 Secure Chat Simulation

* Users can send messages using the generated shared secret
* Demonstrates encrypted communication flow

### ⚠️ MITM Attack Mode

* Attacker intercepts communication between both users
* Generates separate secret keys with each user
* Modifies messages before forwarding
* Fully simulates real-world vulnerability of unauthenticated Diffie-Hellman

### 🛡️ Digital Signature Protection

* Adds signature verification to messages
* Detects if a message has been tampered with
* Alerts users when integrity is compromised
* Demonstrates authentication as a key defense mechanism

---

## 🧠 How It Works

### 1. Normal Mode (Secure Communication)

* Both users agree on public parameters
* Each generates private keys
* Exchange public values
* Compute shared secret independently
* Messages are securely exchanged

### 2. Attack Mode (MITM Simulation)

* Attacker intercepts public key exchange
* Establishes two separate shared secrets:

  * User A ↔ Attacker
  * Attacker ↔ User B
* Messages are decrypted, modified, and re-encrypted
* Users remain unaware of interception

### 3. With Digital Signature Enabled

* Each message is signed by sender
* Receiver verifies signature before accepting message
* If signature mismatch occurs:

  * Message is flagged as tampered
  * MITM attack becomes detectable

---

## 🔐 Security Insights

### ❌ Vulnerability

* Diffie-Hellman alone does NOT provide authentication
* Susceptible to Man-in-the-Middle attacks

### ✅ Mitigation Techniques

* Digital Signatures (implemented in this project)
* Authenticated Diffie-Hellman (e.g., using certificates)
* Public Key Infrastructure (PKI)
* TLS/SSL protocols

---

## 📚 Learning Outcomes

* Understanding of Diffie-Hellman Key Exchange
* Real-world implementation of MITM attack
* Importance of authentication in cryptography
* Practical use of digital signatures

---

## 🛠️ Tech Stack

* HTML
* CSS
* JavaScript

---

## 📦 Setup

```bash
git clone https://github.com/tanmayjhanjhari/Diffie-Hellman-MITM.git
cd Diffie-Hellman-MITM
open index.html
```

---

## ⚡ Final Note

This project is built for educational purposes to demonstrate both secure communication and its vulnerabilities. It highlights why encryption alone is not enough and how authentication mechanisms are essential in real-world systems.

---

## 👨‍💻 Author

Tanmay Jhanjhari
