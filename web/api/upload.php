<?php
if (!isset($db,$uid,$action)) { http_response_code(404); exit; }

require_once __DIR__.'/classifier.php';
$grouping=groupingRules($db);
if ($action==='classify') {
    $items=$body['items'] ?? null;
    if (!is_array($items) || count($items)>1000) respond(['error'=>'invalid'],422);
    respond(['items'=>array_map(fn($item)=>classifyPhoto($item,$grouping['rules']),$items)]);
}

if ((string)$uid!==($body['owner'] ?? '')) respond(['error'=>'session'],401);
$file=$_FILES['photo'] ?? null;
if (!$file || $file['error']!==UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) respond(['error'=>'size'],413);
$name=$file['name'];
$ext=strtolower(pathinfo($name,PATHINFO_EXTENSION));
$tmp=$file['tmp_name'];
$type=(new finfo(FILEINFO_MIME_TYPE))->file($tmp);
$ok=match($ext){
    'jpg','jpeg'=>$type==='image/jpeg' && @getimagesize($tmp)!==false,
    'png'=>$type==='image/png' && @getimagesize($tmp)!==false,
    'heic'=>preg_match('/^.{4}ftyp(?:heic|heix|hevc|hevx|mif1)/s',file_get_contents($tmp,false,null,0,32))
        && in_array($type,['image/heic','image/heif','application/octet-stream'],true),
    default=>false
};
if (!$ok || mb_strlen($name)>255 || preg_match('/[\x00-\x1f\/\\\\]/',$name)) respond(['error'=>'type'],422);
$info=classifyPhoto(['fileName'=>$name]+$body,$grouping['rules']);
if (isset($body['expectedFolder']) && $info['folder']!==$body['expectedFolder']) respond(['error'=>'rules'],409);
if ($info['needsCode'] || !$info['pointOk']) respond(['error'=>'invalid'],422);
$dir=dirname(realpath(__DIR__),2)."/photo-storage/demo/$uid/".$info['folder'];
if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) respond(['error'=>'storage'],500);
$db->beginTransaction();
$save=$db->prepare("INSERT INTO photos(dataset,uid,fileName,indexCode,point,category,folderPath,buildingFolder,confidence)
    VALUES('demo',?,?,?,?,?,?,?,?)");
$save->execute([$uid,$name,$info['code'],$info['point'],$info['category'],$info['folder'],$info['building'],$info['score']]);
$id=$db->lastInsertId();
recordActivity($db,$uid,'upload',$name);
$target=$dir.$id.'.'.$ext;
if (file_exists($target) || !move_uploaded_file($tmp,$target)) {
    $db->rollBack();
    respond(['error'=>'storage'],500);
}
try {
    $db->commit();
} catch (Throwable $e) {
    unlink($target);
    throw $e;
}
respond(['id'=>$id,'folder'=>$info['folder']],201);

