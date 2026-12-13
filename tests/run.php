<?php
// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Tests of the built file without anything to install (06, T13):
//
//   php tests/run.php
//
// Builds the app, starts it with php -S on 127.0.0.1 and checks every route
// and header like a browser would. Then the self update against a fake
// GitHub (also php -S): newer release taken, wrong checksum refused, older
// release ignored, no network ignored, checks at most every 10 minutes.

$root = dirname(__DIR__);
$fails = 0;
$checks = 0;

function check($ok, $what)
{
    global $fails, $checks;
    $checks++;
    if ($ok) {
        echo "  ok   $what\n";
    } else {
        $fails++;
        echo "  FAIL $what\n";
    }
}

function tmpdir($name)
{
    $d = sys_get_temp_dir() . '/lt-test-' . $name . '-' . bin2hex(random_bytes(4));
    mkdir($d, 0777, true);
    return $d;
}

function freePort()
{
    $s = stream_socket_server('tcp://127.0.0.1:0');
    $name = stream_socket_get_name($s, false);
    fclose($s);
    return (int)substr($name, strrpos($name, ':') + 1);
}

// Starts php -S; returns [process, port]. $env adds environment variables.
function serve($docroot, $router, $env)
{
    $port = freePort();
    $cmd = array(PHP_BINARY, '-S', '127.0.0.1:' . $port, '-t', $docroot);
    if ($router !== null) {
        $cmd[] = $router;
    }
    $envAll = array_merge(getenv(), $env);
    $p = proc_open(implode(' ', array_map('escapeshellarg', $cmd)), array(array('pipe', 'r'), array('file', '/dev/null', 'w'), array('file', '/dev/null', 'w')), $pipes, $docroot, $envAll);
    for ($i = 0; $i < 50; $i++) {
        $c = @fsockopen('127.0.0.1', $port, $en, $es, 0.1); // @: refused until the server is up
        if ($c) {
            fclose($c);
            break;
        }
        usleep(100000);
    }
    return array($p, $port);
}

function stop($srv)
{
    proc_terminate($srv[0]);
    proc_close($srv[0]);
}

// GET or HEAD; returns [status, headers (lower case names), body].
function req($port, $path, $method = 'GET')
{
    $ctx = stream_context_create(array('http' => array('method' => $method, 'ignore_errors' => true, 'timeout' => 10)));
    $body = @file_get_contents('http://127.0.0.1:' . $port . $path, false, $ctx); // @: status is checked below
    $status = 0;
    $h = array();
    foreach (isset($http_response_header) ? $http_response_header : array() as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d+)#', $line, $m)) {
            $status = (int)$m[1];
        } elseif (strpos($line, ':') !== false) {
            list($k, $v) = explode(':', $line, 2);
            $h[strtolower(trim($k))] = trim($v);
        }
    }
    return array($status, $h, $body === false ? '' : $body);
}

function build($version, $out)
{
    global $root;
    exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($root . '/tools/build.php') . ' ' . escapeshellarg($version) . ' ' . escapeshellarg($out) . ' 2>&1', $o, $code);
    return $code === 0;
}

// ------------------------------------------------------------------
echo "build\n";
$d1 = tmpdir('app');
check(build('1.0.0', $d1), 'build 1.0.0');
$file = file_get_contents("$d1/index.php");
check(strpos($file, "define('APP_VERSION', '1.0.0');") !== false, 'version is written into the copy');
check(strpos(file_get_contents("$root/src/server.php"), "define('APP_VERSION', 'dev');") !== false, 'the source keeps dev');
check(strpos($file, '{{JS}}') === false && strpos($file, '{{HTML}}') === false && strpos($file, '{{ICON') === false, 'every placeholder is filled');
exec(escapeshellarg(PHP_BINARY) . ' -l ' . escapeshellarg("$d1/index.php"), $lint, $lintCode);
check($lintCode === 0, 'php -l of the built file');
$sums = file_get_contents("$d1/SHA256SUMS.txt");
check(trim($sums) === hash('sha256', $file) . '  index.php', 'SHA256SUMS.txt matches');
check(!build('not-a-version', tmpdir('bad')), 'build refuses a wrong version');

// ------------------------------------------------------------------
echo "routes\n";
touch("$d1/.lauftext-noupdate"); // no update checks while testing the routes
$srv = serve($d1, "$d1/index.php", array());
$port = $srv[1];

