
    (function() {
        'use strict';

        var sanCounter = 1;
        var MAX_SAN = 20;

        document.getElementById('add-san').addEventListener('click', function() {
            if (sanCounter >= MAX_SAN) return;
            var container = document.getElementById('sans');
            var div = document.createElement('div');
            div.className = 'san-row';
            div.innerHTML = '<select id="san_type_' + sanCounter + '" name="san_type">' +
                '<option value="DNS">DNS</option>' +
                '<option value="IP">IP (v4/v6)</option>' +
                '<option value="Email">Email</option>' +
                '<option value="URI">URI</option>' +
                '</select>' +
                '<input type="text" id="san_value_' + sanCounter + '" name="san_value" placeholder="Value">';
            container.appendChild(div);
            sanCounter++;
        });

        document.getElementById('csr-form').addEventListener('submit', async function(e) {
            e.preventDefault();
            var resultsDiv = document.getElementById('results');
            resultsDiv.innerHTML = '<div class="error">Generating key and CSR...</div>';

            var cn = document.getElementById('cn').value;
            var o = document.getElementById('o').value;
            var ou = document.getElementById('ou').value;
            var l = document.getElementById('l').value;
            var st = document.getElementById('st').value;
            var c = document.getElementById('c').value.toUpperCase();

            var keyType = 'RSA';
            var keyTypeRadios = document.getElementsByName('keytype');
            for (var i = 0; i < keyTypeRadios.length; i++) {
                if (keyTypeRadios[i].checked) {
                    keyType = keyTypeRadios[i].value;
                    break;
                }
            }

            var keysize = '4096';
            var keysizeRadios = document.getElementsByName('keysize');
            for (var i = 0; i < keysizeRadios.length; i++) {
                if (keysizeRadios[i].checked) {
                    keysize = keysizeRadios[i].value;
                    break;
                }
            }

            var isECDSA = keyType === 'ECDSA';
            var curve, hashAlg, sigAlg, oidAlg;
            if (isECDSA) {
                curve = keysize === 'P-384' ? 'P-384' : 'P-256';
                hashAlg = keysize === 'P-384' ? 'SHA-384' : 'SHA-256';
                sigAlg = { name: 'ECDSA', hash: hashAlg };
                oidAlg = keysize === 'P-384' ? '1.2.840.10045.4.3.3' : '1.2.840.10045.4.3.2';
            } else {
                keysize = parseInt(keysize, 10);
                sigAlg = { name: 'RSASSA-PKCS1-v1_5' };
                oidAlg = '1.2.840.113549.1.1.11';
            }

            var dnsSans = [];
            var ipSans = [];
            var emailSans = [];
            var uriSans = [];

            for (var i = 0; i < sanCounter; i++) {
                 var typeEl = document.getElementById('san_type_' + i);
                 var valEl = document.getElementById('san_value_' + i);
                 if (!typeEl || !valEl) continue;
                 var type = typeEl.value;
                 var value = valEl.value.trim();
                 if (!value) continue;
                 if (type === 'DNS') dnsSans.push(value);
                 else if (type === 'IP') ipSans.push(value);
                 else if (type === 'Email') emailSans.push(value);
                 else if (type === 'URI') uriSans.push(value);
             }

            if (cn && dnsSans.indexOf(cn) === -1) {
                dnsSans.unshift(cn);
            }

             try {
                validateInputs(cn, c, dnsSans, ipSans, emailSans, uriSans, keysize);
            } catch (err) {
                resultsDiv.innerHTML = '<div class="error"><pre>' + escapeHtml(err.message) + '</pre></div>';
                return;
            }

            try {
                var keyGenParams;
                if (isECDSA) {
                    keyGenParams = { name: 'ECDSA', namedCurve: curve };
                } else {
                    keyGenParams = {
                        name: 'RSASSA-PKCS1-v1_5',
                        modulusLength: keysize,
                        publicExponent: new Uint8Array([1, 0, 1]),
                        hash: 'SHA-256'
                    };
                }
                var keyPair = await crypto.subtle.generateKey(keyGenParams, true, ['sign', 'verify']);

                var spkiBytes = new Uint8Array(await crypto.subtle.exportKey('spki', keyPair.publicKey));
                var pkcs8Bytes = new Uint8Array(await crypto.subtle.exportKey('pkcs8', keyPair.privateKey));

                var keyPem = encodePEM('PRIVATE KEY', pkcs8Bytes);
                var config = buildOpenSSLConfig(cn, o, ou, l, st, c, dnsSans, ipSans, emailSans, uriSans, keyType, keysize);

                var tbsCertRequest = buildTBSCertRequest(cn, o, ou, l, st, c, spkiBytes, dnsSans, ipSans, emailSans, uriSans);
                var signature = await crypto.subtle.sign(sigAlg, keyPair.privateKey, tbsCertRequest);

                var sigBytes = new Uint8Array(signature);
                if (isECDSA) {
                    sigBytes = encodeECDSASignature(sigBytes, curve);
                }

                var csrBytes = buildCertificationRequest(tbsCertRequest, sigBytes, oidAlg, isECDSA);
                var csrPem = encodePEM('CERTIFICATE REQUEST', csrBytes);

                var opensslCmd;
                if (isECDSA) {
                    opensslCmd = 'openssl req -new -key private.key -out request.csr -config openssl.cnf\n\n' +
                        'openssl req -text -noout -verify -in request.csr';
                } else {
                    opensslCmd = 'openssl genrsa -out private.key ' + keysize + '\n\n' +
                        'openssl req -new -key private.key -out request.csr -config openssl.cnf\n\n' +
                        'openssl req -text -noout -verify -in request.csr';
                }

                resultsDiv.innerHTML =
                    '<h2>Results</h2>' +
                    '<h3>Private Key</h3>' +
                    '<pre><code>' + escapeHtml(keyPem) + '</code></pre>' +
                    '<h3>CSR</h3>' +
                    '<pre><code>' + escapeHtml(csrPem) + '</code></pre>' +
                    '<h3>Generated OpenSSL Configuration</h3>' +
                    '<pre><code>' + escapeHtml(config) + '</code></pre>' +
                    '<h3>OpenSSL Commands</h3>' +
                    '<pre><code>' + opensslCmd + '</code></pre>' +
                    '<h3>Downloads</h3>' +
                    '<div class="downloads">' +
                    '<button class="btn" id="btn-key">Download Key</button>' +
                    '<button class="btn" id="btn-csr">Download CSR</button>' +
                    '<button class="btn" id="btn-config">Download Config</button>' +
                    '</div>';

                document.getElementById('btn-key').addEventListener('click', function() {
                    downloadBlob(keyPem, 'private.key', 'application/octet-stream');
                });
                document.getElementById('btn-csr').addEventListener('click', function() {
                    downloadBlob(csrPem, 'request.csr', 'application/octet-stream');
                });
                document.getElementById('btn-config').addEventListener('click', function() {
                    downloadBlob(config, 'openssl.cnf', 'text/plain');
                });
            } catch (err) {
                resultsDiv.innerHTML = '<div class="error"><pre>' + escapeHtml(err.message) + '</pre></div>';
            }
        });

        function validateInputs(cn, c, dnsSans, ipSans, emailSans, uriSans, keysize) {
            if (!cn || cn.trim() === '') throw new Error('Hostname is required');
            if (cn.length > 64) throw new Error('Common Name must be 64 characters or fewer');
            if (!/^[A-Z]{2}$/.test(c)) throw new Error('Country must be exactly 2 characters');
            for (var i = 0; i < dnsSans.length; i++) {
                if (dnsSans[i].length > 253) throw new Error('DNS SAN too long: ' + dnsSans[i]);
                if (!/^(\*\.)?[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*$/.test(dnsSans[i])) {
                    throw new Error('Invalid DNS SAN: ' + dnsSans[i]);
                }
            }
            for (var i = 0; i < ipSans.length; i++) {
                if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ipSans[i]) && !/^[0-9a-fA-F:]+$/.test(ipSans[i])) {
                    throw new Error('Invalid IP address: ' + ipSans[i]);
                }
                if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ipSans[i])) {
                    var parts = ipSans[i].split('.');
                    for (var j = 0; j < 4; j++) {
                        if (parseInt(parts[j], 10) > 255) throw new Error('Invalid IP address: ' + ipSans[i]);
                    }
                }
                if (ipSans[i].indexOf(':') >= 0) {
                    if (!isValidIPv6(ipSans[i])) {
                        throw new Error('Invalid IPv6 address: ' + ipSans[i]);
                    }
                }
            }
            for (var i = 0; i < emailSans.length; i++) {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailSans[i])) throw new Error('Invalid email: ' + emailSans[i]);
            }
            for (var i = 0; i < uriSans.length; i++) {
                if (!/^[a-zA-Z][a-zA-Z0-9+\-.]*:/i.test(uriSans[i])) throw new Error('Invalid URI: ' + uriSans[i]);
            }
            if (typeof keysize === 'number') {
                if (![2048, 3072, 4096].includes(keysize)) throw new Error('Invalid RSA key size');
            } else if (typeof keysize === 'string') {
                if (keysize !== 'P-256' && keysize !== 'P-384') throw new Error('Invalid ECDSA curve');
            }
        }

        function encodeOctetString(bytes) {
            return encodeTLV(0x04, bytes);
        }

        function encodeBoolean(value) {
            return encodeTLV(0x01, new Uint8Array([value ? 0xFF : 0x00]));
        }

        function encodeECDSASignature(rawSig, curve) {
            var halfLength = curve === 'P-384' ? 48 : 32;
            var rBytes = rawSig.slice(0, halfLength);
            var sBytes = rawSig.slice(halfLength);
            var rInt = encodeIntegerBytes(rBytes);
            var sInt = encodeIntegerBytes(sBytes);
            return encodeSequence([rInt, sInt]);
        }

        function encodeIntegerBytes(bytes) {
            var offset = 0;
            while (offset < bytes.length - 1 && bytes[offset] === 0) {
                offset++;
            }
            var trimmed = bytes.slice(offset);
            if (trimmed[0] & 0x80) {
                var padded = new Uint8Array(trimmed.length + 1);
                padded[0] = 0;
                padded.set(trimmed, 1);
                trimmed = padded;
            }
            return encodeTLV(0x02, trimmed);
        }

        function buildTBSCertRequest(cn, o, ou, l, st, c, spkiBytes, dnsSans, ipSans, emailSans, uriSans) {
            var subject = encodeName(cn, o, ou, l, st, c);
            var tbsParts = [];
            tbsParts.push(encodeInteger(0));
            tbsParts.push(subject);
            tbsParts.push(spkiBytes);

            var sanExtension = buildSANExtension(dnsSans, ipSans, emailSans, uriSans);
            if (sanExtension) {
                var extensionRequestOID = encodeOID('1.2.840.113549.1.9.14');
                var extensionsSeq = encodeSequence([sanExtension]);
                var attrValues = encodeSet([extensionsSeq]);
                var attribute = encodeSequence([extensionRequestOID, attrValues]);
                var attributes = encodeSet([attribute]);
                tbsParts.push(encodeContextTag(0, attributes, true));
            }

            return encodeSequence(tbsParts);
        }

        function encodeName(cn, o, ou, l, st, c) {
            var rdnParts = [];
            if (c) rdnParts.push(encodeRDN('2.5.4.6', c));
            if (st) rdnParts.push(encodeRDN('2.5.4.8', st));
            if (l) rdnParts.push(encodeRDN('2.5.4.7', l));
            if (o) rdnParts.push(encodeRDN('2.5.4.10', o));
            if (ou) rdnParts.push(encodeRDN('2.5.4.11', ou));
            if (cn) rdnParts.push(encodeRDN('2.5.4.3', cn));
            return encodeSequence(rdnParts);
        }

        function encodeRDN(oid, value) {
            var oidBytes = encodeOID(oid);
            var valueBytes = encodeUTF8String(value);
            var seq = encodeSequence([oidBytes, valueBytes]);
            return encodeSet([seq]);
        }

        function buildSANExtension(dnsSans, ipSans, emailSans, uriSans) {
            var sanParts = [];
            for (var i = 0; i < dnsSans.length; i++) {
                sanParts.push(encodeContextTag(2, encodeIA5String(dnsSans[i]), false));
            }
            for (var i = 0; i < ipSans.length; i++) {
                var ipBytes;
                if (ipSans[i].indexOf(':') >= 0) {
                    ipBytes = ipv6ToBytes(ipSans[i]);
                } else {
                    ipBytes = ipSans[i].split('.').map(function(p) { return parseInt(p, 10); });
                }
                sanParts.push(encodeContextTag(7, ipBytes, false));
            }
            for (var i = 0; i < emailSans.length; i++) {
                sanParts.push(encodeContextTag(1, encodeIA5String(emailSans[i]), false));
            }
            for (var i = 0; i < uriSans.length; i++) {
                sanParts.push(encodeContextTag(6, encodeIA5String(uriSans[i]), false));
            }
            if (sanParts.length === 0) return null;
            var subjectAltName = encodeSequence(sanParts);
            var extnValue = encodeOctetString(subjectAltName);
            return encodeSequence([
                encodeOID('2.5.29.17'),
                extnValue
            ]);
        }

        function ipv6ToBytes(addr) {
            var expanded = expandIPv6(addr);
            if (!expanded) {
                throw new Error('Invalid IPv6 address: ' + addr);
            }
            var bytes = new Uint8Array(16);
            for (var i = 0; i < 8; i++) {
                var group = parseInt(expanded[i], 16);
                bytes[i * 2] = (group >> 8) & 0xFF;
                bytes[i * 2 + 1] = group & 0xFF;
            }
            return bytes;
        }

        function expandIPv6(addr) {
            if (addr.indexOf('::') !== addr.lastIndexOf('::')) {
                return null;
            }
            var parts = addr.split('::');
            var left = parts[0] ? parts[0].split(':') : [];
            var right = parts[1] ? parts[1].split(':') : [];
            if (left.length + right.length > 7) {
                return null;
            }
            var missing = 8 - left.length - right.length;
            var groups = left.concat(new Array(missing).fill('0')).concat(right);
            if (groups.length !== 8) {
                return null;
            }
            for (var i = 0; i < groups.length; i++) {
                if (groups[i].length > 4) {
                    return null;
                }
                if (!/^[0-9a-fA-F]*$/.test(groups[i])) {
                    return null;
                }
            }
            return groups;
        }

        function isValidIPv6(addr) {
            return expandIPv6(addr) !== null;
        }

        function buildCertificationRequest(tbsCertRequest, signature, oidAlg, isECDSA) {
            var algoIdParts = [encodeOID(oidAlg)];
            if (!isECDSA) {
                algoIdParts.push(encodeNull());
            }
            var algoId = encodeSequence(algoIdParts);
            var sigBits = encodeBitString(new Uint8Array(signature));
            return encodeSequence([tbsCertRequest, algoId, sigBits]);
        }

        function encodeSequence(parts) {
            var content = concatBytes(parts);
            return encodeTLV(0x30, content);
        }

        function encodeSet(parts) {
            var content = concatBytes(parts);
            return encodeTLV(0x31, content);
        }

        function encodeInteger(value) {
            if (value === 0) return new Uint8Array([0x02, 0x01, 0x00]);
            var bytes = [];
            var temp = value;
            while (temp > 0) {
                bytes.unshift(temp & 0xFF);
                temp >>= 8;
            }
            if (bytes[0] & 0x80) bytes.unshift(0);
            return encodeTLV(0x02, bytes);
        }

        function encodeOID(oidString) {
            var parts = oidString.split('.');
            var first = parseInt(parts[0], 10);
            var second = parseInt(parts[1], 10);
            var rest = parts.slice(2).map(function(p) { return parseInt(p, 10); });

            var bytes = [40 * first + second];
            for (var i = 0; i < rest.length; i++) {
                var val = rest[i];
                if (val === 0) {
                    bytes.push(0);
                } else {
                    var temp = [];
                    while (val > 0) {
                        temp.unshift(val & 0x7F);
                        val >>= 7;
                    }
                    for (var j = 0; j < temp.length; j++) {
                        if (j < temp.length - 1) temp[j] |= 0x80;
                    }
                    bytes.push.apply(bytes, temp);
                }
            }
            return encodeTLV(0x06, bytes);
        }

        function encodeUTF8String(str) {
            return encodeTLV(0x0C, stringToBytes(str));
        }

        function encodeIA5String(str) {
            return encodeTLV(0x16, stringToBytes(str));
        }

        function encodeBitString(bytes) {
            var data = new Uint8Array(bytes.length + 1);
            data[0] = 0;
            data.set(bytes, 1);
            return encodeTLV(0x03, data);
        }

        function encodeContextTag(tagNum, content, constructed) {
            var tag = constructed ? (0xA0 | tagNum) : (0x80 | tagNum);
            return encodeTLV(tag, content);
        }

        function encodeNull() {
            return new Uint8Array([0x05, 0x00]);
        }

        function encodeTLV(tag, value) {
            var result = [tag];
            var len = value.length;
            if (len < 128) {
                result.push(len);
            } else if (len < 256) {
                result.push(0x81, len);
            } else if (len < 65536) {
                result.push(0x82, (len >> 8) & 0xFF, len & 0xFF);
            } else {
                result.push(0x83, (len >> 16) & 0xFF, (len >> 8) & 0xFF, len & 0xFF);
            }
            if (Array.isArray(value)) {
                result.push.apply(result, value);
            } else {
                for (var i = 0; i < value.length; i++) {
                    result.push(value[i]);
                }
            }
            return new Uint8Array(result);
        }

        function concatBytes(arrays) {
            var totalLen = 0;
            for (var i = 0; i < arrays.length; i++) {
                totalLen += arrays[i].length;
            }
            var result = new Uint8Array(totalLen);
            var offset = 0;
            for (var i = 0; i < arrays.length; i++) {
                result.set(arrays[i], offset);
                offset += arrays[i].length;
            }
            return result;
        }

