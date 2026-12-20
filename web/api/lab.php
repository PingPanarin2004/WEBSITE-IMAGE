<?php
if (!isset($db,$lab) || !$lab) { http_response_code(404); exit; }

// Only these statements can run. The client selects a key, never supplies SQL.
$queries=[
    'photos'=>"SELECT id, fileName, category, buildingFolder, confidence, indexCode,
       point, folderPath, uid, uploadedAt
FROM photos WHERE dataset = 'demo'
ORDER BY uploadedAt DESC, id DESC",
    'groups'=>"SELECT buildingFolder, category, COUNT(*) AS photos
FROM photos WHERE dataset = 'demo'
GROUP BY buildingFolder, category
ORDER BY buildingFolder, category",
    'low'=>"SELECT id, fileName, confidence, indexCode, category, folderPath
FROM photos WHERE dataset = 'demo'
  AND (confidence < 0.70 OR indexCode IS NULL)
ORDER BY confidence, id",
    'users'=>"SELECT u.id, u.firstName, u.lastName, u.email, u.role, COUNT(p.id) AS photos
FROM users u LEFT JOIN photos p ON p.uid = u.id AND p.dataset = u.dataset
WHERE u.dataset = 'demo'
GROUP BY u.id, u.firstName, u.lastName, u.email, u.role ORDER BY u.id",
    'activity'=>"SELECT type, COUNT(*) AS events
FROM activity WHERE dataset = 'demo'
GROUP BY type ORDER BY events DESC, type",
    'reviews'=>"SELECT p.id, p.fileName, p.confidence, r.status, p.indexCode, p.folderPath
FROM photos p LEFT JOIN reviews r ON r.photo_id = p.id AND r.dataset = p.dataset
WHERE p.dataset = 'demo'
ORDER BY p.confidence, p.id"
];
$key=$action==='review'?'reviews':($body['query']??'photos');
if (!is_string($key) || !isset($queries[$key])) respond(['error'=>'query'],400);
$db->beginTransaction();
if ($action==='review') {
    $id=$body['photo_id']??0;
    $status=$body['status']??'';
    if (!is_int($id) || !in_array($status,['confirmed','rejected'],true)) respond(['error'=>'invalid'],422);
    if (!runSql($db,"SELECT id FROM photos WHERE dataset='demo' AND id=? FOR UPDATE",$id)->fetchColumn())
        respond(['error'=>'missing'],404);
    $previous=runSql($db,"SELECT status FROM reviews WHERE dataset='demo' AND photo_id=?",$id)->fetchColumn();
    if ($previous!==$status) {
        runSql($db,"INSERT INTO reviews(dataset,photo_id,status) VALUES('demo',?,?)
            ON DUPLICATE KEY UPDATE status=VALUES(status)",$id,$status);
        auditChange($db,$uid,'review',"photo-$id",(string)$previous,$status);
    }
}
require_once __DIR__.'/lab-counts.php';
$counts=labCounts($db);
$result=$db->query($queries[$key]);
$columns=[];
for($i=0;$i<$result->columnCount();$i++) $columns[]=$result->getColumnMeta($i)['name'];
$rows=$result->fetchAll(PDO::FETCH_ASSOC);
$db->commit();
respond(['counts'=>$counts,'items'=>array_sum($counts),'sql'=>$queries[$key],'columns'=>$columns,'rows'=>$rows]);