list($st, $h, $b) = req($port, '/');
check($st === 200, 'page answers 200');
check(strpos($h['content-type'], 'text/html') === 0, 'page is HTML');
check(strpos($b, '{{VERSION}}') === false && strpos($b, 'data-version="1.0.0"') !== false, 'page carries the version');
check(strpos($b, './?a=js&amp;v=1.0.0') !== false && strpos($b, './?a=css&amp;v=1.0.0') !== false, 'page links script and style of this version');
check(preg_match('/<script>(?!<\/script>)|\sstyle="|\son[a-z]+="/', $b) === 0, 'no inline script or style in the page');
$csp = isset($h['content-security-policy']) ? $h['content-security-policy'] : '';
check($csp !== '' && strpos($csp, "unsafe") === false && strpos($csp, "script-src 'self'") !== false && strpos($csp, "default-src 'none'") !== false, 'strict CSP');
check(isset($h['x-content-type-options']) && $h['x-content-type-options'] === 'nosniff', 'nosniff');
check(isset($h['x-frame-options']) && $h['x-frame-options'] === 'DENY', 'no framing');
check(isset($h['referrer-policy']) && $h['referrer-policy'] === 'no-referrer', 'no referrer');
check(isset($h['cache-control']) && $h['cache-control'] === 'no-cache', 'page is always asked fresh (updates on every start)');
check(strpos($b, 'apple-mobile-web-app-capable') !== false && strpos($b, 'black-translucent') !== false && strpos($b, 'viewport-fit=cover') !== false, 'iPhone home screen app tags');

list($st, $h, $b) = req($port, '/?a=js&v=1.0.0');
check($st === 200 && strpos($h['content-type'], 'javascript') !== false, 'script answers');
check(strpos($h['cache-control'], 'immutable') !== false, 'script of this version is cached for long');
check(strpos($b, 'LT.Renderer') !== false && strpos($b, 'LT.drawClock') !== false && strpos($b, 'LT.app') !== false, 'script holds all parts');
list($st, $h) = req($port, '/?a=js&v=0.9.0');
check($h['cache-control'] === 'no-cache', 'script of another version is not cached for long');

list($st, $h, $b) = req($port, '/?a=css&v=1.0.0');
check($st === 200 && strpos($h['content-type'], 'text/css') === 0 && strpos($b, '#stage') !== false, 'style answers');

list($st, $h, $b) = req($port, '/?a=sw');
check($st === 200 && strpos($h['content-type'], 'javascript') !== false, 'service worker answers');
check(strpos($b, "const VERSION = '1.0.0'") !== false, 'service worker carries the version (new cache per version)');
check($h['cache-control'] === 'no-cache', 'service worker is always asked fresh');

list($st, $h, $b) = req($port, '/?a=manifest');
$m = json_decode($b, true);
check($st === 200 && is_array($m), 'manifest is JSON');
check($m['display'] === 'fullscreen' && $m['start_url'] === './' && $m['background_color'] === '#000000', 'manifest: full screen, black');
check(count($m['icons']) === 3, 'manifest lists three icons');

foreach (array('180' => 180, '192' => 192, '512' => 512, 'm512' => 512) as $s => $px) {
    list($st, $h, $b) = req($port, '/?a=icon&s=' . $s);
    $info = @getimagesizefromstring($b); // @: a broken image is the failure we look for
    check($st === 200 && $h['content-type'] === 'image/png' && $info && $info[0] === $px && $info[1] === $px, "icon $s is a {$px}px PNG");
}
list($st, $h, $b) = req($port, '/?a=icon&s=../../etc/passwd');
check($st === 200 && strpos($b, "\x89PNG") === 0, 'icon size outside the list gives the default icon');

list($st, $h, $b) = req($port, '/?a=version');
check($st === 200 && json_decode($b, true) === array('version' => '1.0.0'), 'version route');
list($st) = req($port, '/?a=nothing');
check($st === 404, 'unknown route is 404');
list($st, $h, $b) = req($port, '/', 'HEAD');
check($st === 200 && $b === '', 'HEAD without a body');
stop($srv);

// ------------------------------------------------------------------
echo "self update\n";
// A fake GitHub: releases/latest and the files, from a folder with control files.
$gh = tmpdir('github');
$ghPort = freePort();
$router = $gh . '/router.php';
file_put_contents($router, '<?php
$dir = __DIR__;
$p = parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH);
if ($p === "/latest") {
    if (file_exists("$dir/down")) { http_response_code(503); exit; }
    header("Content-Type: application/json");
    readfile("$dir/latest.json");
    exit;
}
if (strpos($p, "/dl/") === 0) {
    $f = $dir . "/files/" . basename($p);
    if (is_file($f)) { header("Content-Type: application/octet-stream"); readfile($f); exit; }
}
http_response_code(404);
');
mkdir("$gh/files");
$ghSrv = serve($gh, $router, array());
$ghPort = $ghSrv[1];
$api = 'http://127.0.0.1:' . $ghPort . '/latest';

