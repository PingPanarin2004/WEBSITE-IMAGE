<?php
if (!isset($db,$uid,$action)) { http_response_code(404); exit; }
require_once __DIR__.'/classifier.php';

function photoFile(array $row): string {
    $root=dirname(realpath(__DIR__),2);
    if ($row['seedKey']!==null) {
        if (!in_array($row['seedKey'],['graphic','iviva','relay','onsite','unknown'],true)) throw new Exception();
        return $root.'/samples/'.$row['seedKey'].'.jpg';
    }
    $ext=strtolower(pathinfo($row['fileName'],PATHINFO_EXTENSION));
    $folder=$row['folderPath'];
    if (!in_array($ext,['jpg','jpeg','png','heic'],true) || !preg_match('~^[\pL\pM0-9 _/-]+/$~uD',$folder)) throw new Exception();
    return $root.'/photo-storage/demo/'.$row['uid'].'/'.$folder.$row['id'].'.'.$ext;
}

if ($action==='photoZip' || $action==='adminZip') {
    $all=$action==='adminZip';
    if ($all && ($_SESSION['user']['role']??'')!=='admin') respond(['error'=>'permission'],403);
    $ids=$body['ids'] ?? [];
    if (!$all && (!is_array($ids) || !$ids)) respond(['error'=>'empty'],422);
    $wanted=$all?[]:array_fill_keys($ids,true);
    $query=$db->prepare("SELECT * FROM photos WHERE dataset='demo'".($all?'':' AND uid=?')." ORDER BY id");
    $query->execute($all?[]:[$uid]);
    $entries=$used=[];
    while ($row=$query->fetch(PDO::FETCH_ASSOC)) {
        if (!$all && !isset($wanted[$row['id']])) continue;
        $file=photoFile($row);
        if (!is_file($file)) respond(['error'=>'missing'],404);
        $folder=$row['folderPath'] ?: 'Needs review/';
        if ($all) $folder='user-'.$row['uid'].'/'.$folder;
        $name=preg_replace('~[<>:"/\\\\|?*\x00-\x1f]~','_',$row['fileName']);
        $entry=$folder.$name;
        for ($n=2;isset($used[mb_strtolower($entry)]);$n++) {
            $entry=$folder.pathinfo($name,PATHINFO_FILENAME)." ($n).".pathinfo($name,PATHINFO_EXTENSION);
        }
        $used[mb_strtolower($entry)]=true;
        $entries[$entry]=$file;
    }
    if (!$entries || (!$all && count($entries)!==count($wanted))) respond(['error'=>'missing'],404);
    $tmp=sys_get_temp_dir().'/photosort-'.bin2hex(random_bytes(12)).'.zip';
    register_shutdown_function(static function() use ($tmp){if(is_file($tmp)) unlink($tmp);});
    $archive=new PharData($tmp);
    $archive->buildFromIterator(new ArrayIterator($entries));
    unset($archive);
    if ($all) auditChange($db,$uid,'backupZip','photos','',(string)count($entries));
    else recordActivity($db,$uid,'zip',(string)count($entries));
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="PhotoSort.zip"');
    header('Content-Length: '.filesize($tmp));
    readfile($tmp);
    exit;
}

$edit=$action!=='photo';
if ($edit) $db->beginTransaction();
$query=$db->prepare("SELECT * FROM photos WHERE dataset='demo' AND uid=? AND id=?".($edit?' FOR UPDATE':''));
$query->execute([$uid,(int)($body['id'] ?? 0)]);
$row=$query->fetch(PDO::FETCH_ASSOC);
if (!$row) respond(['error'=>'missing'],404);
$source=photoFile($row);
if ($action==='photo') {
    if (!is_file($source)) respond(['error'=>'missing'],404);
    $mime=match(pathinfo($source,PATHINFO_EXTENSION)){'png'=>'image/png','heic'=>'image/heic',default=>'image/jpeg'};
    header('Content-Type: '.$mime);
    header('X-Content-Type-Options: nosniff');
    header('Content-Length: '.filesize($source));
    readfile($source);
    exit;
}

$id=$row['id'];
$oldFolder=$row['folderPath'];
$target=$source;
if ($action==='photoDelete') {
    if (!$row['seedKey'] && is_file($source)) $target=$source.'.delete-'.bin2hex(random_bytes(6));
    $query=$db->prepare("DELETE FROM photos WHERE dataset='demo' AND uid=? AND id=?");
    $query->execute([$uid,$id]);
} else {
    $info=classifyPhoto(['fileName'=>$row['fileName'],'code'=>$body['code']??'',
        'point'=>$body['point']??'','category'=>$body['category']??''],groupingRules($db)['rules']);
    if ($info['needsCode'] || !$info['pointOk'] || $info['category']!==($body['category']??'')) respond(['error'=>'invalid'],422);
    $folder=$info['folder'];
    // A manual destination can only reference a folder already owned by this account.
    if (!empty($body['destination'])) {
        $find=$db->prepare("SELECT folderPath,buildingFolder FROM photos WHERE dataset='demo' AND uid=? AND folderPath=? LIMIT 1");
        $find->execute([$uid,$body['destination']]);
        $destination=$find->fetch(PDO::FETCH_ASSOC);
        if (!$destination) respond(['error'=>'invalid'],422);
        $folder=$destination['folderPath'];
        $info['building']=$destination['buildingFolder'];
    }
    $row['folderPath']=$folder;
    $target=photoFile($row);
    $query=$db->prepare("UPDATE photos SET indexCode=?,point=?,category=?,buildingFolder=?,folderPath=?,confidence=? WHERE dataset='demo' AND uid=? AND id=?");
    $query->execute([$info['code'],$info['point'],$info['category'],$info['building'],$folder,$info['score'],$uid,$id]);
}
recordActivity($db,$uid,$action==='photoDelete'?'delete':($oldFolder!==$folder?'move':'edit'),$row['fileName']);
if ($source!==$target) {
    $dir=dirname($target);
    if ((!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) || file_exists($target) || !rename($source,$target)) {
        $db->rollBack();
        respond(['error'=>'storage'],500);
    }
}
try {
    $db->commit();
} catch(Throwable $e) {
    if ($target!==$source) rename($target,$source);
    throw $e;
}
if ($action==='photoDelete' && $target!==$source) unlink($target);
respond(['ok'=>true,'folder'=>$folder??null]);
