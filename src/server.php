<?php
// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// The whole app in one file. Upload it as index.php into an (HTTPS) folder or
// subdomain, open it in the browser, add it to the home screen. Nothing else
// is needed: no database, no other files.
//
// Routes (all from this one file):
//   ./                 the page
//   ./?a=js&v=...      script, ./?a=css&v=... style (cached for a year per version)
//   ./?a=sw            service worker (offline and updates on the phone)
//   ./?a=manifest      web app manifest
//   ./?a=icon&s=N      icons (180, 192, 512, m512 = maskable)
//   ./?a=version       {"version": "..."} for checks
//
// Self update (the owner asked for it, an exception to kit rule S13): after a
// page has been sent, at most every 10 minutes, the file asks GitHub for the
// newest release. A newer version is taken only when its SHA-256 matches the
// release's SHA256SUMS.txt; never an older one. The old file stays as
// index.php.bak. No network, no rights to write, any error: nothing changes,
// the page is served as always. To switch it off, create an empty file
// ".lauftext-noupdate" next to this one.
//
// This file is built by tools/build.php from src/. Do not edit the built copy.

define('APP_VERSION', 'dev');
define('LT_REPO', 'burnersen/LED');
define('LT_UPDATE_EVERY', 600);
define('LT_ASSET', 'index.php');

function lt_headers($type, $cache)
{
    header('Content-Type: ' . $type);
    header('Cache-Control: ' . $cache);
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header('Permissions-Policy: screen-wake-lock=(self), fullscreen=(self)');
    header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; "
        . "manifest-src 'self'; worker-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    if (lt_https()) {
        header('Strict-Transport-Security: max-age=31536000');
    }
}

function lt_https()
{
    return (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (string)$_SERVER['SERVER_PORT'] === '443');
}

function lt_versioned($text)
{
    return str_replace('{{VERSION}}', APP_VERSION, $text);
}