function stringToBytes(str) {
    return new TextEncoder().encode(str);
}

        function encodePEM(label, bytes) {
            var base64 = bytesToBase64(bytes);
            var lines = [];
            for (var i = 0; i < base64.length; i += 64) {
                lines.push(base64.substring(i, i + 64));
            }
            return '-----BEGIN ' + label + '-----\n' + lines.join('\n') + '\n-----END ' + label + '-----\n';
        }

function bytesToBase64(bytes) {
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    var result = '';
    for (var i = 0; i < bytes.length; i += 3) {
        var b1 = bytes[i];
        var b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
        var b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
        var triple = (b1 << 16) | (b2 << 8) | b3;
        result += chars.charAt((triple >> 18) & 0x3F);
        result += chars.charAt((triple >> 12) & 0x3F);
        result += chars.charAt((triple >> 6) & 0x3F);
        result += chars.charAt(triple & 0x3F);
    }
    var padding = bytes.length % 3;
    if (padding === 1) {
        result = result.substring(0, result.length - 2) + '==';
    } else if (padding === 2) {
        result = result.substring(0, result.length - 1) + '=';
    }
    return result;
}

        function escapeHtml(text) {
            var div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        function downloadBlob(data, filename, mimeType) {
            var blob = new Blob([data], { type: mimeType });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

        function buildOpenSSLConfig(cn, o, ou, l, st, c, dnsSans, ipSans, emailSans, uriSans, keyType, keysize) {
            var sb = '[req]\n';
            sb += 'distinguished_name = req_distinguished_name\n';
            sb += 'prompt = no\n';
            if (keyType === 'RSA' && typeof keysize === 'number') {
                sb += 'default_bits = ' + keysize + '\n';
            }
            var hasSan = dnsSans.length > 0 || ipSans.length > 0 || emailSans.length > 0 || uriSans.length > 0;
            if (hasSan) {
                sb += 'req_extensions = v3_req\n';
            }
            sb += '\n[req_distinguished_name]\n';
            if (cn) sb += 'CN = ' + cn + '\n';
            if (o) sb += 'O = ' + o + '\n';
            if (ou) sb += 'OU = ' + ou + '\n';
            if (l) sb += 'L = ' + l + '\n';
            if (st) sb += 'ST = ' + st + '\n';
            if (c) sb += 'C = ' + c + '\n';
            if (hasSan) {
                sb += '\n[v3_req]\n';
                sb += 'subjectAltName = @alt_names\n\n';
                sb += '[alt_names]\n';
                var idx = 1;
                for (var i = 0; i < dnsSans.length; i++) {
                    sb += 'DNS.' + idx + ' = ' + dnsSans[i] + '\n';
                    idx++;
                }
                for (var i = 0; i < ipSans.length; i++) {
                    if (ipSans[i].indexOf(':') >= 0) {
                        sb += 'IP.' + idx + ' = [' + ipSans[i] + ']\n';
                    } else {
                        sb += 'IP.' + idx + ' = ' + ipSans[i] + '\n';
                    }
                    idx++;
                }
                for (var i = 0; i < emailSans.length; i++) {
                    sb += 'email.' + idx + ' = ' + emailSans[i] + '\n';
                    idx++;
                }
                for (var i = 0; i < uriSans.length; i++) {
                    sb += 'URI.' + idx + ' = ' + uriSans[i] + '\n';
                    idx++;
                }
            }
            return sb;
        }
    })();
