<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
if (array_slice($argv,1)!==['summary']) {
    fwrite(STDERR,"Usage: php report.php summary\n");
    exit(2);
}
require __DIR__.'/web/api/lab-counts.php';
try {
    $db=new PDO('mysql:host=127.0.0.1;port=3306;dbname=photosort;charset=utf8mb4',
        getenv('PHOTOSORT_DB_USER') ?: 'root', (string)getenv('PHOTOSORT_DB_PASSWORD'),
        [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $db->exec('SET TRANSACTION READ ONLY');
    $db->beginTransaction();
    $counts=labCounts($db);
    $stats=$db->query("SELECT COUNT(DISTINCT NULLIF(p.buildingFolder,'')) AS buildings,
        COUNT(DISTINCT NULLIF(p.category,'')) AS categories,
        COUNT(CASE WHEN p.confidence < 0.70 OR p.indexCode IS NULL THEN 1 END) AS flagged,
        COUNT(CASE WHEN r.status='confirmed' THEN 1 END) AS confirmed,
        COUNT(CASE WHEN r.status='rejected' THEN 1 END) AS rejected,
        COUNT(CASE WHEN r.status IS NULL THEN 1 END) AS unreviewed,
        COUNT(CASE WHEN r.status IS NULL AND (p.confidence < 0.70 OR p.indexCode IS NULL)
            THEN 1 END) AS pending
        FROM photos p LEFT JOIN reviews r ON r.dataset=p.dataset AND r.photo_id=p.id
        WHERE p.dataset='demo'")->fetch(PDO::FETCH_ASSOC);
    $db->commit();
} catch (PDOException $error) {
    fwrite(STDERR,"Cannot read photosort (SQLSTATE ".$error->getCode()."). Check XAMPP MySQL, credentials and setup-mysql.php.\n");
    exit(1);
}
echo "PhotoSort / MySQL / demo\n========================\n";
foreach ($counts as $key=>$count) printf("%-24s %d\n",ucfirst($key),$count);
echo "\nPhoto summary\n-------------\n";
$labels=['buildings'=>'Buildings','categories'=>'Categories','flagged'=>'Low score / missing code',
    'confirmed'=>'Confirmed','rejected'=>'Rejected','unreviewed'=>'All unreviewed','pending'=>'Flagged and unreviewed'];
foreach ($labels as $key=>$label) printf("%-24s %d\n",$label,$stats[$key]);