function lt_manifest()
{
    return json_encode(array(
        'id' => './',
        'name' => 'LED Lauftext',
        'short_name' => 'Lauftext',
        'description' => 'LED running text and night clock, full screen.',
        'start_url' => './',
        'scope' => './',
        'display' => 'fullscreen',
        'display_override' => array('fullscreen', 'standalone'),
        'orientation' => 'any',
        'background_color' => '#000000',
        'theme_color' => '#000000',
        'icons' => array(
            array('src' => './?a=icon&s=192', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'),
            array('src' => './?a=icon&s=512', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'),
            array('src' => './?a=icon&s=m512', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'),
        ),
    ), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

// Sends the answer and closes the connection, so the update check after it
// never makes anyone wait.
function lt_send($body)
{
    header('Content-Length: ' . strlen($body));
    header('Connection: close');
    if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') {
        echo $body;
    }
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } else {
        while (ob_get_level() > 0) {
            ob_end_flush();
        }
        flush();
    }
}

function lt_route()
{
    $a = isset($_GET['a']) ? (string)$_GET['a'] : '';
    $v = isset($_GET['v']) ? (string)$_GET['v'] : '';
    $forever = 'public, max-age=31536000, immutable';
    switch ($a) {
        case 'js':
            lt_headers('application/javascript; charset=utf-8', $v === APP_VERSION && APP_VERSION !== 'dev' ? $forever : 'no-cache');
            lt_send(lt_versioned(lt_asset('js')));
            return false;
        case 'css':
            lt_headers('text/css; charset=utf-8', $v === APP_VERSION && APP_VERSION !== 'dev' ? $forever : 'no-cache');
            lt_send(lt_asset('css'));
            return false;
        case 'sw':
            lt_headers('application/javascript; charset=utf-8', 'no-cache');
            header('Service-Worker-Allowed: ./');
            lt_send(lt_versioned(lt_asset('sw')));
            return false;
        case 'manifest':
            lt_headers('application/manifest+json; charset=utf-8', 'no-cache');
            lt_send(lt_manifest());
            return false;
        case 'icon':
            $s = isset($_GET['s']) ? (string)$_GET['s'] : '192';
            $data = lt_asset('icon' . (in_array($s, array('180', '192', '512', 'm512'), true) ? $s : '192'));
            lt_headers('image/png', 'public, max-age=86400');
            lt_send(base64_decode($data));
            return false;
        case 'version':
            lt_headers('application/json; charset=utf-8', 'no-store');
            lt_send(json_encode(array('version' => APP_VERSION)));
            return false;
        case '':
            lt_headers('text/html; charset=utf-8', 'no-cache');
            lt_send(lt_versioned(lt_asset('html')));
            return true;
        default:
            http_response_code(404);
            lt_headers('text/plain; charset=utf-8', 'no-store');
            lt_send("Not found\n");
            return false;
    }
}

// ---------------- self update ----------------

function lt_http_get($url, $timeout)
{
    $ua = 'lauftext-updater/' . APP_VERSION;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_CONNECTTIMEOUT => $timeout,
            CURLOPT_TIMEOUT => $timeout * 4,
            CURLOPT_USERAGENT => $ua,
            CURLOPT_HTTPHEADER => array('Accept: application/vnd.github+json, application/octet-stream, */*'),
            CURLOPT_PROTOCOLS => getenv('LT_TEST_ALLOW_HTTP') === '1' ? (CURLPROTO_HTTP | CURLPROTO_HTTPS) : CURLPROTO_HTTPS,
        ));
        $body = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($body !== false && $code === 200) ? $body : null;
    }
    if (!ini_get('allow_url_fopen')) {
        return null;
    }
    $ctx = stream_context_create(array('http' => array(
        'method' => 'GET',
        'timeout' => $timeout * 4,
        'follow_location' => 1,
        'max_redirects' => 5,
        'header' => "User-Agent: $ua\r\nAccept: application/vnd.github+json, application/octet-stream, */*\r\n",
        'ignore_errors' => true,
    )));
    $body = @file_get_contents($url, false, $ctx); // @: a failed request is a normal case here, handled below
    if ($body === false || !isset($http_response_header)) {
        return null;
    }
    $last = '';
    foreach ($http_response_header as $h) {
        if (stripos($h, 'HTTP/') === 0) {
            $last = $h;
        }
    }
    return preg_match('#^HTTP/\S+\s+200\b#', $last) ? $body : null;
}

