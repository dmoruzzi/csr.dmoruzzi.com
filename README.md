# CSR Generator — Web Crypto API Frontend

A strictly frontend CSR (Certificate Signing Request) generator that runs entirely in the browser using the built-in Web Crypto API. No server, no npm, no build step, no WASM compilation required.

## Features

- **RSA & ECDSA**: Key generation and CSR signing via the browser's built-in `crypto.subtle` Web Crypto API
- **ASN.1 DER encoding**: Minimal inline encoder builds the CSR structure (TBSCertRequest, AlgorithmIdentifier, signature) with proper PKCS#10 extensionRequest attribute encoding
- **Inlined OpenSSL commands**: Reproduces the CSR with `-subj` and `-addext` — no `openssl.cnf` file needed
- **Self-signed certificate**: Generates an in-browser X.509 self-signed certificate (with SANs) alongside the CSR, useful for workflows that require a certificate rather than a raw public key or CSR
- **Copy & download**: Copy the keys, CSR, certificate, or commands to the clipboard, or download them as files
- **Dark mode**: Light/dark theme toggle, persisted in `localStorage`
- **State persistence**: Subject fields, SANs, and key selection are saved in `localStorage`
- **Locale inference**: City, state, and country are pre-filled from the browser's timezone/locale
- **Client-side validation**: Validates CN length, country code, DNS, IP (v4/v6), email, and URI SANs

## Usage

1. Open `index.html` in a modern browser (Chrome, Firefox, Edge, Safari)
2. Enter the hostname (CN) — it is automatically mirrored as the first DNS SAN
3. Fill in the optional certificate fields (O, OU, L, ST, C)
4. Add Subject Alternative Names as needed (DNS, IP, Email, URI)
5. Pick a key type: RSA-2048 / RSA-3072 / RSA-4096 (default) or ECDSA P-256 / P-384 / P-521
6. Click "Generate CSR"
7. Review the results, then copy or download the public key, private key, CSR, self-signed certificate, or copy the OpenSSL commands

## Key Types

| Algorithm | Curves/Sizes | Signature Hash |
|---|---|---|
| RSA | 2048, 3072, 4096 | SHA-256 |
| ECDSA | P-256, P-384, P-521 | SHA-256, SHA-384, SHA-512 |

## Subject Alternative Names

The Common Name (CN) is always automatically included as a DNS SAN entry
(the first SAN row is locked and synced with the Hostname field), as required
by the CA/Browser Forum (RFC 2818). Modern browsers ignore the CN field and
require the hostname to be present in the SAN extension.

| Type | Description |
|---|---|
| DNS | Domain names (supports wildcards like `*.example.com`) |
| IP | IPv4 addresses (e.g., `192.168.1.1`) and IPv6 addresses (e.g., `2001:db8::1`) |
| Email | Email addresses |
| URI | Any URI scheme (e.g., `https://`, `ldap://`, `spiffe://`, `urn:`) |

## Results

After generating, the results panel shows blocks, each with a copy button:

- **OpenSSL Commands** — key generation, public key derivation, an inlined `openssl req` using `-subj` and `-addext` (OpenSSL 1.1.1+), and a self-signed certificate command
- **Public Key** — SPKI PEM (`-----BEGIN PUBLIC KEY-----`)
- **Private Key** — PKCS#8 PEM
- **CSR** — PKCS#10 PEM (`-----BEGIN CERTIFICATE REQUEST-----`)
- **Self-Signed Certificate** — X.509 PEM (`-----BEGIN CERTIFICATE-----`), generated in-browser from the same key pair and subject/SANs

The toolbar also provides copy and download buttons (Public, Private, CSR, Cert). The generated commands use POSIX-style quoting (Git Bash, macOS, Linux); on PowerShell/cmd, values containing backslashes may need manual adjustment. If a SAN contains a comma, OpenSSL's short-form `-addext` list cannot represent it, so the command automatically switches to an inline config here-doc (still no config file on disk).

## File Structure

```
csr.dmoruzzi.com/
├── index.html      # Frontend UI
├── csr.js          # Web Crypto API logic and ASN.1 DER encoding
├── style.css       # Stylesheet
└── README.md       # This file
```

## Browser Compatibility

The Web Crypto API is supported in all modern browsers:
- Chrome 37+
- Firefox 34+
- Edge 12+
- Safari 11+ (P-521 requires Safari 16+)

## Security

- Private keys never leave the browser
- Strict CSP header (`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src https://dmoruzzi.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`)
- External JavaScript file (no inline scripts)
- No third-party scripts or analytics — the only external request is an IP lookup against `dmoruzzi.com` used to pre-fill Organization/OU on detected General Motors networks; City/State/Country always come from the browser locale; disabling this call keeps the page fully offline
- All ASN.1 DER encoding follows PKCS#10 RFC 2986 specification
- Security headers: `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`
