# CSR Generator — Web Crypto API Frontend

A strictly frontend CSR (Certificate Signing Request) generator that runs entirely in the browser using the built-in Web Crypto API. No server, no npm, no build step, no WASM compilation required.

## How It Works

- **Crypto**: RSA and ECDSA key generation and CSR signing use the browser's built-in `crypto.subtle` Web Crypto API
- **ASN.1 DER encoding**: Minimal inline encoder builds the CSR structure (TBSCertRequest, AlgorithmIdentifier, signature) with proper PKCS#10 extensionRequest attribute encoding
- **Frontend**: Vanilla HTML/CSS/JS — no frameworks, no dependencies
- **Downloads**: Generated keys, CSRs, and config files are created as Blob URLs and downloaded directly in the browser

## Usage

1. Open `index.html` in a modern browser (Chrome, Firefox, Edge, Safari)
2. Choose a key type (RSA or ECDSA)
3. Fill in the certificate fields (CN, O, OU, L, ST, C)
4. Optionally add Subject Alternative Names (DNS, IP, Email, URI)
5. Choose a key size (RSA: 2048/3072/4096, ECDSA: P-256/P-384/P-521)
6. Click "Generate CSR"
7. View the results and download the private key, CSR, and OpenSSL config

## Key Types

| Algorithm | Curves/Sizes | Signature Hash |
|---|---|---|
| RSA | 2048, 3072, 4096 | SHA-256 |
| ECDSA | P-256, P-384, P-521 | SHA-256, SHA-384, SHA-512 |

## Subject Alternative Names

The Common Name (CN) is always automatically included as a DNS SAN entry,
as required by the CA/Browser Forum (RFC 2818). Modern browsers ignore the
CN field and require the hostname to be present in the SAN extension.

| Type | Description |
|---|---|
| DNS | Domain names (supports wildcards like `*.example.com`) |
| IP | IPv4 addresses (e.g., `192.168.1.1`) and IPv6 addresses (e.g., `2001:db8::1`) |
| Email | Email addresses |
| URI | Any URI scheme (e.g., `https://`, `ldap://`, `spiffe://`, `urn:`) |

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
- CSP header (`default-src 'self'; script-src 'self'; style-src 'self'`)
- External JavaScript file (no inline scripts)
- No third-party scripts or analytics
- All ASN.1 DER encoding follows PKCS#10 RFC 2986 specification
- Security headers: `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`