// Returns what happened, for the state file and the tests.
function lt_check_update($api, $self)
{
    $rel = lt_http_get($api, 5);
    if ($rel === null) {
        return 'no answer from GitHub';
    }
    $j = json_decode($rel, true);
    if (!is_array($j) || empty($j['tag_name']) || !empty($j['draft']) || !empty($j['prerelease'])) {
        return 'no usable release';
    }
    $new = ltrim((string)$j['tag_name'], 'v');
    if (!preg_match('/^\d+\.\d+\.\d+$/', $new)) {
        return 'not a version: ' . $new;
    }
    if (version_compare($new, APP_VERSION, '<=')) {
        return 'newest already (' . APP_VERSION . ')';
    }
    $urls = array();
    foreach ((isset($j['assets']) && is_array($j['assets'])) ? $j['assets'] : array() as $as) {
        if (isset($as['name'], $as['browser_download_url'])) {
            $urls[$as['name']] = (string)$as['browser_download_url'];
        }
    }
    if (empty($urls[LT_ASSET]) || empty($urls['SHA256SUMS.txt'])) {
        return 'release ' . $new . ' has no ' . LT_ASSET . ' or SHA256SUMS.txt';
    }
    $sums = lt_http_get($urls['SHA256SUMS.txt'], 5);
    $file = lt_http_get($urls[LT_ASSET], 5);
    if ($sums === null || $file === null) {
        return 'download of ' . $new . ' failed';
    }
    $want = null;
    foreach (preg_split('/\r?\n/', $sums) as $line) {
        if (preg_match('/^([0-9a-f]{64})\s+\*?' . preg_quote(LT_ASSET, '/') . '$/i', trim($line), $m)) {
            $want = strtolower($m[1]);
        }
    }
    if ($want === null || !hash_equals($want, hash('sha256', $file))) {
        return 'checksum of ' . $new . ' does not match, nothing replaced';
    }
    if (strpos($file, '<?php') !== 0 || strpos($file, "define('APP_VERSION', '" . $new . "')") === false) {
        return 'file of ' . $new . ' does not look right, nothing replaced';
    }
    $dir = dirname($self);
    if (!is_writable($dir) || !is_writable($self)) {
        return 'no right to write ' . $self;
    }
    $tmp = $dir . '/.index.php.new-' . bin2hex(random_bytes(6));
    if (@file_put_contents($tmp, $file, LOCK_EX) !== strlen($file)) { // @: a full disk is reported below
        @unlink($tmp);
        return 'could not write the new file';
    }
    @chmod($tmp, fileperms($self) & 0777);
    @copy($self, $self . '.bak');
    if (!@rename($tmp, $self)) {
        @unlink($tmp);
        return 'could not replace the file';
    }
    if (function_exists('opcache_invalidate')) {
        @opcache_invalidate($self, true);
    }
    return 'updated ' . APP_VERSION . ' -> ' . $new;
}

function lt_maybe_update()
{
    if (APP_VERSION === 'dev' || file_exists(__DIR__ . '/.lauftext-noupdate')) {
        return;
    }
    $stateFile = __DIR__ . '/.lauftext-update.json';
    $fh = @fopen($stateFile, 'c+'); // @: no right to write means no updates, never an error page
    if (!$fh) {
        return;
    }
    try {
        if (!flock($fh, LOCK_EX | LOCK_NB)) {
            return; // another call is checking right now
        }
        $state = json_decode((string)stream_get_contents($fh), true);
        $last = is_array($state) && isset($state['checked']) ? (int)$state['checked'] : 0;
        if (time() - $last < LT_UPDATE_EVERY) {
            return;
        }
        $write = function ($result) use ($fh) {
            ftruncate($fh, 0);
            rewind($fh);
            fwrite($fh, json_encode(array('checked' => time(), 'version' => APP_VERSION, 'result' => $result)));
            fflush($fh);
        };
        $write('checking');
        @set_time_limit(60);
        // LT_UPDATE_API only for the tests (an environment variable, never from a request).
        $api = getenv('LT_UPDATE_API') ?: 'https://api.github.com/repos/' . LT_REPO . '/releases/latest';
        $write(lt_check_update($api, __FILE__));
    } catch (Throwable $e) {
        // Any error: leave everything as it is. The page has been sent already.
    } finally {
        flock($fh, LOCK_UN);
        fclose($fh);
    }
}

// ---------------- the files of the app ----------------

function lt_asset($key)
{
    switch ($key) {
        case 'html':
            return <<<'LT_ASSET_END'
{{HTML}}
LT_ASSET_END;
        case 'css':
            return <<<'LT_ASSET_END'
{{CSS}}
LT_ASSET_END;
        case 'js':
            return <<<'LT_ASSET_END'
{{JS}}
LT_ASSET_END;
        case 'sw':
            return <<<'LT_ASSET_END'
{{SW}}
LT_ASSET_END;
        case 'icon180':
            return '{{ICON180}}';
        case 'icon192':
            return '{{ICON192}}';
        case 'icon512':
            return '{{ICON512}}';
        case 'iconm512':
            return '{{ICONM512}}';
    }
    return '';
}

if (PHP_SAPI !== 'cli' || getenv('LT_SERVE') === '1') {
    if (lt_route()) {
        lt_maybe_update();
    }
}
