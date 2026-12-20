<?php
// Run only from the command line. Credentials stay outside the public web folder.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
try {
    $db = new PDO(
        'mysql:host=127.0.0.1;port=3306;charset=utf8mb4',
        getenv('PHOTOSORT_DB_USER') ?: 'root',
        (string) getenv('PHOTOSORT_DB_PASSWORD'),
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    $db->exec('CREATE DATABASE IF NOT EXISTS photosort CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    $db->exec('USE photosort');
    $keyPath=__DIR__.'/.photosort-key';
    if (!file_exists($keyPath)) {
        $file=fopen($keyPath,'xb');
        if (!$file || fwrite($file,random_bytes(32))!==32) throw new RuntimeException('Cannot create application key');
        fclose($file);
    }
    $db->exec("CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        dataset VARCHAR(32) NOT NULL, firstName VARCHAR(80) NOT NULL,
        lastName VARCHAR(80) NOT NULL, email VARCHAR(254) NOT NULL,
        role ENUM('admin','member','viewer') NOT NULL DEFAULT 'member',
        passwordHash VARCHAR(255) NOT NULL, UNIQUE(dataset,email)
    )");
    if (!$db->query("SHOW COLUMNS FROM users LIKE 'department'")->fetch()) {
        $db->exec("ALTER TABLE users ADD COLUMN department VARCHAR(100) NOT NULL DEFAULT ''");
    }
    $db->exec("CREATE TABLE IF NOT EXISTS audit (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, dataset VARCHAR(32) NOT NULL,
        uid INT UNSIGNED NOT NULL, action VARCHAR(48) NOT NULL, target VARCHAR(100) NOT NULL,
        previousValue TEXT, newValue TEXT, ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX(dataset,ts), FOREIGN KEY(uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS grouping_rules (
        dataset VARCHAR(32) PRIMARY KEY, rules TEXT NOT NULL, revision INT UNSIGNED NOT NULL DEFAULT 0
    )");
    require_once __DIR__.'/web/api/classifier.php';
    $db->prepare("INSERT IGNORE INTO grouping_rules(dataset,rules) VALUES('demo',?)")
        ->execute([json_encode(DEFAULT_GROUPING)]);
    $db->exec("CREATE TABLE IF NOT EXISTS account_settings (
        dataset VARCHAR(32) NOT NULL, uid INT UNSIGNED NOT NULL,
        mfa TEXT, lastStep BIGINT DEFAULT NULL, botUrl TEXT, botKey TEXT,
        credential VARBINARY(1024), publicKey TEXT, counter BIGINT DEFAULT NULL,
        PRIMARY KEY(dataset,uid), UNIQUE(credential), FOREIGN KEY(uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS devices (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, dataset VARCHAR(32) NOT NULL, uid INT UNSIGNED NOT NULL,
        token CHAR(64) NOT NULL UNIQUE, label VARCHAR(80) NOT NULL, expires BIGINT NOT NULL,
        INDEX(dataset,uid), FOREIGN KEY(uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS onboarding (
        dataset VARCHAR(32) NOT NULL, uid INT UNSIGNED NOT NULL,
        completedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY(dataset,uid),
        FOREIGN KEY (uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS logins (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        dataset VARCHAR(32) NOT NULL, uid INT UNSIGNED NOT NULL,
        method VARCHAR(24) NOT NULL, success BOOLEAN NOT NULL,
        ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX(dataset,uid,ts)
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS activity (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        dataset VARCHAR(32) NOT NULL, uid INT UNSIGNED NOT NULL,
        type VARCHAR(40) NOT NULL, detail VARCHAR(512) NOT NULL DEFAULT '',
        ts TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX(dataset,uid,ts), FOREIGN KEY (uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS photos (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, dataset VARCHAR(32) NOT NULL,
        uid INT UNSIGNED NOT NULL, fileName VARCHAR(255) NOT NULL,
        indexCode VARCHAR(180), point VARCHAR(100), category VARCHAR(32),
        folderPath VARCHAR(512), buildingFolder VARCHAR(100), confidence DECIMAL(4,3) NOT NULL,
        uploadedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        seedKey VARCHAR(32), UNIQUE(dataset,uid,seedKey), INDEX(dataset,uid,uploadedAt),
        FOREIGN KEY (uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS reviews (
        dataset VARCHAR(32) NOT NULL, photo_id INT UNSIGNED NOT NULL,
        status ENUM('confirmed','rejected') NOT NULL,
        PRIMARY KEY(dataset,photo_id), FOREIGN KEY(photo_id) REFERENCES photos(id) ON DELETE CASCADE
    )");
    $db->exec("CREATE TABLE IF NOT EXISTS photo_seeds (
        dataset VARCHAR(32) NOT NULL, uid INT UNSIGNED NOT NULL,
        PRIMARY KEY(dataset,uid), FOREIGN KEY (uid) REFERENCES users(id) ON DELETE CASCADE
    )");
    $samples = [
        ['graphic','002-026-CR33-Graphic.jpg','002-026-CR33',null,'Graphic','O02/Graphic/','O02',0.98],
        ['iviva','002-026-CR33-IVIVA.jpg','002-026-CR33',null,'IVIVA','O02/IVIVA/Floor 26/CR33/','O02',0.99],
        ['onsite','002-008-CR04-Onsite.jpg','002-008-CR04',null,'Onsite','O02/Work site/','O02',0.93],
        ['relay','CUP-002-0007-EE-CENL-CONUNT-001 Relay 6.jpg','CUP-002-0007-EE-CENL-CONUNT-001','Relay 6','Onsite','ABB CUB/CUP-002-0007-EE-CENL-CONUNT-001/Relay 6/','ABB CUB',0.91],
        ['unknown','unknown.jpg',null,null,null,null,null,0.4]
    ];
    $photo=$db->prepare("INSERT INTO photos(dataset,uid,seedKey,fileName,indexCode,point,category,folderPath,buildingFolder,confidence,uploadedAt)
        SELECT 'demo',id,?,?,?,?,?,?,?,?,TIMESTAMPADD(MINUTE,?,NOW()) FROM users WHERE dataset='demo' AND email=?
        ON DUPLICATE KEY UPDATE seedKey=VALUES(seedKey)");
    $seed = $db->prepare("INSERT INTO users(dataset,firstName,lastName,email,role,passwordHash)
        VALUES ('demo',?,'Demo',?,?,?) ON DUPLICATE KEY UPDATE id=id");
    $mark=$db->prepare("INSERT IGNORE INTO photo_seeds(dataset,uid) SELECT dataset,id FROM users WHERE dataset='demo' AND email=?");
    $db->exec("CREATE TABLE IF NOT EXISTS setup_history (
        dataset VARCHAR(32) NOT NULL, step VARCHAR(64) NOT NULL, PRIMARY KEY(dataset,step)
    )");
    $db->beginTransaction();
    $firstRun=$db->exec("INSERT IGNORE INTO setup_history(dataset,step) VALUES('demo','initial_accounts')");
    foreach (['admin','member'] as $role) {
        if ($firstRun) $seed->execute([ucfirst($role), $role.'@example.test', $role, password_hash('PhotoSort!26', PASSWORD_DEFAULT)]);
        $mark->execute([$role.'@example.test']);
        if ($mark->rowCount()) {
            foreach ($samples as $i=>$sample) {
                $photo->execute([...$sample,($i-5)*9,$role.'@example.test']);
            }
        }
    }
    $db->commit();
    echo 'Connected to ', $db->query('SELECT DATABASE()')->fetchColumn(), PHP_EOL;
} catch (PDOException $error) {
    fwrite(STDERR, "Check XAMPP MySQL, port 3306, PHOTOSORT_DB_USER and PHOTOSORT_DB_PASSWORD.\n");
    exit(1);
}
