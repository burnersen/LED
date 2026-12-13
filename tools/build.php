<?php
// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Packs src/ and assets/ into the one file the user uploads:
//
//   php tools/build.php [version] [out dir]     default: dev, dist/
//
// Writes <out>/index.php and <out>/SHA256SUMS.txt. The version is written
// into the copy only (07, B1, B14); src/server.php keeps 'dev'.

$root = dirname(__DIR__);
$version = isset($argv[1]) ? $argv[1] : 'dev';
$out = isset($argv[2]) ? $argv[2] : $root . '/dist';
if ($version !== 'dev' && !preg_match('/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/', $version)) {
    fwrite(STDERR, "build: not a version: $version (expected 1.2.3)\n");
    exit(2);
}

$jsFiles = array('core.js', 'styles.js', 'styles2.js', 'render.js', 'clock.js', 'clock2.js', 'i18n.js', 'ui.js');
$js = '';
foreach ($jsFiles as $f) {
    $js .= "// ---- $f ----\n" . file_get_contents("$root/src/js/$f") . "\n";
}
$parts = array(
    '{{HTML}}' => file_get_contents("$root/src/index.html"),
    '{{CSS}}' => file_get_contents("$root/src/app.css"),
    '{{JS}}' => $js,
    '{{SW}}' => file_get_contents("$root/src/sw.js"),
);
foreach ($parts as $k => $v) {
    if (preg_match('/^\s*LT_ASSET_END/m', $v)) {
        fwrite(STDERR, "build: $k contains the end marker LT_ASSET_END\n");
        exit(1);
    }
    $parts[$k] = rtrim($v, "\n");
}
foreach (array('180', '192', '512', 'm512') as $s) {
    $parts['{{ICON' . strtoupper($s) . '}}'] = base64_encode(file_get_contents("$root/assets/icon$s.png"));
}

$tpl = file_get_contents("$root/src/server.php");
$n = 0;
$tpl = str_replace("define('APP_VERSION', 'dev');", "define('APP_VERSION', '" . $version . "');", $tpl, $n);
if ($n !== 1) {
    fwrite(STDERR, "build: the version line was not found in src/server.php\n");
    exit(1);
}
// One pass with strtr, so a placeholder inside a file is never replaced again.
$built = strtr($tpl, $parts);
$built = str_replace("// This file is built by tools/build.php from src/. Do not edit the built copy.", "// Built by tools/build.php, version $version. The sources are on GitHub.", $built);

if (!is_dir($out) && !mkdir($out, 0755, true)) {
    fwrite(STDERR, "build: cannot create $out\n");
    exit(1);
}
file_put_contents("$out/index.php", $built);
file_put_contents("$out/SHA256SUMS.txt", hash('sha256', $built) . "  index.php\n");
printf("build: %s/index.php, version %s, %d KB\n", $out, $version, (int)ceil(strlen($built) / 1024));
