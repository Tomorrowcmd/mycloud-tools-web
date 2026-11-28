"""逐个验证 18 个「后端已实现」接口：状态码、code、data 顶层 key 是否与前端 results 一致。"""
import json
import time
import urllib.parse
import urllib.request

BASE = 'http://127.0.0.1:9020/api/v1'
UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')

CASES = [
    # (备注, method, path, params, 期望 key)
    ('ip-lookup', 'GET', '/network/ip-lookup', {'ip': '8.8.8.8', 'remote': 'true', 'self': 'false'}, ['address', 'info', 'geo']),
    ('ipv6-lookup', 'GET', '/network/ipv6-lookup', {'input': '2001:db8::1', 'prefix': 64}, ['result', 'groups', 'info']),
    ('dns-lookup', 'GET', '/network/dns-lookup', {'domain': 'example.com', 'types': 'A,AAAA,MX', 'provider': 'google'}, ['table', 'status']),
    ('domain-resolve', 'GET', '/network/domain-resolve', {'domain': 'www.wikipedia.org', 'provider': 'google', 'ipv6': 'true'}, ['ips', 'chain', 'detail']),
    ('whois-lookup', 'GET', '/network/whois-lookup', {'domain': 'example.com', 'raw': 'false'}, ['info', 'events', 'rawJson']),
    ('ping-test', 'POST', '/network/ping-test', {'target': 'https://www.baidu.com', 'count': 3, 'interval': 300, 'timeout': 3000}, ['summary', 'table', 'note']),
    ('http-header-lookup', 'GET', '/network/http-header-lookup', {'url': 'https://httpbin.org/get', 'method': 'GET', 'headers': 'Accept: application/json'}, ['summary', 'table', 'note']),
    ('user-agent-parse', 'POST', '/network/user-agent-parse', {'ua': UA, 'useCurrent': False}, ['summary', 'raw']),
    ('mac-address-lookup', 'GET', '/network/mac-address-lookup', {'mode': 'lookup', 'style': 'colon', 'input': '00:0C:29:1A:2B:3C', 'count': 5}, ['list', 'info']),
    ('port-lookup', 'GET', '/network/port-lookup', {'keyword': '80', 'range': 'all'}, ['table', 'stats']),
    ('ssl-cert-check', 'GET', '/network/ssl-cert-check', {'url': 'https://www.mozilla.org', 'timeout': 5000, 'probe': 'true'}, ['summary', 'checklist', 'note']),
    ('current-timestamp', 'GET', '/datetime/current-timestamp', {'clientMs': int(time.time() * 1000)}, ['timestamp', 'serverTime', 'offsetText', 'timezone']),
    ('holiday-lookup', 'GET', '/datetime/holiday-lookup', {'year': 2026, 'onlyStatutory': 'false'}, ['table', 'summary']),
    ('tax-calculator', 'POST', '/calc/tax-calculator', {'salary': 20000, 'insurance': 2000, 'special': 2000, 'bonus': 0, 'bonusSeparate': True}, ['summary', 'bonusDetail', 'brackets']),
    ('currency-converter', 'GET', '/calc/currency-converter', {'amount': 100, 'from': 'USD', 'to': 'CNY'}, ['result', 'info', 'table']),
    ('rsa-keygen', 'POST', '/crypto/rsa-keygen', {'modulusLength': 2048, 'usage': 'encrypt', 'hash': 'SHA-256'}, ['publicKey', 'privateKey', 'jwk', 'info']),
    ('http-status-lookup', 'GET', '/codec/http-status-lookup', {'keyword': '404'}, ['table']),
    ('mime-lookup', 'GET', '/codec/mime-lookup', {'keyword': 'png'}, ['table']),
]

ok = 0
fail = 0
for name, method, path, params, expect in CASES:
    url = BASE + path
    try:
        if method == 'GET':
            req = urllib.request.Request(url + '?' + urllib.parse.urlencode(params))
        else:
            req = urllib.request.Request(
                url, data=json.dumps(params).encode(), method='POST',
                headers={'Content-Type': 'application/json;charset=UTF-8'})
        started = time.time()
        with urllib.request.urlopen(req, timeout=90) as resp:
            body = json.loads(resp.read().decode())
            status = resp.status
        elapsed = int((time.time() - started) * 1000)
        keys = list((body.get('data') or {}).keys())
        missing = [k for k in expect if k not in keys]
        good = body.get('code') == 0 and not missing
        print(f"[{' OK ' if good else 'FAIL'}] {name:22} {method:4} {status} {elapsed:5}ms code={body.get('code')} keys={keys}")
        if not good:
            fail += 1
            if missing:
                print('        缺少 key:', missing)
            if body.get('code') != 0:
                print('        message:', body.get('message'))
        else:
            ok += 1
    except Exception as exc:
        fail += 1
        print(f"[FAIL] {name:22} {method:4} 异常: {exc}")

print(f"\n通过 {ok} / {ok + fail}，失败 {fail}")