function release($gh, $port, $version, $badSum)
{
    $b = tmpdir('rel');
    build($version, $b);
    copy("$b/index.php", "$gh/files/index.php");
    $sum = $badSum ? str_repeat('0', 64) . "  index.php\n" : file_get_contents("$b/SHA256SUMS.txt");
    file_put_contents("$gh/files/SHA256SUMS.txt", $sum);
    file_put_contents("$gh/latest.json", json_encode(array(
        'tag_name' => 'v' . $version, 'draft' => false, 'prerelease' => false,
        'assets' => array(
            array('name' => 'index.php', 'browser_download_url' => "http://127.0.0.1:$port/dl/index.php"),
            array('name' => 'SHA256SUMS.txt', 'browser_download_url' => "http://127.0.0.1:$port/dl/SHA256SUMS.txt"),
        ),
    )));
    return hash('sha256', file_get_contents("$b/index.php"));
}

// Runs lt_check_update of an installed copy in its own process.
function checkUpdate($installed, $api)
{
    $code = 'include $argv[1]; echo lt_check_update($argv[2], $argv[1]);';
    $cmd = 'LT_TEST_ALLOW_HTTP=1 ' . escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg($code) . ' ' . escapeshellarg($installed) . ' ' . escapeshellarg($api);
    return trim((string)shell_exec($cmd));
}

$site = tmpdir('site');
copy("$d1/index.php", "$site/index.php");
$old = hash_file('sha256', "$site/index.php");

release($gh, $ghPort, '1.0.1', true);
$r = checkUpdate("$site/index.php", $api);
check(strpos($r, 'does not match') !== false && hash_file('sha256', "$site/index.php") === $old, 'wrong checksum: nothing replaced (' . $r . ')');

release($gh, $ghPort, '0.9.0', false);
$r = checkUpdate("$site/index.php", $api);
check(strpos($r, 'newest already') === 0 && hash_file('sha256', "$site/index.php") === $old, 'older release: nothing replaced (' . $r . ')');

touch("$gh/down");
$r = checkUpdate("$site/index.php", $api);
check($r === 'no answer from GitHub' && hash_file('sha256', "$site/index.php") === $old, 'no network: nothing replaced, no error');
unlink("$gh/down");

$want = release($gh, $ghPort, '1.0.1', false);
$r = checkUpdate("$site/index.php", $api);
check($r === 'updated 1.0.0 -> 1.0.1', 'newer release is taken (' . $r . ')');
check(hash_file('sha256', "$site/index.php") === $want, 'the new file is exactly the release file');
check(is_file("$site/index.php.bak") && hash_file('sha256', "$site/index.php.bak") === $old, 'the old file is kept as index.php.bak');

// End to end: a page call triggers the check after the answer; once only per 10 minutes.
$site2 = tmpdir('site2');
copy("$d1/index.php", "$site2/index.php");
$srv = serve($site2, "$site2/index.php", array('LT_UPDATE_API' => $api, 'LT_TEST_ALLOW_HTTP' => '1'));
list($st, $h, $b) = req($srv[1], '/');
check($st === 200 && strpos($b, 'data-version="1.0.0"') !== false, 'page is served first, by the old version');
$done = false;
for ($i = 0; $i < 50 && !$done; $i++) {
    usleep(100000);
    clearstatcache();
    $done = hash_file('sha256', "$site2/index.php") === $want;
}
check($done, 'a page call updates the file in the background');
$state = json_decode((string)@file_get_contents("$site2/.lauftext-update.json"), true);
check(is_array($state) && $state['result'] === 'updated 1.0.0 -> 1.0.1', 'state file tells what happened');
list($st, $h, $b) = req($srv[1], '/');
check(strpos($b, 'data-version="1.0.1"') !== false, 'the next call is served by the new version');
release($gh, $ghPort, '1.0.2', false);
req($srv[1], '/');
usleep(800000);
clearstatcache();
check(strpos(file_get_contents("$site2/index.php"), "'1.0.1'") !== false, 'no second check within 10 minutes');
stop($srv);

$site3 = tmpdir('site3');
copy("$d1/index.php", "$site3/index.php");
touch("$site3/.lauftext-noupdate");
$srv = serve($site3, "$site3/index.php", array('LT_UPDATE_API' => $api, 'LT_TEST_ALLOW_HTTP' => '1'));
req($srv[1], '/');
usleep(800000);
check(!file_exists("$site3/.lauftext-update.json") && hash_file('sha256', "$site3/index.php") === $old, '.lauftext-noupdate switches the update off');
stop($srv);
stop($ghSrv);

echo "\n$checks checks, $fails failed\n";
exit($fails ? 1 : 0);
