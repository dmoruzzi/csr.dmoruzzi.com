
    (function() {
        'use strict';

        var sanCounter = 1;
        var MAX_SAN = 20;
        var latestKeyPem = '';
        var latestPublicPem = '';
        var latestCsrPem = '';
        var latestCertPem = '';
        var latestCommands = '';

        var statusEl = document.getElementById('status');
        function setStatus(text, state) {
            if (!statusEl) return;
            statusEl.textContent = text;
            statusEl.className = state || '';
        }

        var themeBtn = document.getElementById('btn-theme');
        var THEME_KEY = 'csr_theme';

        function applyTheme(theme) {
            var dark = theme === 'dark';
            document.documentElement.classList.toggle('dark', dark);
            if (themeBtn) themeBtn.textContent = dark ? 'Light Mode' : 'Dark Mode';
            try {
                if (dark) localStorage.setItem(THEME_KEY, 'dark');
                else localStorage.removeItem(THEME_KEY);
            } catch (e) {}
        }

        var savedTheme = null;
        try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
        applyTheme(savedTheme === 'dark' ? 'dark' : 'light');

        if (themeBtn) {
            themeBtn.addEventListener('click', function() {
                applyTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
            });
        }

        document.getElementById('btn-add-san').addEventListener('click', function() {
            addSanRow();
            var sanInputs = document.querySelectorAll('#sans .san-row:not(.san-row-locked) input');
            if (sanInputs.length) sanInputs[sanInputs.length - 1].focus();
        });

        document.getElementById('btn-copy-public').addEventListener('click', function() {
            copyText(latestPublicPem, this);
        });
        document.getElementById('btn-copy-key').addEventListener('click', function() {
            copyText(latestKeyPem, this);
        });
        document.getElementById('btn-copy-csr').addEventListener('click', function() {
            copyText(latestCsrPem, this);
        });

        document.getElementById('btn-public').addEventListener('click', function() {
            if (latestPublicPem) downloadBlob(latestPublicPem, 'public.pem', 'application/octet-stream');
        });
        document.getElementById('btn-key').addEventListener('click', function() {
            if (latestKeyPem) downloadBlob(latestKeyPem, 'private.key', 'application/octet-stream');
        });
        document.getElementById('btn-csr').addEventListener('click', function() {
            if (latestCsrPem) downloadBlob(latestCsrPem, 'request.csr', 'application/octet-stream');
        });
        document.getElementById('btn-copy-cert').addEventListener('click', function() {
            copyText(latestCertPem, this);
        });
        document.getElementById('btn-cert').addEventListener('click', function() {
            if (latestCertPem) downloadBlob(latestCertPem, 'certificate.crt', 'application/x-x509-ca-cert');
        });

        document.getElementById('results').addEventListener('click', function(e) {
            var btn = e.target && e.target.closest ? e.target.closest('.box-copy') : null;
            if (!btn) return;
            var copyData = {
                commands: latestCommands,
                public: latestPublicPem,
                key: latestKeyPem,
                csr: latestCsrPem,
                cert: latestCertPem
            };
            var text = copyData[btn.getAttribute('data-copy')];
            if (text) copyText(text, btn);
        });

        function addSanRow(type, value) {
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
            var selectEl = div.querySelector('select');
            var inputEl = div.querySelector('input');
            if (type) selectEl.value = type;
            if (value) inputEl.value = value;
            inputEl.addEventListener('input', normalizeSANRows);
            container.appendChild(div);
            sanCounter++;
        }

        function clearSanRows() {
            var container = document.getElementById('sans');
            var rows = container.querySelectorAll('.san-row:not(.san-row-locked)');
            for (var i = 0; i < rows.length; i++) {
                container.removeChild(rows[i]);
            }
        }

        function normalizeSANRows() {
            var container = document.getElementById('sans');
            var rows = container.querySelectorAll('.san-row:not(.san-row-locked)');
            var lastFilled = -1;
            for (var i = 0; i < rows.length; i++) {
                if (rows[i].querySelector('input').value.trim()) {
                    lastFilled = i;
                }
            }
            var target = lastFilled + 2;
            while (rows.length > target) {
                container.removeChild(rows[rows.length - 1]);
                rows = container.querySelectorAll('.san-row:not(.san-row-locked)');
            }
            if (rows.length < target) {
                addSanRow();
            }
        }

        normalizeSANRows();

        function syncCNToSAN() {
            var cnSanInput = document.getElementById('san_value_0');
            if (cnSanInput) {
                cnSanInput.value = document.getElementById('cn').value;
            }
        }

        document.getElementById('cn').addEventListener('input', syncCNToSAN);
        syncCNToSAN();

        var TIMEZONE_COUNTRY = {
            'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
            'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Anchorage': 'US',
            'America/Juneau': 'US', 'America/Sitka': 'US', 'America/Metlakatla': 'US',
            'America/Adak': 'US', 'America/Nome': 'US', 'America/Boise': 'US',
            'America/Detroit': 'US', 'America/Indianapolis': 'US', 'America/Menominee': 'US',
            'Pacific/Honolulu': 'US',
            'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Montreal': 'CA',
            'America/Edmonton': 'CA', 'America/Winnipeg': 'CA', 'America/Regina': 'CA',
            'America/Swift_Current': 'CA', 'America/Halifax': 'CA', 'America/St_Johns': 'CA',
            'America/Yellowknife': 'CA', 'America/Whitehorse': 'CA', 'America/Iqaluit': 'CA',
            'America/Moncton': 'CA', 'America/Thunder_Bay': 'CA', 'America/Creston': 'CA',
            'America/Blanc-Sablon': 'CA', 'America/Atikokan': 'CA',
            'America/Mexico_City': 'MX', 'America/Monterrey': 'MX', 'America/Tijuana': 'MX',
            'America/Cancun': 'MX', 'America/Hermosillo': 'MX', 'America/Chihuahua': 'MX',
            'America/Mazatlan': 'MX', 'America/Ojinaga': 'MX', 'America/Bahia_Banderas': 'MX',
            'America/Guatemala': 'GT', 'America/Costa_Rica': 'CR', 'America/Panama': 'PA',
            'America/Bogota': 'CO', 'America/Lima': 'PE', 'America/Caracas': 'VE',
            'America/Santiago': 'CL', 'America/Asuncion': 'PY', 'America/La_Paz': 'BO',
            'America/Sao_Paulo': 'BR', 'America/Rio_Branco': 'BR', 'America/Manaus': 'BR',
            'America/Recife': 'BR', 'America/Bahia': 'BR', 'America/Fortaleza': 'BR',
            'America/Belem': 'BR', 'America/Cuiaba': 'BR', 'America/Campo_Grande': 'BR',
            'America/Porto_Velho': 'BR', 'America/Buenos_Aires': 'AR',
            'America/Argentina/San_Juan': 'AR', 'America/Argentina/Ushuaia': 'AR',
            'America/Argentina/Cordoba': 'AR', 'America/Montevideo': 'UY',
            'America/Guayaquil': 'EC', 'America/Havana': 'CU', 'America/Jamaica': 'JM',
            'America/Santo_Domingo': 'DO', 'America/Port-au-Prince': 'HT',
            'America/El_Salvador': 'SV', 'America/Managua': 'NI', 'America/Tegucigalpa': 'HN',
            'America/Belize': 'BZ', 'America/Guyana': 'GY', 'America/Paramaribo': 'SR',
            'America/Port_of_Spain': 'TT', 'America/Barbados': 'BB', 'America/Nassau': 'BS',
            'America/Grand_Turk': 'TC', 'America/Miquelon': 'PM', 'America/Nuuk': 'GL',
            'America/Godthab': 'GL', 'America/Thule': 'GL', 'America/Puerto_Rico': 'PR',
            'America/Curacao': 'CW', 'America/Aruba': 'AW', 'America/Martinique': 'MQ',
            'America/Guadeloupe': 'GP', 'America/Cayman': 'KY',
            'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR',
            'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Lisbon': 'PT',
            'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE',
            'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH', 'Europe/Copenhagen': 'DK',
            'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Helsinki': 'FI',
            'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ', 'Europe/Budapest': 'HU',
            'Europe/Athens': 'GR', 'Europe/Bucharest': 'RO', 'Europe/Sofia': 'BG',
            'Europe/Belgrade': 'RS', 'Europe/Zagreb': 'HR', 'Europe/Ljubljana': 'SI',
            'Europe/Bratislava': 'SK', 'Europe/Sarajevo': 'BA', 'Europe/Skopje': 'MK',
            'Europe/Tirane': 'AL', 'Europe/Chisinau': 'MD', 'Europe/Minsk': 'BY',
            'Europe/Kyiv': 'UA', 'Europe/Kiev': 'UA', 'Europe/Uzhgorod': 'UA',
            'Europe/Zaporozhye': 'UA', 'Europe/Moscow': 'RU', 'Europe/Istanbul': 'TR',
            'Europe/Reykjavik': 'IS', 'Europe/Luxembourg': 'LU', 'Europe/Monaco': 'MC',
            'Europe/Malta': 'MT', 'Europe/Nicosia': 'CY', 'Europe/Famagusta': 'CY',
            'Europe/Riga': 'LV', 'Europe/Tallinn': 'EE', 'Europe/Vilnius': 'LT',
            'Europe/Gibraltar': 'GI', 'Europe/Andorra': 'AD', 'Europe/San_Marino': 'SM',
            'Europe/Vatican': 'VA', 'Europe/Busingen': 'DE', 'Europe/Belfast': 'GB',
            'Europe/Guernsey': 'GG', 'Europe/Jersey': 'JE', 'Europe/Isle_of_Man': 'IM',
            'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN',
            'Asia/Hong_Kong': 'HK', 'Asia/Macau': 'MO', 'Asia/Taipei': 'TW',
            'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Bangkok': 'TH',
            'Asia/Jakarta': 'ID', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Manila': 'PH',
            'Asia/Kolkata': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD',
            'Asia/Kathmandu': 'NP', 'Asia/Colombo': 'LK', 'Asia/Yangon': 'MM',
            'Asia/Tehran': 'IR', 'Asia/Baghdad': 'IQ', 'Asia/Riyadh': 'SA',
            'Asia/Dubai': 'AE', 'Asia/Beirut': 'LB', 'Asia/Jerusalem': 'IL',
            'Asia/Amman': 'JO', 'Asia/Damascus': 'SY', 'Asia/Kuwait': 'KW',
            'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM',
            'Asia/Aden': 'YE', 'Asia/Baku': 'AZ', 'Asia/Tbilisi': 'GE',
            'Asia/Yerevan': 'AM', 'Asia/Almaty': 'KZ', 'Asia/Ulaanbaatar': 'MN',
            'Asia/Kabul': 'AF', 'Asia/Tashkent': 'UZ', 'Asia/Bishkek': 'KG',
            'Asia/Ashgabat': 'TM', 'Asia/Dushanbe': 'TJ', 'Asia/Novosibirsk': 'RU',
            'Asia/Vladivostok': 'RU', 'Asia/Yakutsk': 'RU', 'Asia/Krasnoyarsk': 'RU',
            'Asia/Yekaterinburg': 'RU', 'Asia/Samara': 'RU', 'Asia/Kamchatka': 'RU',
            'Asia/Magadan': 'RU', 'Asia/Pyongyang': 'KP', 'Asia/Srednekolymsk': 'RU',
            'Asia/Chita': 'RU', 'Asia/Omsk': 'RU', 'Asia/Anadyr': 'RU', 'Asia/Tomsk': 'RU',
            'Asia/Novokuznetsk': 'RU', 'Asia/Tehran': 'IR', 'Asia/Phnom_Penh': 'KH',
            'Asia/Vientiane': 'LA', 'Asia/Urumqi': 'CN', 'Asia/Harbin': 'CN',
            'Africa/Cairo': 'EG', 'Africa/Casablanca': 'MA', 'Africa/Algiers': 'DZ',
            'Africa/Tunis': 'TN', 'Africa/Tripoli': 'LY', 'Africa/Johannesburg': 'ZA',
            'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Africa/Addis_Ababa': 'ET',
            'Africa/Accra': 'GH', 'Africa/Dakar': 'SN', 'Africa/Abidjan': 'CI',
            'Africa/Kinshasa': 'CD', 'Africa/Luanda': 'AO', 'Africa/Maputo': 'MZ',
            'Africa/Lusaka': 'ZM', 'Africa/Harare': 'ZW', 'Africa/Gaborone': 'BW',
            'Africa/Windhoek': 'NA', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ',
            'Africa/Khartoum': 'SD', 'Africa/Libreville': 'GA', 'Africa/Brazzaville': 'CG',
            'Africa/Douala': 'CM', 'Africa/Bamako': 'ML', 'Africa/Ouagadougou': 'BF',
            'Africa/Niamey': 'NE', 'Africa/Nouakchott': 'MR', 'Africa/El_Aaiun': 'EH',
            'Africa/Monrovia': 'LR', 'Africa/Banjul': 'GM', 'Africa/Conakry': 'GN',
            'Africa/Freetown': 'SL', 'Africa/Lome': 'TG', 'Africa/Bissau': 'GW',
            'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU',
            'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU',
            'Australia/Adelaide': 'AU', 'Australia/Darwin': 'AU',
            'Australia/Hobart': 'AU', 'Australia/Canberra': 'AU',
            'Australia/Lord_Howe': 'AU', 'Australia/Eucla': 'AU', 'Australia/Lindeman': 'AU',
            'Pacific/Auckland': 'NZ', 'Pacific/Chatham': 'NZ',
            'Pacific/Fiji': 'FJ', 'Pacific/Port_Moresby': 'PG', 'Pacific/Guam': 'GU',
            'Pacific/Tahiti': 'PF', 'Pacific/Apia': 'WS', 'Pacific/Tongatapu': 'TO',
            'Pacific/Noumea': 'NC', 'Pacific/Efate': 'VU', 'Pacific/Guadalcanal': 'SB',
            'Pacific/Pago_Pago': 'AS', 'Pacific/Chuuk': 'FM', 'Pacific/Kwajalein': 'MH',
            'Pacific/Pohnpei': 'FM', 'Pacific/Majuro': 'MH', 'Pacific/Nauru': 'NR',
            'Pacific/Tarawa': 'KI', 'Pacific/Enderbury': 'KI', 'Pacific/Funafuti': 'TV'
        };

        var TZ_CITY_STATE = {
            'New_York': 'New York', 'Chicago': 'Illinois', 'Denver': 'Colorado',
            'Los_Angeles': 'California', 'Phoenix': 'Arizona', 'Anchorage': 'Alaska',
            'Juneau': 'Alaska', 'Sitka': 'Alaska', 'Metlakatla': 'Alaska',
            'Nome': 'Alaska', 'Adak': 'Alaska', 'Boise': 'Idaho',
            'Detroit': 'Michigan', 'Indianapolis': 'Indiana', 'Honolulu': 'Hawaii',
            'Toronto': 'Ontario', 'Vancouver': 'British Columbia', 'Montreal': 'Quebec',
            'Edmonton': 'Alberta', 'Winnipeg': 'Manitoba', 'Regina': 'Saskatchewan',
            'Swift_Current': 'Saskatchewan', 'Halifax': 'Nova Scotia',
            'St_Johns': 'Newfoundland and Labrador', 'Yellowknife': 'Northwest Territories',
            'Whitehorse': 'Yukon', 'Iqaluit': 'Nunavut', 'Moncton': 'New Brunswick',
            'Thunder_Bay': 'Ontario'
        };

        var TZ_NON_CITY = { 'UTC': 1, 'GMT': 1, 'UCT': 1, 'Unknown': 1 };

        function inferLocale() {
            var tz = '';
            try {
                tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
            } catch (e) {}
            var country = TIMEZONE_COUNTRY[tz] || localeCountry();
            var city = '';
            var state = '';
            var parts = tz.split('/');
            if (parts.length >= 2) {
                var cityKey = parts[parts.length - 1];
                if (!TZ_NON_CITY[cityKey]) {
                    city = cityKey.replace(/_/g, ' ');
                    state = TZ_CITY_STATE[cityKey] || '';
                }
            }
            return { city: city, state: state, country: country };
        }

        function localeCountry() {
            var locales = navigator.languages && navigator.languages.length
                ? navigator.languages
                : [navigator.language || navigator.userLanguage || ''];
            for (var i = 0; i < locales.length; i++) {
                var locale = String(locales[i] || '').split('-');
                if (locale.length > 1 && /^[A-Za-z]{2}$/.test(locale[1])) {
                    return locale[1].toUpperCase();
                }
            }
            return '';
        }

        var STATE_KEY = 'csr_last_used';
        var stateLoaded = false;
        var gmPrefilled = false;
        var resultsPlaceholderHTML = document.getElementById('results').innerHTML;

        function loadSavedState() {
            try {
                var raw = localStorage.getItem(STATE_KEY);
                if (raw) return JSON.parse(raw);
            } catch (e) {}
            return null;
        }

        function selectedKey() {
            var radios = document.getElementsByName('keysel');
            for (var i = 0; i < radios.length; i++) {
                if (radios[i].checked) return radios[i].value;
            }
            return 'RSA-4096';
        }

        function saveState() {
            var sans = [];
            var container = document.getElementById('sans');
            var rows = container.querySelectorAll('.san-row:not(.san-row-locked)');
            for (var i = 0; i < rows.length; i++) {
                var value = rows[i].querySelector('input').value.trim();
                if (!value) continue;
                sans.push({ type: rows[i].querySelector('select').value, value: value });
            }
            var state = {
                cn: document.getElementById('cn').value,
                o: document.getElementById('o').value,
                ou: document.getElementById('ou').value,
                l: document.getElementById('l').value,
                st: document.getElementById('st').value,
                c: document.getElementById('c').value,
                key: selectedKey(),
                certDays: document.getElementById('cert-days').value,
                sans: sans
            };
            try {
                localStorage.setItem(STATE_KEY, JSON.stringify(state));
            } catch (e) {}
        }

        function applyState(state) {
            if (!state) return;
            if (typeof state.cn === 'string') document.getElementById('cn').value = state.cn;
            if (typeof state.o === 'string') document.getElementById('o').value = state.o;
            if (typeof state.ou === 'string') document.getElementById('ou').value = state.ou;
            if (typeof state.l === 'string') document.getElementById('l').value = state.l;
            if (typeof state.st === 'string') document.getElementById('st').value = state.st;
            if (typeof state.c === 'string') document.getElementById('c').value = state.c;
            if (typeof state.key === 'string') {
                var radios = document.getElementsByName('keysel');
                for (var i = 0; i < radios.length; i++) {
                    radios[i].checked = radios[i].value === state.key;
                }
            }
            if (typeof state.certDays === 'string' || typeof state.certDays === 'number') {
                document.getElementById('cert-days').value = state.certDays;
            }
            if (Array.isArray(state.sans)) {
                clearSanRows();
                for (var i = 0; i < state.sans.length; i++) {
                    if (state.sans[i] && state.sans[i].value) {
                        addSanRow(state.sans[i].type, state.sans[i].value);
                    }
                }
            }
            normalizeSANRows();
            syncCNToSAN();
        }

        function applyDefaults() {
            var loc = inferLocale();
            if (loc.country) document.getElementById('c').value = loc.country;
            if (loc.city) document.getElementById('l').value = loc.city;
            if (loc.state) document.getElementById('st').value = loc.state;
        }

        function applyLocaleDefaultsIfEmpty() {
            var loc = inferLocale();
            var cEl = document.getElementById('c');
            var lEl = document.getElementById('l');
            var stEl = document.getElementById('st');
            if (!cEl.value && loc.country) cEl.value = loc.country;
            if (!lEl.value && loc.city) lEl.value = loc.city;
            if (!stEl.value && loc.state) stEl.value = loc.state;
        }

        function resetForm() {
            try { localStorage.removeItem(STATE_KEY); } catch (e) {}
            stateLoaded = false;
            document.getElementById('cn').value = '';
            document.getElementById('o').value = '';
            document.getElementById('ou').value = '';
            document.getElementById('l').value = '';
            document.getElementById('st').value = '';
            document.getElementById('c').value = 'US';
            document.getElementById('cert-days').value = '365';
            var radios = document.getElementsByName('keysel');
            for (var i = 0; i < radios.length; i++) {
                radios[i].checked = radios[i].value === 'RSA-4096';
            }
            clearSanRows();
            normalizeSANRows();
            syncCNToSAN();
            applyDefaults();
            if (gmPrefilled) {
                applyGmPrefill();
            }
            latestKeyPem = '';
            latestPublicPem = '';
            latestCsrPem = '';
            latestCertPem = '';
            latestCommands = '';
            ['btn-copy-public', 'btn-copy-key', 'btn-copy-csr', 'btn-copy-cert', 'btn-public', 'btn-key', 'btn-csr', 'btn-cert'].forEach(function(id) {
                var el = document.getElementById(id);
                if (el) el.disabled = true;
            });
            document.getElementById('results').innerHTML = resultsPlaceholderHTML;
            setStatus('Ready');
        }

        document.getElementById('btn-reset').addEventListener('click', resetForm);

        var saved = loadSavedState();
        var hasSaved = saved && typeof saved === 'object' &&
            (saved.cn || saved.o || saved.ou || saved.l || saved.st || saved.c ||
             (saved.sans && saved.sans.length));
        if (hasSaved) {
            applyState(saved);
            stateLoaded = true;
            applyLocaleDefaultsIfEmpty();
        } else {
            applyDefaults();
        }

        var csrFormEl = document.getElementById('csr-form');
        ['input', 'change'].forEach(function(evt) {
            csrFormEl.addEventListener(evt, saveState);
        });

        function isGmIp(ip) {
            if (typeof ip !== 'string') return false;
            ip = ip.trim();
            if (ip.indexOf(':') >= 0) return isGmIpv6(ip);
            var octets = ip.split('.');
            return octets.length === 4 && octets[0] === '198' && octets[1] === '208';
        }

        function isGmIpv6(addr) {
            var bytes;
            try {
                bytes = ipv6ToBytes(addr);
            } catch (e) {
                return false;
            }
            return bytes[0] === 0x2a && bytes[1] === 0x02 && bytes[2] === 0xc2 &&
                (bytes[3] & 0xF8) === 0x40;
        }

        function applyGmPrefill() {
            if (stateLoaded) return;
            gmPrefilled = true;
            document.getElementById('o').value = 'General Motors LLC';
            document.getElementById('ou').value = 'Digital Product Engineering';
        }

        fetch('https://dmoruzzi.com/api/0.0.0/ip', {
                headers: { 'Accept': 'application/json' }
            })
            .then(function(r) { return r.json(); })
            .then(function(data) {
                if (data && typeof data.ip === 'string' && isGmIp(data.ip)) {
                    applyGmPrefill();
                }
            })
            .catch(function() {});

        document.getElementById('csr-form').addEventListener('submit', async function(e) {
            e.preventDefault();
            var resultsDiv = document.getElementById('results');
            setStatus('Generating...', 'busy');
            resultsDiv.innerHTML = '<div class="busy">Generating key and CSR...</div>';
            ['btn-public', 'btn-key', 'btn-csr'].forEach(function(id) {
                document.getElementById(id).disabled = true;
            });
            saveState();

            var cn = document.getElementById('cn').value;
            var o = document.getElementById('o').value;
            var ou = document.getElementById('ou').value;
            var l = document.getElementById('l').value;
            var st = document.getElementById('st').value;
            var c = document.getElementById('c').value.toUpperCase();
            var certDays = parseInt(document.getElementById('cert-days').value, 10);

            var keySel = 'RSA-4096';
            var keySelRadios = document.getElementsByName('keysel');
            for (var i = 0; i < keySelRadios.length; i++) {
                if (keySelRadios[i].checked) {
                    keySel = keySelRadios[i].value;
                    break;
                }
            }

            var isECDSA = keySel.indexOf('ECDSA') === 0;
            var curve, keysize, hashAlg, sigAlg, oidAlg;
            if (isECDSA) {
                keysize = keySel;
                var ecParams = {
                    'ECDSA-P-256': { curve: 'P-256', hash: 'SHA-256', oid: '1.2.840.10045.4.3.2' },
                    'ECDSA-P-384': { curve: 'P-384', hash: 'SHA-384', oid: '1.2.840.10045.4.3.3' },
                    'ECDSA-P-521': { curve: 'P-521', hash: 'SHA-512', oid: '1.2.840.10045.4.3.4' }
                }[keySel];
                curve = ecParams.curve;
                hashAlg = ecParams.hash;
                oidAlg = ecParams.oid;
                sigAlg = { name: 'ECDSA', hash: hashAlg };
            } else {
                keysize = parseInt(keySel.split('-')[1], 10);
                sigAlg = { name: 'RSASSA-PKCS1-v1_5' };
                oidAlg = '1.2.840.113549.1.1.11';
            }

            var dnsSans = [];
            var ipSans = [];
            var emailSans = [];
            var uriSans = [];

            for (var i = 1; i < sanCounter; i++) {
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

            if (cn) {
                dnsSans.unshift(cn);
            }

             try {
                validateInputs(cn, c, dnsSans, ipSans, emailSans, uriSans, keysize, certDays);
            } catch (err) {
                setStatus('Error', 'error');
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
                var publicPem = encodePEM('PUBLIC KEY', spkiBytes);

                var tbsCertRequest = buildTBSCertRequest(cn, o, ou, l, st, c, spkiBytes, dnsSans, ipSans, emailSans, uriSans);
                var signature = await crypto.subtle.sign(sigAlg, keyPair.privateKey, tbsCertRequest);

                var sigBytes = new Uint8Array(signature);
                if (isECDSA) {
                    sigBytes = encodeECDSASignature(sigBytes, curve);
                }

                var csrBytes = buildCertificationRequest(tbsCertRequest, sigBytes, oidAlg, isECDSA);
                var csrPem = encodePEM('CERTIFICATE REQUEST', csrBytes);

                var certBytes = await buildSelfSignedCertificate({
                    cn: cn, o: o, ou: ou, l: l, st: st, c: c,
                    spkiBytes: spkiBytes,
                    dnsSans: dnsSans, ipSans: ipSans, emailSans: emailSans, uriSans: uriSans,
                    sigAlg: sigAlg, oidAlg: oidAlg, isECDSA: isECDSA, curve: curve,
                    privateKey: keyPair.privateKey,
                    days: certDays
                });
                var certPem = encodePEM('CERTIFICATE', certBytes);

                var allSans = dnsSans.concat(ipSans, emailSans, uriSans);
                var sanHasComma = allSans.some(function(value) { return value.indexOf(',') >= 0; });
                var reqCmd;
                if (sanHasComma) {
                    reqCmd = 'openssl req -new -key private.key -out request.csr -config /dev/stdin <<\'OPENSSL_CNF\'\n' +
                        buildInlineConfig(c, st, l, o, ou, cn, dnsSans, ipSans, emailSans, uriSans) +
                        'OPENSSL_CNF';
                } else {
                    reqCmd = 'openssl req -new -key private.key -out request.csr -subj "' +
                        buildSubjectArg(c, st, l, o, ou, cn) + '"';
                    var sanList = buildSanList(dnsSans, ipSans, emailSans, uriSans);
                    if (sanList) {
                        reqCmd += ' -addext "subjectAltName=' + sanList + '"';
                    }
                }

                var maxCertDays = Math.max(1, Math.ceil((Date.UTC(9999, 11, 31, 23, 59, 59) - Date.now()) / 86400000));
                var certDaysArg = certDays === -1 ? String(maxCertDays) : String(certDays);
                var certCmd = 'openssl x509 -req -in request.csr -signkey private.key -out certificate.crt -days ' + certDaysArg + ' -sha256 -copy_extensions copy\n\n' +
                    'openssl x509 -text -noout -in certificate.crt';
                var opensslCmd;
                if (isECDSA) {
                    var ecCurve = curve === 'P-384' ? 'secp384r1' : (curve === 'P-521' ? 'secp521r1' : 'prime256v1');
                    opensslCmd = 'openssl ecparam -name ' + ecCurve + ' -genkey -noout -out private.key\n\n' +
                        'openssl pkey -in private.key -pubout -out public.pem\n\n' +
                        reqCmd + '\n\n' +
                        'openssl req -text -noout -verify -in request.csr\n\n' +
                        certCmd;
                } else {
                    opensslCmd = 'openssl genrsa -out private.key ' + keysize + '\n\n' +
                        'openssl pkey -in private.key -pubout -out public.pem\n\n' +
                        reqCmd + '\n\n' +
                        'openssl req -text -noout -verify -in request.csr\n\n' +
                        certCmd;
                }

                resultsDiv.innerHTML =
                    '<h2>Results</h2>' +
                    '<div class="result-box">' +
                    '<div class="box-header"><h3>OpenSSL Commands</h3>' +
                    '<button type="button" class="box-copy" data-copy="commands">Copy</button></div>' +
                    '<pre class="cmd-block"><code>' + escapeHtml(opensslCmd) + '</code></pre>' +
                    '</div>' +
                    '<div class="key-grid">' +
                    '<div class="result-box">' +
                    '<div class="box-header"><h3>Public Key</h3>' +
                    '<button type="button" class="box-copy" data-copy="public">Copy</button></div>' +
                    '<pre><code>' + escapeHtml(publicPem) + '</code></pre>' +
                    '</div>' +
                    '<div class="result-box">' +
                    '<div class="box-header"><h3>Private Key</h3>' +
                    '<button type="button" class="box-copy" data-copy="key">Copy</button></div>' +
                    '<pre><code>' + escapeHtml(keyPem) + '</code></pre>' +
                    '</div>' +
                    '<div class="result-box">' +
                    '<div class="box-header"><h3>CSR</h3>' +
                    '<button type="button" class="box-copy" data-copy="csr">Copy</button></div>' +
                    '<pre><code>' + escapeHtml(csrPem) + '</code></pre>' +
                    '</div>' +
                    '<div class="result-box">' +
                    '<div class="box-header"><h3>Certificate (Self-Signed)</h3>' +
                    '<button type="button" class="box-copy" data-copy="cert">Copy</button></div>' +
                    '<pre><code>' + escapeHtml(certPem) + '</code></pre>' +
                    '</div>' +
                    '</div>';

                latestPublicPem = publicPem;
                latestKeyPem = keyPem;
                latestCsrPem = csrPem;
                latestCertPem = certPem;
                latestCommands = opensslCmd;
                document.getElementById('btn-copy-public').disabled = false;
                document.getElementById('btn-copy-key').disabled = false;
                document.getElementById('btn-copy-csr').disabled = false;
                var copyCertBtn = document.getElementById('btn-copy-cert');
                if (copyCertBtn) copyCertBtn.disabled = false;
                document.getElementById('btn-public').disabled = false;
                document.getElementById('btn-key').disabled = false;
                document.getElementById('btn-csr').disabled = false;
                var dlCertBtn = document.getElementById('btn-cert');
                if (dlCertBtn) dlCertBtn.disabled = false;
                setStatus('Ready');
            } catch (err) {
                setStatus('Error', 'error');
                resultsDiv.innerHTML = '<div class="error"><pre>' + escapeHtml(err.message) + '</pre></div>';
            }
        });

        function validateInputs(cn, c, dnsSans, ipSans, emailSans, uriSans, keysize, certDays) {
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
                if (keysize !== 'ECDSA-P-256' && keysize !== 'ECDSA-P-384' && keysize !== 'ECDSA-P-521') throw new Error('Invalid ECDSA curve');
            }
            if (!Number.isInteger(certDays) || (certDays < 1 && certDays !== -1)) {
                throw new Error('Certificate validity must be -1 (max) or a positive integer');
            }
        }

        function encodeOctetString(bytes) {
            return encodeTLV(0x04, bytes);
        }

        function encodeBoolean(value) {
            return encodeTLV(0x01, new Uint8Array([value ? 0xFF : 0x00]));
        }

        function encodeECDSASignature(rawSig, curve) {
            var halfLength = curve === 'P-384' ? 48 : (curve === 'P-521' ? 66 : 32);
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
                tbsParts.push(encodeContextTag(0, attribute, true));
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
                sanParts.push(encodeContextTag(2, stringToBytes(dnsSans[i]), false));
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
                sanParts.push(encodeContextTag(1, stringToBytes(emailSans[i]), false));
            }
            for (var i = 0; i < uriSans.length; i++) {
                sanParts.push(encodeContextTag(6, stringToBytes(uriSans[i]), false));
            }
            if (sanParts.length === 0) return null;
            var subjectAltName = encodeSequence(sanParts);
            var extnValue = encodeOctetString(subjectAltName);
            return encodeSequence([
                encodeOID('2.5.29.17'),
                extnValue
            ]);
        }

        async function buildSelfSignedCertificate(opts) {
            var subject = encodeName(opts.cn, opts.o, opts.ou, opts.l, opts.st, opts.c);
            var now = new Date();
            var notBefore = new Date(now.getTime() - 5 * 60 * 1000);
            var maxNotAfter = Date.UTC(9999, 11, 31, 23, 59, 59);
            var notAfterMs = opts.days === -1 ? maxNotAfter : now.getTime() + opts.days * 24 * 60 * 60 * 1000;
            if (!isFinite(notAfterMs) || notAfterMs > maxNotAfter) notAfterMs = maxNotAfter;
            var notAfter = new Date(notAfterMs);
            var validity = encodeSequence([encodeValidityTime(notBefore), encodeValidityTime(notAfter)]);
            var serial = crypto.getRandomValues(new Uint8Array(16));
            serial[0] &= 0x7F;
            if (serial.every(function(b) { return b === 0; })) serial[0] = 1;
            var serialInt = encodeIntegerBytes(serial);

            var algoIdParts = [encodeOID(opts.oidAlg)];
            if (!opts.isECDSA) algoIdParts.push(encodeNull());
            var algoId = encodeSequence(algoIdParts);

            var extensions = [];
            var sanExt = buildSANExtension(opts.dnsSans, opts.ipSans, opts.emailSans, opts.uriSans);
            if (sanExt) extensions.push(sanExt);
            extensions.push(encodeSequence([encodeOID('2.5.29.19'), encodeOctetString(encodeSequence([encodeBoolean(false)]))]));
            extensions.push(encodeSequence([encodeOID('2.5.29.15'), encodeOctetString(encodeBitString(new Uint8Array([0x80]), 0))]));
            extensions.push(encodeSequence([encodeOID('2.5.29.37'), encodeOctetString(encodeSequence([encodeOID('1.3.6.1.5.5.7.3.1'), encodeOID('1.3.6.1.5.5.7.3.2')]))]));
            var extSeq = encodeSequence(extensions);
            var tbsParts = [
                encodeContextTag(0, encodeInteger(2), true),
                serialInt,
                algoId,
                subject,
                validity,
                subject,
                opts.spkiBytes,
                encodeContextTag(3, extSeq, true)
            ];
            var tbs = encodeSequence(tbsParts);
            var signature = await crypto.subtle.sign(opts.sigAlg, opts.privateKey, tbs);
            var sigBytes = new Uint8Array(signature);
            if (opts.isECDSA) sigBytes = encodeECDSASignature(sigBytes, opts.curve);
            return encodeSequence([tbs, algoId, encodeBitString(sigBytes)]);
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

        function encodeBitString(bytes, unusedBits) {
            var data = new Uint8Array(bytes.length + 1);
            data[0] = unusedBits || 0;
            data.set(bytes, 1);
            return encodeTLV(0x03, data);
        }

        function encodeValidityTime(date) {
            var year = date.getUTCFullYear();
            return year >= 2050 ? encodeGeneralizedTime(date) : encodeUTCTime(date);
        }

        function encodeUTCTime(date) {
            var pad = function(n) { return String(n).padStart(2, '0'); };
            var yr = date.getUTCFullYear() % 100;
            var str = pad(yr) + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate()) +
                pad(date.getUTCHours()) + pad(date.getUTCMinutes()) + pad(date.getUTCSeconds()) + 'Z';
            return encodeTLV(0x17, stringToBytes(str));
        }

        function encodeGeneralizedTime(date) {
            var pad = function(n) { return String(n).padStart(2, '0'); };
            var str = String(date.getUTCFullYear()) + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate()) +
                pad(date.getUTCHours()) + pad(date.getUTCMinutes()) + pad(date.getUTCSeconds()) + 'Z';
            return encodeTLV(0x18, stringToBytes(str));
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

        function copyText(text, button) {
            if (!navigator.clipboard || !navigator.clipboard.writeText) {
                copyTextFallback(text, button);
                return;
            }
            navigator.clipboard.writeText(text).then(function() {
                flashCopied(button);
            }, function() {
                copyTextFallback(text, button);
            });
        }

        function copyTextFallback(text, button) {
            var textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
                flashCopied(button);
            } catch (err) {
                alert('Failed to copy to clipboard');
            }
            document.body.removeChild(textarea);
        }

        function flashCopied(button) {
            var original = button.textContent;
            button.textContent = 'Copied!';
            button.classList.add('copied');
            setTimeout(function() {
                button.textContent = original;
                button.classList.remove('copied');
            }, 1500);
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

        // Commands use POSIX-style double-quoted arguments (Git Bash, macOS, Linux).
        function escapeOpenSSLArg(value, escapeSlash, escapeComma) {
            var text = String(value);
            text = text.replace(/\\/g, function() { return '\\\\\\\\'; });
            if (escapeSlash) {
                text = text.replace(/\//g, function() { return '\\/'; });
            }
            if (escapeComma) {
                text = text.replace(/,/g, function() { return '\\,'; });
            }
            text = text.replace(/"/g, function() { return '\\"'; });
            text = text.replace(/\$/g, function() { return '\\$'; });
            text = text.replace(/`/g, function() { return '\\`'; });
            return text;
        }

        function buildSubjectArg(c, st, l, o, ou, cn) {
            var parts = [];
            if (c) parts.push('/C=' + escapeOpenSSLArg(c, true, false));
            if (st) parts.push('/ST=' + escapeOpenSSLArg(st, true, false));
            if (l) parts.push('/L=' + escapeOpenSSLArg(l, true, false));
            if (o) parts.push('/O=' + escapeOpenSSLArg(o, true, false));
            if (ou) parts.push('/OU=' + escapeOpenSSLArg(ou, true, false));
            if (cn) parts.push('/CN=' + escapeOpenSSLArg(cn, true, false));
            return parts.join('');
        }

        function buildSanList(dnsSans, ipSans, emailSans, uriSans) {
            var parts = [];
            var i;
            for (i = 0; i < dnsSans.length; i++) {
                parts.push('DNS:' + escapeOpenSSLArg(dnsSans[i], false, true));
            }
            for (i = 0; i < ipSans.length; i++) {
                parts.push('IP:' + escapeOpenSSLArg(ipSans[i], false, true));
            }
            for (i = 0; i < emailSans.length; i++) {
                parts.push('email:' + escapeOpenSSLArg(emailSans[i], false, true));
            }
            for (i = 0; i < uriSans.length; i++) {
                parts.push('URI:' + escapeOpenSSLArg(uriSans[i], false, true));
            }
            return parts.join(',');
        }

        function escapeConfigValue(value) {
            var text = String(value);
            text = text.replace(/\\/g, function() { return '\\\\'; });
            text = text.replace(/\$/g, function() { return '\\$'; });
            text = text.replace(/"/g, function() { return '\\"'; });
            text = text.replace(/`/g, function() { return '\\`'; });
            text = text.replace(/#/g, function() { return '\\#'; });
            return text;
        }

        // OpenSSL's short-form SAN list cannot contain commas, so fall back to
        // an inline config here-doc (still no config file on disk) when needed.
        function buildInlineConfig(c, st, l, o, ou, cn, dnsSans, ipSans, emailSans, uriSans) {
            var sb = '[req]\n' +
                'distinguished_name = dn\n' +
                'prompt = no\n' +
                'req_extensions = v3_req\n\n' +
                '[dn]\n';
            if (c) sb += 'C = ' + escapeConfigValue(c) + '\n';
            if (st) sb += 'ST = ' + escapeConfigValue(st) + '\n';
            if (l) sb += 'L = ' + escapeConfigValue(l) + '\n';
            if (o) sb += 'O = ' + escapeConfigValue(o) + '\n';
            if (ou) sb += 'OU = ' + escapeConfigValue(ou) + '\n';
            if (cn) sb += 'CN = ' + escapeConfigValue(cn) + '\n';
            sb += '\n[v3_req]\nsubjectAltName = @alt_names\n\n[alt_names]\n';
            var idx = 1;
            var i;
            for (i = 0; i < dnsSans.length; i++) {
                sb += 'DNS.' + idx + ' = ' + escapeConfigValue(dnsSans[i]) + '\n';
                idx++;
            }
            for (i = 0; i < ipSans.length; i++) {
                sb += 'IP.' + idx + ' = ' + escapeConfigValue(ipSans[i]) + '\n';
                idx++;
            }
            for (i = 0; i < emailSans.length; i++) {
                sb += 'email.' + idx + ' = ' + escapeConfigValue(emailSans[i]) + '\n';
                idx++;
            }
            for (i = 0; i < uriSans.length; i++) {
                sb += 'URI.' + idx + ' = ' + escapeConfigValue(uriSans[i]) + '\n';
                idx++;
            }
            return sb;
        }
    })();
